// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0
// Licencia completa en LICENSE (Apache License 2.0).

import type { Tool } from '../types'
import { definition } from './definition'
import { execute } from './executor'
import { permissions } from './permissions'
import { prompt } from './prompt'
import { OpenWebModal } from './modal'

export const openWebTool: Tool = {
  name: 'open_web',
  definition,
  permissions,
  prompt,
  meta: {
    name: 'open_web',
    label: 'Open web',
    description: 'Open a URL in a new browser tab',
    type: 'browser',
    dangerLevel: 'safe',
    enabledByDefault: true,
    icon: 'globe',
    headerArgKey: 'url',
    modal: OpenWebModal
  },
  execute
}
