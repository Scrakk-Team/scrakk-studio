// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0
// Licencia completa en LICENSE (Apache License 2.0).

/**
 * view_web — lee una página en el backend (SSRF + webforai en modo agente).
 * Antes sólo despachaba un CustomEvent sin receptor: la tool no hacía nada.
 */

import type { ExecutionResult, ToolContext } from '../types'
import { api } from '@services/api'

export async function execute(args: Record<string, unknown>, _ctx: ToolContext): Promise<ExecutionResult> {
  const url = typeof args.url === 'string' ? args.url.trim() : ''
  if (!url) return { success: false, content: 'Missing URL' }

  if (!api.web) {
    return {
      success: false,
      content: 'La API web no está disponible en esta ventana (reinicia la app para cargar el preload nuevo).'
    }
  }

  const response = await api.web.fetch({ url })
  if (!response.ok) return { success: false, content: `Web read failed: ${response.error}` }

  const meta: string[] = []
  if (response.author) meta.push(`Author: ${response.author}`)
  if (response.published) meta.push(`Published: ${response.published}`)
  if (response.siteName) meta.push(`Site: ${response.siteName}`)

  const header =
    `# ${response.title || url}\n\n` +
    (meta.length ? `${meta.join(' · ')}\n\n` : '') +
    `Source: ${response.finalUrl}\n\n`
  const footer = response.truncated ? '\n\n[content truncated]' : ''

  return {
    success: true,
    content: `${header}${response.content}${footer}`,
    filePath: response.finalUrl
  }
}
