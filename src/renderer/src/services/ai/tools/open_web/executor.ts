// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0
// Licencia completa en LICENSE (Apache License 2.0).

import { openBrowserTab } from '@services/browser'
import type { ExecutionResult, ToolContext } from '../types'

export async function execute(args: Record<string, unknown>, _ctx: ToolContext): Promise<ExecutionResult> {
  const url = typeof args.url === 'string' ? args.url.trim() : ''
  if (!url) return { success: false, content: 'Missing URL' }

  const tab = openBrowserTab(url)
  return {
    success: true,
    content: `Opened ${tab.url} in a new browser tab (id: ${tab.id}).`
  }
}
