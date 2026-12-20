// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0
// Licencia completa en LICENSE (Apache License 2.0).

/**
 * Smoke test con un language server REAL (rust-analyzer).
 *
 * Se salta si no está instalado. Sirve para probar el camino completo que
 * antes fallaba: detección (PATH aumentado → ~/.cargo/bin), arranque, handshake
 * y didOpen contra un proyecto Cargo de verdad.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import * as fs from 'fs/promises'
import * as path from 'path'
import { LspManager } from '../../src/main/lsp/manager'
import { resolveExecutable } from '../../src/main/binaries'
import { useScrakkHomeForTests, resetScrakkHome } from '../../src/main/scrakkFolder'
import { makeTempDir, cleanupDir, waitFor } from '../helpers/lsp-test-utils'

const rustAnalyzer = resolveExecutable('rust-analyzer')

let homeDir: string | undefined
let projectDir: string | undefined

beforeEach(async () => {
  homeDir = await makeTempDir('lsp-rust-home-')
  projectDir = await makeTempDir('lsp-rust-proj-')
  useScrakkHomeForTests(homeDir)
})

afterEach(async () => {
  resetScrakkHome()
  await cleanupDir(homeDir)
  await cleanupDir(projectDir)
})

/**
 * Opt-in (`SCRAKK_TEST_LSP_INSTALL=1`): si el rustup shim está roto, descarga
 * el binario standalone. Fuera de eso se salta (sin red en CI).
 */
describe.skipIf(!rustAnalyzer || process.env.SCRAKK_TEST_LSP_INSTALL !== '1')('rust-analyzer real', () => {
  it('detecta, arranca y abre un archivo Rust', async () => {
    await fs.writeFile(
      path.join(projectDir!, 'Cargo.toml'),
      '[package]\nname = "mini"\nversion = "0.1.0"\nedition = "2021"\n'
    )
    await fs.mkdir(path.join(projectDir!, 'src'), { recursive: true })
    const file = path.join(projectDir!, 'src', 'main.rs')
    await fs.writeFile(file, 'fn main() {\n    let x = 1;\n    println!("{x}");\n}\n')

    const events: Array<{ serverName: string; state: string; error?: string }> = []
    const manager = new LspManager(
      (payload) => events.push({ serverName: payload.serverName, state: payload.state, error: payload.error }),
      () => {}
    )
    await manager.setWorkspace(projectDir!)

    const status = manager.status().find((entry) => entry.name === 'rust')
    expect(status?.source).toBe('builtin')
    // El shim de rustup puede existir sin el componente: en ese caso `available`
    // es false y el arranque baja el binario standalone (auto-instalación).
    const wasAvailable = status?.available === true

    await manager.notifyFileChanged(file, await fs.readFile(file, 'utf-8'))
    await waitFor(
      () => manager.status().find((entry) => entry.name === 'rust')?.state === 'ready',
      120_000
    )

    const ready = manager.status().find((entry) => entry.name === 'rust')
    expect(ready?.state).toBe('ready')
    expect(ready?.available).toBe(true)
    // Si el shim estaba roto, la auto-instalación tuvo que resolverlo.
    if (!wasAvailable) expect(ready?.available).toBe(true)
    await manager.shutdownAll()
  }, 120_000)
})
