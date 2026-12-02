// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0
// Licencia completa en LICENSE (Apache License 2.0).

import { browserActiveId, browserState } from '@services/browser'
import type { ExecutionResult, ToolContext } from '../types'

/**
 * La fuente es el estado real del browser nativo (el mismo que publica el main
 * con las WebContentsView), no un evento DOM sin receptor.
 */
export async function execute(
  _args: Record<string, unknown>,
  _ctx: ToolContext
): Promise<ExecutionResult> {
  const tabs = browserState()
  if (tabs.length === 0) {
    return { success: true, content: 'No browser tabs are open.' }
  }

  const active = browserActiveId()
  const lines = tabs.map((tab, index) => {
    const marker = tab.id === active ? ' [active]' : ''
    const title = tab.title && tab.title !== tab.url ? tab.title : '(untitled)'
    return `${index + 1}.${marker} ${title}\n   URL: ${tab.url}\n   id: ${tab.id}`
  })

  return {
    success: true,
    content: `${tabs.length} open browser tab(s):\n${lines.join('\n')}`
  }
}
