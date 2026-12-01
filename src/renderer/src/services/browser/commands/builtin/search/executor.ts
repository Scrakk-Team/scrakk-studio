// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0
// Licencia completa en LICENSE (Apache License 2.0).

import type { BrowserCommandContext } from '../../types'

export function execute(args: string[], ctx: BrowserCommandContext): void {
  const query = args.join(' ').trim() || ctx.rawArgs.trim()
  if (!query) return
  ctx.navigate(`https://duckduckgo.com/?q=${encodeURIComponent(query)}`)
}
