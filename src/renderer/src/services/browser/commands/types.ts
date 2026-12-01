// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0
// Licencia completa en LICENSE (Apache License 2.0).

/**
 * Contrato de los comandos de la barra de direcciones del browser.
 * Mismo espíritu que `services/ai/tools`: cada comando tiene su definition,
 * su executor y su index en una carpeta propia; el registry sólo conoce el
 * contrato. Un comando se escribe `/nombre args…`.
 */

export interface BrowserCommandDefinition {
  name: string
  description: string
  /** Línea de uso, p. ej. `/search <consulta>`. */
  usage?: string
  icon?: string
}

export interface BrowserCommandContext {
  /** Pestaña activa del panel (null si no hay ninguna). */
  activeId: string | null
  navigate: (url: string) => void
  newTab: (url: string) => void
  closeTab: () => void
  goBack: () => void
  goForward: () => void
  /** Texto sin el nombre del comando (por si el executor lo necesita). */
  rawArgs: string
}

export interface BrowserCommand {
  name: string
  definition: BrowserCommandDefinition
  /** Igual que `Tool.execute(args, ctx)`. */
  execute: (args: string[], ctx: BrowserCommandContext) => void | Promise<void>
}
