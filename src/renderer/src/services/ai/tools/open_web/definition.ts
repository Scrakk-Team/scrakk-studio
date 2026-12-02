// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0
// Licencia completa en LICENSE (Apache License 2.0).

import type { ToolDefinition } from '../types'

export const definition: ToolDefinition = {
  type: 'function',
  function: {
    name: 'open_web',
    description:
      'Open a web page in a new tab of Scrakk\'s native browser panel. ' +
      'A bare domain becomes https, localhost/IPs use http, and plain text runs a web search. ' +
      'Use list_browser_tabs afterwards to see the real tabs (welcome tabs are hidden).',
    parameters: {
      type: 'object',
      properties: {
        url: { type: 'string', description: 'URL or domain to open in the browser.' },
        focus: {
          type: 'boolean',
          description: 'Whether to focus the new tab. Default: true.'
        }
      },
      required: ['url']
    }
  }
}
