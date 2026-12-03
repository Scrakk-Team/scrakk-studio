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
import { subscribeToThemes } from '@services/extensions'
import {
  BROWSER_WELCOME_URL,
  parseBrowserUrl,
  type BrowserTheme,
  type BrowserViewState
} from '@shared/browser'

/** Pestaña creada en el main que el panel debe materializar en su strip. */
export interface PendingBrowserTab {
  id: string
  url: string
  activate: boolean
}

let state: BrowserViewState[] = []
const faviconById = new Map<string, string>()
let pending: PendingBrowserTab[] = []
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

export function browserFavicon(id: string): string | undefined {
  return faviconById.get(id)
}

export function browserActiveId(): string | null {
  return lastActiveId
}

export function consumePendingBrowserTabs(): PendingBrowserTab[] {
  const next = pending
  pending = []
  return next
}

/** Parser de browser compartido con el main (dominio/IP/búsqueda/esquemas). */
export function normalizeBrowserUrl(raw: string): string {
  return parseBrowserUrl(raw)
}

/** Crea la WebContentsView en el main. Devuelve el id para la tab interna. */
export function createBrowserTab(url = BROWSER_WELCOME_URL): string {
  const id = `btab-${Date.now().toString(36)}-${++seq}`
  api.browser.create(id, url)
  return id
}

/**
 * Abre una URL en una pestaña NUEVA aunque el panel esté oculto: crea la vista
 * en el main y encola la tab para que el panel la muestre al montarse.
 */
export function openBrowserTab(rawUrl: string, focus = true): PendingBrowserTab {
  const url = normalizeBrowserUrl(rawUrl)
  const id = createBrowserTab(url)
  const tab: PendingBrowserTab = { id, url, activate: focus }
  pending.push(tab)
  emit()
  return tab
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

/** Tokens resueltos del tema activo (los mismos que usa el renderer). */
function collectTheme(): BrowserTheme {
  const style = getComputedStyle(document.documentElement)
  const v = (name: string, fallback: string): string => style.getPropertyValue(name).trim() || fallback
  return {
    bg: v('--color-bg', '#000'),
    surface: v('--color-surface', '#101010'),
    surfaceRaised: v('--color-surface-raised', '#161616'),
    border: v('--color-border', '#262626'),
    borderStrong: v('--color-border-strong', '#3a3a3a'),
    text: v('--color-text', '#fff'),
    textSecondary: v('--color-text-secondary', '#b8b8b8'),
    textMuted: v('--color-text-muted', '#7a7a7a'),
    accent: v('--color-accent', '#fb7d57'),
    onAccent: v('--color-on-accent', '#fff'),
    hover: v('--color-hover', 'rgba(255,255,255,.07)'),
    radiusSm: v('--radius-sm', '8px'),
    radiusMd: v('--radius-md', '12px')
  }
}

/** Se llama UNA vez desde main.tsx. Devuelve el cleanup. */
export function installBrowserBridge(): () => void {
  if (installed) return () => undefined
  installed = true

  const offState = api.browser.onState((next) => {
    state = next
    for (const tab of next) {
      if (tab.favicon) faviconById.set(tab.id, tab.favicon)
    }
    emit()
  })
  const offFavicon = api.browser.onFavicon((id, url) => {
    faviconById.set(id, url)
    emit()
  })
  const offNewTab = api.browser.onNewTabRequest((url) => {
    const id = createBrowserTab(normalizeBrowserUrl(url))
    pending.push({ id, url, activate: true })
    emit()
  })
  const pushTheme = (): void => api.browser.setTheme(collectTheme())
  pushTheme()
  const offThemes = subscribeToThemes(() => pushTheme())

  return () => {
    offState()
    offFavicon()
    offNewTab()
    offThemes()
    installed = false
  }
}
