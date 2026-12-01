// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0
// Licencia completa en LICENSE (Apache License 2.0).

import type { BrowserCommand } from '../../types'
import { definition } from './definition'
import { execute } from './executor'

export const welcomeCommand: BrowserCommand = { name: definition.name, definition, execute }
export default welcomeCommand
