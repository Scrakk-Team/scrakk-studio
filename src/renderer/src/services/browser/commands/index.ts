// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0
// Licencia completa en LICENSE (Apache License 2.0).

/**
 * Comandos de la URL bar — API pública y registro automático.
 * Igual que las tools: cada comando vive en `builtin/<nombre>/` con su
 * `definition.ts`, `executor.ts` e `index.ts` (default export del contrato).
 * Añadir una carpeta es suficiente para que aparezca en la barra.
 */

import { browserCommands } from './registry'

export { browserCommands }
export type {
  BrowserCommand,
  BrowserCommandContext,
  BrowserCommandDefinition
} from './types'

const modules = import.meta.glob<{ default: import('./types').BrowserCommand }>(
  './builtin/*/index.ts',
  { eager: true }
)

let registered = false

/** Idempotente: se llama al montar el panel. */
export function registerBrowserCommands(): void {
  if (registered) return
  registered = true
  for (const module of Object.values(modules)) {
    const command = module.default
    if (command?.name) browserCommands.register(command, { allowOverwrite: true })
  }
}
