// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0
// Licencia completa en LICENSE (Apache License 2.0).

/**
 * Resolución de binarios de language servers.
 *
 * El bug real: Ajustes decía "disponible" cuando el binario estaba en
 * `node_modules/.bin` del proyecto, pero el manager solo miraba el PATH y los
 * dirs gestionados, así que el arranque fallaba con "binario no encontrado".
 * Estos tests fijan el contrato único (PATH → proyecto → gestionado) y que un
 * archivo sin bit de ejecución NO cuente como instalado.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import * as path from 'path'
import * as fs from 'fs/promises'
import {
  BUILTIN_SERVERS,
  builtinAvailability,
  commandResolves,
  resolveServerExecutable
} from '../../src/main/lsp/builtinServers'
import { managedBinDir } from '../../src/main/lsp/install'
import { useScrakkHomeForTests, resetScrakkHome } from '../../src/main/scrakkFolder'
import { makeTempDir, cleanupDir } from '../helpers/lsp-test-utils'

let homeDir: string | undefined
let projectDir: string | undefined
let originalPath: string | undefined
let originalHome: string | undefined

async function writeExecutable(file: string): Promise<void> {
  await fs.mkdir(path.dirname(file), { recursive: true })
  await fs.writeFile(file, '#!/bin/sh\nexit 0\n')
  if (process.platform !== 'win32') await fs.chmod(file, 0o755)
}

beforeEach(async () => {
  homeDir = await makeTempDir('lsp-resolve-home-')
  projectDir = await makeTempDir('lsp-resolve-proj-')
  useScrakkHomeForTests(homeDir)
  originalPath = process.env.PATH
  originalHome = process.env.HOME
  // Aislar de los binarios REALES del usuario: `extraBinDirs` usa os.homedir()
  // y el PATH real. Sin esto el test depende de qué servers tenga instalados.
  process.env.HOME = homeDir
  process.env.PATH = ''
})

afterEach(async () => {
  process.env.PATH = originalPath
  if (originalHome === undefined) delete process.env.HOME
  else process.env.HOME = originalHome
  resetScrakkHome()
  await cleanupDir(homeDir)
  await cleanupDir(projectDir)
})

describe('resolveServerExecutable', () => {
  it('encuentra el binario de una devDependency en node_modules/.bin', async () => {
    const bin = path.join(projectDir!, 'node_modules', '.bin', 'typescript-language-server')
    await writeExecutable(bin)

    expect(await resolveServerExecutable('typescript-language-server', projectDir)).toBe(bin)
  })

  it('sube a los padres para monorepos (paquete dentro de un workspace)', async () => {
    const pkg = path.join(projectDir!, 'packages', 'app')
    await fs.mkdir(pkg, { recursive: true })
    const bin = path.join(projectDir!, 'node_modules', '.bin', 'eslint-lsp')
    await writeExecutable(bin)

    expect(await resolveServerExecutable('eslint-lsp', pkg)).toBe(bin)
  })

  it('encuentra el binario en el PATH', async () => {
    const dir = await makeTempDir('lsp-resolve-path-')
    try {
      const bin = path.join(dir, 'from-path-ls')
      await writeExecutable(bin)
      process.env.PATH = dir

      expect(await resolveServerExecutable('from-path-ls', projectDir)).toBe(bin)
    } finally {
      await cleanupDir(dir)
    }
  })

  it('encuentra el binario en los dirs gestionados por la app', async () => {
    const bin = path.join(managedBinDir(), 'managed-ls')
    await writeExecutable(bin)

    expect(await resolveServerExecutable('managed-ls', projectDir)).toBe(bin)
  })

  it('devuelve una ruta absoluta solo si el archivo es ejecutable', async () => {
    const good = path.join(projectDir!, 'good-ls')
    const bad = path.join(projectDir!, 'bad-ls')
    await writeExecutable(good)
    await fs.writeFile(bad, '#!/bin/sh\n')
    if (process.platform !== 'win32') await fs.chmod(bad, 0o644)

    expect(await resolveServerExecutable(good, projectDir)).toBe(good)
    if (process.platform !== 'win32') {
      expect(await resolveServerExecutable(bad, projectDir)).toBeNull()
      expect(await commandResolves(bad)).toBe(false)
    }
  })

  it('no confunde un binario del proyecto sin +x con uno instalado', async () => {
    if (process.platform === 'win32') return
    const bin = path.join(projectDir!, 'node_modules', '.bin', 'not-executable-ls')
    await fs.mkdir(path.dirname(bin), { recursive: true })
    await fs.writeFile(bin, '#!/bin/sh\n')
    await fs.chmod(bin, 0o644)

    expect(await resolveServerExecutable('not-executable-ls', projectDir)).toBeNull()
  })
})

describe('builtinAvailability', () => {
  it('marca disponible un server que vive en node_modules/.bin del proyecto', async () => {
    const bin = path.join(projectDir!, 'node_modules', '.bin', 'vscode-css-language-server')
    await writeExecutable(bin)

    const availability = await builtinAvailability(projectDir!, ['css', 'html'])
    expect(availability.css).toBe(true)
    expect(availability.html).toBe(false)
  })
})

describe('catálogo de servers', () => {
  it('cada receta tiene datos válidos y patrones compilables', () => {
    for (const def of BUILTIN_SERVERS) {
      expect(def.command.length).toBeGreaterThan(0)
      const recipe = def.install
      if (!recipe) continue
      if (recipe.kind === 'npm') expect(recipe.package.length).toBeGreaterThan(0)
      if (recipe.kind === 'go') expect(recipe.package.length).toBeGreaterThan(0)
      if (recipe.kind === 'gem') expect(recipe.package.length).toBeGreaterThan(0)
      if (recipe.kind === 'custom') expect(recipe.cmd.length).toBeGreaterThan(0)
      if (recipe.kind === 'python') expect(recipe.package.length).toBeGreaterThan(0)
      if (recipe.kind === 'eclipse') expect(recipe.product).toBe('jdtls')
      if (recipe.kind === 'github' || recipe.kind === 'githubTree') {
        expect(recipe.repo).toMatch(/^[\w.-]+\/[\w.-]+$/)
        expect(recipe.assetPattern.length).toBeGreaterThan(0)
        expect(() => new RegExp(recipe.assetPattern)).not.toThrow()
      }
      if (recipe.kind === 'hashicorp') expect(recipe.product.length).toBeGreaterThan(0)
    }
  })
})

describe('patrones de instalación por OS/arch', () => {
  const patternOf = (id: string): RegExp => {
    const def = BUILTIN_SERVERS.find((server) => server.id === id)
    const pattern = def?.install && 'assetPattern' in def.install ? def.install.assetPattern : undefined
    if (!pattern) throw new Error(`sin assetPattern para ${id}`)
    return new RegExp(pattern)
  }

  const arm = process.arch === 'arm64'

  it('rust-analyzer pide el asset de la plataforma actual', () => {
    const name =
      process.platform === 'win32'
        ? 'rust-analyzer-x86_64-pc-windows-msvc.zip'
        : process.platform === 'darwin'
          ? `rust-analyzer-${arm ? 'aarch64' : 'x86_64'}-apple-darwin.gz`
          : `rust-analyzer-${arm ? 'aarch64' : 'x86_64'}-unknown-linux-gnu.gz`
    expect(patternOf('rust').test(name)).toBe(true)
  })

  it('clangd pide el asset de la plataforma actual', () => {
    const os = process.platform === 'win32' ? 'windows' : process.platform === 'darwin' ? 'mac' : 'linux'
    expect(patternOf('cpp').test(`clangd-${os}-18.1.3.zip`)).toBe(true)
  })

  it('lua-language-server pide el asset de la plataforma actual', () => {
    const os = process.platform === 'win32' ? 'win32' : process.platform === 'darwin' ? 'darwin' : 'linux'
    const ext = process.platform === 'win32' ? 'zip' : 'tar.gz'
    expect(patternOf('lua').test(`lua-language-server-3.9.3-${os}-${arm ? 'arm64' : 'x64'}.${ext}`)).toBe(true)
  })

  it('zls pide el asset de la plataforma actual', () => {
    const os = process.platform === 'win32' ? 'windows' : process.platform === 'darwin' ? 'macos' : 'linux'
    const ext = process.platform === 'win32' ? 'zip' : 'tar.xz'
    expect(patternOf('zig').test(`zls-${arm ? 'aarch64' : 'x86_64'}-${os}.${ext}`)).toBe(true)
  })

  it('marksman pide el asset de la plataforma actual', () => {
    const name =
      process.platform === 'win32'
        ? 'marksman.exe'
        : process.platform === 'darwin'
          ? 'marksman-macos'
          : `marksman-linux-${arm ? 'arm64' : 'x64'}`
    expect(patternOf('markdown').test(name)).toBe(true)
  })
})
