// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0
// Licencia completa en LICENSE (Apache License 2.0).

import { openBrowserTab } from '@services/browser'
import type { ExecutionResult, ToolContext } from '../types'

export async function execute(args: Record<string, unknown>, _ctx: ToolContext): Promise<ExecutionResult> {
  const url = typeof args.url === 'string' ? args.url.trim() : ''
  if (!url) return { success: false, content: 'Missing URL' }

  const focus = typeof args.focus === 'boolean' ? args.focus : true
  const tab = openBrowserTab(url, focus)
  return {
    success: true,
    content: `Opened ${tab.url} in a new${focus ? ', focused' : ''} browser tab (id: ${tab.id}).`
  }
}
