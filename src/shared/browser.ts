// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0
// Licencia completa en LICENSE (Apache License 2.0).

/**
 * Contrato del browser nativo: el renderer pide vistas WebContentsView al main
 * y el main empuja el estado de cada una. Un mismo id identifica la pestaña
 * interna del panel y su WebContentsView.
 */

export const BROWSER_IPC = {
  create: 'browser:create',
  close: 'browser:close',
  activate: 'browser:activate',
  navigate: 'browser:navigate',
  goBack: 'browser:go-back',
  goForward: 'browser:go-forward',
  reload: 'browser:reload',
  stop: 'browser:stop',
  setBounds: 'browser:set-bounds',
  setOverlayCount: 'browser:set-overlay-count',
  setPanelVisible: 'browser:set-panel-visible',
  /** renderer → main: tokens del tema para pintar el welcome. */
  setTheme: 'browser:set-theme',
  /** main → renderer: estado de todas las vistas. */
  state: 'browser:state',
  /** main → renderer: favicon de una vista, nada más llegar. */
  favicon: 'browser:favicon',
  /** main → renderer: el guest pidió abrir un link en una pestaña nueva. */
  newTabRequest: 'browser:new-tab-request'
} as const

/** URL real de la página de bienvenida (oculta en la barra de direcciones). */
export const BROWSER_WELCOME_URL = 'local:welcome'

/**
 * Parser de la barra de direcciones, con comportamiento de browser:
 *  - esquemas explícitos se respetan (`https:`, `local:`, `file:`, `data:`…)
 *  - `localhost`/IP van por http, el resto de dominios por https
 *  - texto sin punto y con espacios se busca en la web
 *  - el welcome interno se normaliza a su URL canónica (`local:welcome`)
 *    aunque Chromium lo reporte como `local://welcome/`.
 */
export function parseBrowserUrl(raw: string): string {
  const value = typeof raw === 'string' ? raw.trim() : ''
  if (!value) return BROWSER_WELCOME_URL
  if (/^(https?:\/\/)?local:(\/\/)?welcome\/?$/i.test(value)) return BROWSER_WELCOME_URL
  // `localhost:3000` parece un esquema, pero es host:puerto: va antes del regex
  // de esquemas (igual que haría un browser).
  if (/^(localhost|127(?:\.\d{1,3}){3}|\[::1\])(:\d+)?(\/|$)/i.test(value)) {
    return `http://${value}`
  }
  if (/^\d{1,3}(?:\.\d{1,3}){3}(:\d+)?(\/|$)/.test(value)) return `http://${value}`
  if (/^[a-z][a-z\d+.-]*:/i.test(value)) return value
  if (value.startsWith('//')) return `https:${value}`
  // SÓLO un dominio real se fuerza a https. Todo lo demás (una palabra suelta,
  // un id local, una ruta…) es una búsqueda, no una URL inventada.
  if (/^[^\s./?#]+\.[^\s/?#]+/.test(value)) return `https://${value}`
  return `https://duckduckgo.com/?q=${encodeURIComponent(value)}`
}

export interface BrowserViewState {
  id: string
  url: string
  title: string
  loading: boolean
  canGoBack: boolean
  canGoForward: boolean
  /** Favicon que reporta la página (https/data); lo pinta la pestaña. */
  favicon?: string
}

/** Tokens que el welcome necesita para seguir el tema activo. */
export interface BrowserTheme {
  bg: string
  surface: string
  surfaceRaised: string
  border: string
  borderStrong: string
  text: string
  textSecondary: string
  textMuted: string
  accent: string
  onAccent: string
  hover: string
  radiusSm: string
  radiusMd: string
}

export interface BrowserBounds {
  x: number
  y: number
  width: number
  height: number
}

export interface BrowserApi {
  create: (id: string, url: string) => void
  close: (id: string) => void
  activate: (id: string | null) => void
  navigate: (id: string, url: string) => void
  goBack: (id: string) => void
  goForward: (id: string) => void
  reload: (id: string) => void
  stop: (id: string) => void
  setBounds: (bounds: BrowserBounds) => void
  /** Overlays del renderer abiertos (modales/menús): oculta la vista nativa. */
  setOverlayCount: (count: number) => void
  setPanelVisible: (visible: boolean) => void
  setTheme: (theme: BrowserTheme) => void
  onState: (callback: (state: BrowserViewState[]) => void) => () => void
  onFavicon: (callback: (id: string, url: string) => void) => () => void
  onNewTabRequest: (callback: (url: string) => void) => () => void
}
