// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0
// Licencia completa en LICENSE (Apache License 2.0).

import { normalizeBrowserUrl } from '../../../index'
import type { BrowserCommandContext } from '../../types'

export function execute(args: string[], ctx: BrowserCommandContext): void {
  ctx.newTab(normalizeBrowserUrl(args[0] ?? ctx.rawArgs))
}
