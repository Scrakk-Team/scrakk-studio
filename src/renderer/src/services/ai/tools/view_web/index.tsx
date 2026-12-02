// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0
// Licencia completa en LICENSE (Apache License 2.0).

import type { Tool } from '../types'
import { definition } from './definition'
import { execute } from './executor'
import { permissions } from './permissions'
import { prompt } from './prompt'
import { ViewWebCard } from './visual'
import displayCss from './visual/ViewWebCard.css?inline'
import { ViewWebModal } from './modal'

export const viewWebTool: Tool = {
  name: 'view_web',
  definition,
  permissions,
  prompt,
  meta: {
    name: 'view_web',
    label: 'View web',
    description: 'Read a web page as agent-ready Markdown',
    type: 'browser',
    dangerLevel: 'low',
    enabledByDefault: true,
        icon: 'eye',
    headerArgKey: 'url',
    expandable: true,
    displayCss,
    renderBody: (args, result, status) => <ViewWebCard args={args} result={result} status={status} />,
    modal: ViewWebModal,
  },
  execute,
}
