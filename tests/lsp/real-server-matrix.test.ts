// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0
// Licencia completa en LICENSE (Apache License 2.0).

/**
 * Matriz REAL de servers instalados por la app (opt-in con
 * `SCRAKK_TEST_LSP_INSTALL=1`): descarga/instala de verdad y comprueba que el
 * server llega a `ready`. Cubre los caminos que no tenían receta: pip en venv
 * gestionado (cmake-language-server) y la distribución de Eclipse (jdtls).
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import * as fs from 'fs/promises'
import * as path from 'path'
import { install, managedPythonDir, type InstallRecipe } from '../../src/main/lsp/install'
import { BUILTIN_SERVERS } from '../../src/main/lsp/builtinServers'
import { LspClient } from '../../src/main/lsp/client'
import { resolveExecutable } from '../../src/main/binaries'
import { useScrakkHomeForTests, resetScrakkHome } from '../../src/main/scrakkFolder'
import { makeTempDir, cleanupDir } from '../helpers/lsp-test-utils'

const RUN = process.env.SCRAKK_TEST_LSP_INSTALL === '1'

let homeDir: string | undefined
let projectDir: string | undefined

beforeEach(async () => {
  homeDir = await makeTempDir('lsp-matrix-home-')
  projectDir = await makeTempDir('lsp-matrix-proj-')
  useScrakkHomeForTests(homeDir)
})

afterEach(async () => {
  resetScrakkHome()
  await cleanupDir(homeDir)
  await cleanupDir(projectDir)
})

describe.skipIf(!RUN)('matriz real de servers', () => {
  it.skipIf(!resolveExecutable('python3'))(
    'cmake-language-server (venv gestionado) arranca',
    async () => {
      const recipe = BUILTIN_SERVERS.find((def) => def.id === 'cmake')?.install as InstallRecipe
      const installed = await install(recipe, {
        command: 'cmake-language-server',
        extensions: { '.cmake': 'cmake' }
      })
      expect(installed.command.startsWith(managedPythonDir())).toBe(true)

      const file = path.join(projectDir!, 'CMakeLists.txt')
      await fs.writeFile(file, 'cmake_minimum_required(VERSION 3.20)\nproject(mini)\n')

      const client = new LspClient('cmake', 1, installed, projectDir!, {
        onDiagnostics: () => {},
        onState: () => {},
        onProcessExit: () => {}
      })
      await client.start()
      await client.ensureFileOpen(file, 'cmake')
      expect(client.getState()).toBe('ready')
      await client.shutdown()
    },
    180_000
  )

  it.skipIf(!resolveExecutable('java') || !resolveExecutable('python3'))(
    'jdtls (distribución de Eclipse) arranca',
    async () => {
      const recipe = BUILTIN_SERVERS.find((def) => def.id === 'java')?.install as InstallRecipe
      const installed = await install(recipe, {
        command: 'jdtls',
        args: ['-data', '${scrakkHome}/lsp/jdtls-data'],
        extensions: { '.java': 'java' },
        startupTimeout: 120_000
      })
      expect(installed.command).toContain(path.join('lsp', 'jdtls'))

      await fs.mkdir(path.join(projectDir!, 'src'), { recursive: true })
      const file = path.join(projectDir!, 'src', 'Main.java')
      await fs.writeFile(file, 'public class Main { public static void main(String[] a) {} }\n')

      const client = new LspClient('java', 1, installed, projectDir!, {
        onDiagnostics: () => {},
        onState: () => {},
        onProcessExit: () => {}
      })
      await client.start()
      await client.ensureFileOpen(file, 'java')
      expect(client.getState()).toBe('ready')
      await client.shutdown()
    },
    300_000
  )
})
