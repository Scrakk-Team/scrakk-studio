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
  /** main → renderer: estado de todas las vistas. */
  state: 'browser:state',
  /** main → renderer: el guest pidió abrir un link en una pestaña nueva. */
  newTabRequest: 'browser:new-tab-request'
} as const

/** URL real de la página de bienvenida (oculta en la barra de direcciones). */
export const BROWSER_WELCOME_URL = 'local:welcome'

export interface BrowserViewState {
  id: string
  url: string
  title: string
  loading: boolean
  canGoBack: boolean
  canGoForward: boolean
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
  onState: (callback: (state: BrowserViewState[]) => void) => () => void
  onNewTabRequest: (callback: (url: string) => void) => () => void
}
