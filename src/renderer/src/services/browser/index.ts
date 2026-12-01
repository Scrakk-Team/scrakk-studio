// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0
// Licencia completa en LICENSE (Apache License 2.0).

/**
 * Estado del browser nativo en el renderer. El panel de Browser es el único
 * consumidor, pero el servicio se instala una vez en el boot para que las
 * peticiones de pestaña del guest (target=_blank) no se pierdan cuando el
 * panel está oculto.
 */

import { api } from '@services/api'
import { BROWSER_WELCOME_URL, type BrowserViewState } from '@shared/browser'

let state: BrowserViewState[] = []
let pending: string[] = []
let lastActiveId: string | null = null
let installed = false
let seq = 0

const listeners = new Set<() => void>()

function emit(): void {
  for (const listener of [...listeners]) {
    try {
      listener()
    } catch {
      // Un suscriptor roto no tumba a los demás.
    }
  }
}

export function subscribeToBrowser(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function browserState(): BrowserViewState[] {
  return state
}

export function browserTab(id: string): BrowserViewState | undefined {
  return state.find((tab) => tab.id === id)
}

export function browserActiveId(): string | null {
  return lastActiveId
}

export function consumePendingBrowserTabs(): string[] {
  const next = pending
  pending = []
  return next
}

/** Normaliza una dirección escrita a mano (dominio pelado → https). */
export function normalizeBrowserUrl(raw: string): string {
  const value = raw.trim()
  if (!value) return BROWSER_WELCOME_URL
  if (/^(https?|local):/i.test(value)) return value
  return `https://${value}`
}

/** Crea la WebContentsView en el main. Devuelve el id para la tab interna. */
export function createBrowserTab(url = BROWSER_WELCOME_URL): string {
  const id = `btab-${Date.now().toString(36)}-${++seq}`
  api.browser.create(id, url)
  return id
}

export function closeBrowserTab(id: string): void {
  api.browser.close(id)
}

export function activateBrowserTab(id: string | null): void {
  lastActiveId = id
  api.browser.activate(id)
  emit()
}

export function navigateBrowserTab(id: string, url: string): void {
  api.browser.navigate(id, url)
}

export function browserGoBack(id: string): void {
  api.browser.goBack(id)
}

export function browserGoForward(id: string): void {
  api.browser.goForward(id)
}

export function browserReload(id: string): void {
  api.browser.reload(id)
}

export function browserStop(id: string): void {
  api.browser.stop(id)
}

/** Se llama UNA vez desde main.tsx. Devuelve el cleanup. */
export function installBrowserBridge(): () => void {
  if (installed) return () => undefined
  installed = true

  const offState = api.browser.onState((next) => {
    state = next
    emit()
  })
  const offNewTab = api.browser.onNewTabRequest((url) => {
    pending.push(url)
    emit()
  })

  return () => {
    offState()
    offNewTab()
    installed = false
  }
}
