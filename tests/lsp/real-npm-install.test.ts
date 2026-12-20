import { describe, it, expect } from 'vitest'
import * as fs from 'fs/promises'
import * as path from 'path'
import { install } from '../../src/main/lsp/install'
import { LspClient } from '../../src/main/lsp/client'
import { useScrakkHomeForTests, resetScrakkHome } from '../../src/main/scrakkFolder'
import { makeTempDir, cleanupDir, waitFor } from '../helpers/lsp-test-utils'

/**
 * Opt-in (`SCRAKK_TEST_LSP_INSTALL=1`): instala de verdad desde npm y arranca
 * el server real. No corre por defecto para no depender de la red en CI.
 */
describe.skipIf(process.env.SCRAKK_TEST_LSP_INSTALL !== '1')('npm install real', () => {
it('npm install + arranque real del css server', async () => {
  const home = await makeTempDir('npm-home-')
  const proj = await makeTempDir('npm-proj-')
  useScrakkHomeForTests(home)
  try {
    const installed = await install(
      { kind: 'npm', package: 'vscode-langservers-extracted' },
      { command: 'vscode-css-language-server', args: ['--stdio'], extensions: { '.css': 'css' } }
    )
    console.log('installed at', installed.command)
    expect(installed.command).toContain('node_modules/.bin/vscode-css-language-server')

    const file = path.join(proj, 'style.css')
    await fs.writeFile(file, 'body { color: red; }\n')
    const client = new LspClient('css', 1, installed, proj, {
      onDiagnostics: () => {},
      onState: () => {},
      onProcessExit: () => {}
    })
    await client.start()
    await client.ensureFileOpen(file, 'css')
    console.log('css client state', client.getState())
    expect(client.getState()).toBe('ready')
    await client.shutdown()
  } finally {
    resetScrakkHome()
    await cleanupDir(home)
    await cleanupDir(proj)
  }
}, 180000)
})
