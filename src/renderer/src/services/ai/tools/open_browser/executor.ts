// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0
// Licencia completa en LICENSE (Apache License 2.0).

import type { ExecutionResult, ToolContext } from '../types'
import { parseBrowserUrl } from '@shared/browser'

export async function execute(args: Record<string, unknown>, _ctx: ToolContext): Promise<ExecutionResult> {
  try {
    // Mismo parser que la barra: no inventar https:// para URLs locales.
    const url = parseBrowserUrl(String(args.url ?? ''))
    window.dispatchEvent(new CustomEvent('open-url', { detail: { url } }))
    return { success: true, content: `Opened browser: ${url}` }
  } catch (error) {
    return { success: false, content: `Error opening browser: ${error}` }
  }
}
