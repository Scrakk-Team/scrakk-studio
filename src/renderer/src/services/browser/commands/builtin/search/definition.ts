// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0
// Licencia completa en LICENSE (Apache License 2.0).

import type { BrowserCommandDefinition } from '../../types'

export const definition: BrowserCommandDefinition = {
  name: 'search',
  description: 'Search the web with DuckDuckGo',
  usage: '/search <consulta>',
  icon: 'search'
}
