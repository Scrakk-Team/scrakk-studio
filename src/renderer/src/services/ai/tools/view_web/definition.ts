// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0
// Licencia completa en LICENSE (Apache License 2.0).

import type { ToolDefinition } from '../types'
export const definition: ToolDefinition = {
  type: 'function',
  function: {
    name: 'view_web',
    description:
      'Fetch a URL and return it as clean agent-ready Markdown (main content plus the useful links to keep browsing).\n\n' +
      '  - Private/link-local addresses are blocked (SSRF protection)\n' +
      '  - Pages that need JavaScript to render cannot be read; open them in the Browser panel instead\n' +
      '  - Long pages are truncated to fit the context window',
    parameters: {
      type: 'object',
      properties: { url: { type: 'string', description: 'URL to fetch' } },
      required: ['url']
    }
  }
}
