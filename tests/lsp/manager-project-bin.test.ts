// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0
// Licencia completa en LICENSE (Apache License 2.0).

/**
 * Regresión del bug "dice que no está instalado cuando sí está":
 * un server instalado como devDependency vive en `node_modules/.bin`, no en
 * el PATH. Ajustes lo veía disponible y el manager no podía arrancarlo.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import * as fs from 'fs/promises'
import * as path from 'path'
import { LspManager } from '../../src/main/lsp/manager'
import {
  useScrakkHomeForTests,
  resetScrakkHome,
  writeJsonLayer,
  projectConfigPath
} from '../../src/main/scrakkFolder'
import { makeTempDir, cleanupDir, waitFor } from '../helpers/lsp-test-utils'

const MOCK_SERVER = path.resolve(__dirname, '../helpers/mock-lsp-server.mjs')
const posixOnly = it.skipIf(process.platform === 'win32')

let homeDir: string | undefined
let projectDir: string | undefined

beforeEach(async () => {
  homeDir = await makeTempDir('lsp-projbin-home-')
  projectDir = await makeTempDir('lsp-projbin-proj-')
  useScrakkHomeForTests(homeDir)
})

afterEach(async () => {
  resetScrakkHome()
  await cleanupDir(homeDir)
  await cleanupDir(projectDir)
})

/** Crea un ejecutable en node_modules/.bin que lanza el mock LSP. */
async function projectBin(name: string): Promise<string> {
  const bin = path.join(projectDir!, 'node_modules', '.bin', name)
  await fs.mkdir(path.dirname(bin), { recursive: true })
  await fs.writeFile(
    bin,
    `#!/bin/sh\nexec "${process.execPath}" "${MOCK_SERVER}" "${name}" "$@"\n`
  )
  await fs.chmod(bin, 0o755)
  return bin
}

function makeManager(): { manager: LspManager; events: Array<{ serverName: string; state: string }> } {
  const events: Array<{ serverName: string; state: string }> = []
  const manager = new LspManager(
    (payload) => events.push({ serverName: payload.serverName, state: payload.state }),
    () => {}
  )
  return { manager, events }
}

describe('LspManager + binarios del proyecto', () => {
  posixOnly('arranca un server configurado que vive en node_modules/.bin', async () => {
    await projectBin('project-ls')
    await writeJsonLayer(projectConfigPath(projectDir!, 'lsp.json'), {
      projectbin: {
        command: 'project-ls',
        extensions: { '.mockts': 'mocklang' }
      }
    })

    const { manager } = makeManager()
    await manager.setWorkspace(projectDir!)

    // El status ya lo reconoce (antes: available=false para servers propios).
    const initial = manager.status().find((entry) => entry.name === 'projectbin')
    expect(initial?.available).toBe(true)

    const file = path.join(projectDir!, 'code.mockts')
    await fs.writeFile(file, 'hello\n')
    await manager.notifyFileChanged(file, 'hello\n')

    await waitFor(() => manager.status().find((entry) => entry.name === 'projectbin')?.state === 'ready')
    expect(manager.status().find((entry) => entry.name === 'projectbin')?.state).toBe('ready')

    await manager.shutdownAll()
  }, 25_000)

  posixOnly('marca disponible un builtin que vive en node_modules/.bin', async () => {
    await projectBin('vscode-css-language-server')

    const { manager } = makeManager()
    await manager.setWorkspace(projectDir!)

    const css = manager.status().find((entry) => entry.name === 'css')
    expect(css?.available).toBe(true)

    await manager.shutdownAll()
  }, 25_000)
})
