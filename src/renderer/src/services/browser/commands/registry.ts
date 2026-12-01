// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0
// Licencia completa en LICENSE (Apache License 2.0).

/** Registry de comandos de la URL bar, espejo de `ToolRegistry`. */

import { parseSlashCommand } from '@services/slash-commands'
import type { BrowserCommand, BrowserCommandContext } from './types'

export type BrowserCommandChange = { type: 'register' | 'unregister'; name: string }

class BrowserCommandRegistry {
  private commands = new Map<string, BrowserCommand>()
  private subscribers = new Set<(change: BrowserCommandChange) => void>()

  register(command: BrowserCommand, options: { allowOverwrite?: boolean } = {}): void {
    if (this.commands.has(command.name) && !options.allowOverwrite) {
      console.warn(`[browser-commands] "${command.name}" ya registrado — ignorado`)
      return
    }
    this.commands.set(command.name, command)
    this.notify({ type: 'register', name: command.name })
  }

  unregister(name: string): void {
    if (this.commands.delete(name)) this.notify({ type: 'unregister', name })
  }

  get(name: string): BrowserCommand | undefined {
    return this.commands.get(name)
  }

  list(): BrowserCommand[] {
    return [...this.commands.values()].sort((a, b) => a.name.localeCompare(b.name))
  }

  /** Para el autocompletado de la barra. */
  match(query: string): BrowserCommand[] {
    const needle = query.trim().toLowerCase()
    if (!needle) return this.list()
    return this.list().filter(
      (command) => command.name.startsWith(needle) || command.definition.description.toLowerCase().includes(needle)
    )
  }

  subscribe(listener: (change: BrowserCommandChange) => void): () => void {
    this.subscribers.add(listener)
    return () => {
      this.subscribers.delete(listener)
    }
  }

  private notify(change: BrowserCommandChange): void {
    for (const listener of [...this.subscribers]) {
      try {
        listener(change)
      } catch {
        // Un suscriptor roto no tumba a los demás.
      }
    }
  }

  /** Ejecuta `/nombre args…`. Devuelve false si no era un comando conocido. */
  async run(input: string, ctx: BrowserCommandContext): Promise<boolean> {
    const parsed = parseSlashCommand(input)
    if (!parsed) return false
    const command = this.commands.get(parsed.name)
    if (!command) return false
    await command.execute(parsed.args, { ...ctx, rawArgs: parsed.rawArgs })
    return true
  }
}

export const browserCommands = new BrowserCommandRegistry()
