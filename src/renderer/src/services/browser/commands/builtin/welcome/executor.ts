// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0
// Licencia completa en LICENSE (Apache License 2.0).

import { BROWSER_WELCOME_URL } from '@shared/browser'
import type { BrowserCommandContext } from '../../types'

export function execute(_args: string[], ctx: BrowserCommandContext): void {
  ctx.navigate(BROWSER_WELCOME_URL)
}
