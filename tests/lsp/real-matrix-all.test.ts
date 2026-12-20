// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0
// Licencia completa en LICENSE (Apache License 2.0).

/**
 * Matriz REAL de TODOS los servers builtin con receta (opt-in).
 *
 * Instala cada receta de verdad, arranca el LSP contra un archivo del tipo que
 * atiende y exige state === 'ready'. Solo se salta un server si le falta un
 * requisito del sistema que la app NO puede instalar (p. ej. Elixir).
 *
 *   SCRAKK_TEST_LSP_MATRIX=1 npx vitest run tests/lsp/real-matrix-all.test.ts
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import * as fs from 'fs/promises'
import * as path from 'path'
import { BUILTIN_SERVERS, type BuiltinServerDef } from '../../src/main/lsp/builtinServers'
import {
  canInstallRequirement,
  install,
  installRequirement,
  withManagedTypeScript
} from '../../src/main/lsp/install'
import { spawnSync } from 'node:child_process'
import { resolveServerExecutable } from '../../src/main/lsp/builtinServers'
import { LspClient } from '../../src/main/lsp/client'
import { resolveExecutable } from '../../src/main/binaries'
import { useScrakkHomeForTests, resetScrakkHome } from '../../src/main/scrakkFolder'
import { makeTempDir, cleanupDir } from '../helpers/lsp-test-utils'

const RUN = process.env.SCRAKK_TEST_LSP_MATRIX === '1'
/** Subconjunto opcional: SCRAKK_TEST_LSP_MATRIX_ONLY=typescript,svelte */
const ONLY = (process.env.SCRAKK_TEST_LSP_MATRIX_ONLY ?? '')
  .split(',')
  .map((id) => id.trim())
  .filter(Boolean)

let homeDir: string | undefined
let projectDir: string | undefined

beforeAll(async () => {
  homeDir = await makeTempDir('lsp-matrix-all-home-')
  projectDir = await makeTempDir('lsp-matrix-all-proj-')
  useScrakkHomeForTests(homeDir)
})

afterAll(async () => {
  resetScrakkHome()
  await cleanupDir(homeDir)
  await cleanupDir(projectDir)
})

/** Ruby necesita los headers (mkmf) para compilar gemas nativas. */
function missingSystemPrerequisite(def: BuiltinServerDef): string | null {
  if (def.id === 'ruby') {
    const ruby = resolveExecutable('ruby')
    if (!ruby) return 'Ruby'
    const probe = spawnSync(ruby, ['-e', 'require "mkmf"'], { stdio: 'ignore' })
    if (probe.status !== 0) return 'headers de Ruby (ruby-dev/ruby-devel)'
  }
  return null
}

function missingRequirement(def: BuiltinServerDef): string | null {
  for (const req of def.requires ?? []) {
    if (resolveExecutable(req.command)) continue
    if (canInstallRequirement(req.id)) continue
    return `${req.label} (${req.command})`
  }
  return null
}

function sampleFor(def: BuiltinServerDef): { file: string; languageId: string } {
  for (const [key, languageId] of Object.entries(def.extensions)) {
    if (!key.startsWith('.')) return { file: key, languageId }
    if (key === '.dockerfile') return { file: 'Dockerfile', languageId }
    if (key === '.cmakelists.txt') return { file: 'CMakeLists.txt', languageId }
    return { file: `sample${key}`, languageId }
  }
  throw new Error(`${def.id} sin extensiones`)
}

describe.skipIf(!RUN)('matriz real: todos los servers con receta', () => {
  it(
    'instala y arranca cada server (o lo salta por requisito ausente)',
    async () => {
      const results: Array<{ id: string; result: string; detail?: string }> = []
      const failures: string[] = []

      for (const def of BUILTIN_SERVERS) {
        if (ONLY.length > 0 && !ONLY.includes(def.id)) continue
        // Servers cuyo binario ES un requisito instalable (dart → SDK).
        const requirementOnly = def.requires?.find(
          (req) => req.command === def.command && canInstallRequirement(req.id)
        )
        if (!def.install && !requirementOnly) {
          results.push({ id: def.id, result: 'SKIP', detail: 'sin receta' })
          continue
        }
        const missing = missingRequirement(def) ?? missingSystemPrerequisite(def)
        if (missing) {
          results.push({ id: def.id, result: 'SKIP', detail: `falta ${missing}` })
          continue
        }

        const { file } = sampleFor(def)
        const samplePath = path.join(projectDir!, file)
        await fs.mkdir(path.dirname(samplePath), { recursive: true })
        await fs.writeFile(samplePath, '\n')

        try {
          let installed
          if (def.install) {
            installed = await install(def.install, {
              command: def.command,
              args: def.args,
              extensions: def.extensions,
              initializationOptions: def.initializationOptions,
              settings: def.settings,
              startupTimeout: def.id === 'java' ? 120_000 : 90_000
            })
          } else {
            await installRequirement(requirementOnly!.id)
            const resolved = await resolveServerExecutable(def.command, projectDir!)
            if (!resolved) throw new Error(`requisito ${requirementOnly!.id} no dejó el binario`)
            installed = {
              command: resolved,
              args: def.args,
              extensions: def.extensions,
              initializationOptions: def.initializationOptions,
              settings: def.settings,
              startupTimeout: 90_000
            }
          }

          const client = new LspClient(
            `matrix-${def.id}`,
            1,
            withManagedTypeScript(installed),
            projectDir!,
            {
              onDiagnostics: () => {},
              onState: () => {},
              onProcessExit: () => {}
            }
          )
          await client.start()
          await client.ensureFileOpen(samplePath, sampleFor(def).languageId)
          const state = client.getState()
          await client.shutdown()
          if (state !== 'ready') throw new Error(`state=${state}`)
          results.push({ id: def.id, result: 'PASS' })
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error)
          results.push({ id: def.id, result: 'FAIL', detail: message.slice(0, 300) })
          failures.push(`${def.id}: ${message.slice(0, 300)}`)
        }
        console.log(`MATRIX ${results.at(-1)!.result.padEnd(4)} ${def.id} — ${results.at(-1)!.detail ?? ''}`)
      }

      console.log('MATRIX SUMMARY')
      for (const row of results) console.log(`  ${row.result.padEnd(4)} ${row.id} ${row.detail ?? ''}`)
      expect(failures).toEqual([])
    },
    1_500_000
  )
})
