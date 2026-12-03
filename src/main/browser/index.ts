// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0
// Licencia completa en LICENSE (Apache License 2.0).

/**
 * Browser nativo del panel: una WebContentsView por pestaña, adjunta al
 * contentView de la ventana principal. El renderer decide QUÉ pestañas existen
 * (tabsStore) y el main sólo gestiona las vistas y su visibilidad.
 *
 * Las vistas son una capa NATIVA: se ocultan cuando hay overlays en el renderer
 * (modales/menús) para que el DOM pueda pintar encima de la página.
 */

import { BrowserWindow, WebContentsView, ipcMain } from 'electron'
import {
  BROWSER_IPC,
  BROWSER_WELCOME_URL,
  parseBrowserUrl,
  type BrowserBounds,
  type BrowserTheme,
  type BrowserViewState
} from '@shared/browser'
import { BROWSER_PARTITION } from './session'
import { setBrowserTheme, subscribeBrowserTheme } from './theme'

interface Entry {
  view: WebContentsView
  state: BrowserViewState
}

/** Las vistas se descargan tras 50 min sin abrir el panel. */
const INACTIVITY_MS = 50 * 60 * 1000

let win: BrowserWindow | null = null
const entries = new Map<string, Entry>()
let activeId: string | null = null
let panelVisible = false
let overlayCount = 0
let bounds: BrowserBounds | null = null
let unloadTimer: ReturnType<typeof setTimeout> | null = null

function cancelUnload(): void {
  if (unloadTimer === null) return
  clearTimeout(unloadTimer)
  unloadTimer = null
}

/** Soltar las WebContentsView (y sus páginas) por inactividad del panel. */
function scheduleUnload(): void {
  if (unloadTimer !== null || entries.size === 0) return
  unloadTimer = setTimeout(() => {
    unloadTimer = null
    for (const id of [...entries.keys()]) close(id)
  }, INACTIVITY_MS)
  unloadTimer.unref?.()
}

function emitState(): void {
  if (!win || win.isDestroyed()) return
  const state: BrowserViewState[] = [...entries.values()].map((e) => ({ ...e.state }))
  win.webContents.send(BROWSER_IPC.state, state)
}

function patch(id: string, change: Partial<BrowserViewState>): void {
  const entry = entries.get(id)
  if (!entry) return
  Object.assign(entry.state, change)
  emitState()
}

/** Una sola vista visible: la activa, con el panel abierto y sin overlays. */
function applyVisibility(): void {
  const canShow =
    panelVisible && overlayCount === 0 && !!bounds && bounds.width > 0 && bounds.height > 0
  for (const [id, entry] of entries) {
    const visible = canShow && id === activeId
    entry.view.setVisible(visible)
    if (visible && bounds) entry.view.setBounds(bounds)
  }
}

function wire(id: string, entry: Entry): void {
  const wc = entry.view.webContents
  wc.on('did-start-loading', () => patch(id, { loading: true }))
  wc.on('did-stop-loading', () =>
    patch(id, { loading: false, canGoBack: wc.canGoBack(), canGoForward: wc.canGoForward() })
  )
  wc.on('page-favicon-updated', (_event, urls) => {
    // Muchos sitios reportan primero `data:,` (favicon vacío): guardarlo deja
    // la tab sin icono. Sólo aceptamos URLs reales o datos de imagen.
    const favicon = urls.find(
      (url) => /^https?:\/\//i.test(url) || (/^data:image\//i.test(url) && url.length > 64)
    )
    if (!favicon) return
    patch(id, { favicon })
    if (win && !win.isDestroyed()) {
      win.webContents.send(BROWSER_IPC.favicon, { id, url: favicon })
    }
  })
  wc.on('did-navigate', (_event, url) =>
    patch(id, {
      url: parseBrowserUrl(url),
      favicon: undefined,
      loading: false,
      canGoBack: wc.canGoBack(),
      canGoForward: wc.canGoForward()
    })
  )
  wc.on('did-navigate-in-page', (_event, url) => patch(id, { url: parseBrowserUrl(url) }))
  wc.on('page-title-updated', (_event, title) => patch(id, { title: title || entry.state.url }))
  wc.on('will-navigate', (event, url) => {
    // El browser es sólo http(s): ni file:// ni esquemas raros desde la página.
    if (!/^(https?|local):/i.test(url)) event.preventDefault()
  })
  // Los links con target=_blank se convierten en una pestaña nueva del panel.
  wc.setWindowOpenHandler(({ url }) => {
    if (/^(https?|local):/i.test(url) && win && !win.isDestroyed()) {
      win.webContents.send(BROWSER_IPC.newTabRequest, url)
    }
    return { action: 'deny' }
  })
}

function create(id: string, url: string): void {
  if (!win || win.isDestroyed() || entries.has(id)) return
  const view = new WebContentsView({
    webPreferences: {
      partition: BROWSER_PARTITION,
      sandbox: true,
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: true,
      webviewTag: false
    }
  })
  view.setBorderRadius(6)
  win.contentView.addChildView(view)
  const target = parseBrowserUrl(url)
  const entry: Entry = {
    view,
    state: {
      id,
      url: target,
      title: target,
      loading: true,
      canGoBack: false,
      canGoForward: false
    }
  }
  entries.set(id, entry)
  wire(id, entry)
  void view.webContents.loadURL(target)
  applyVisibility()
  emitState()
}

function close(id: string): void {
  const entry = entries.get(id)
  if (!entry) return
  if (win && !win.isDestroyed()) win.contentView.removeChildView(entry.view)
  entries.delete(id)
  try {
    entry.view.webContents.close()
  } catch {
    // webContents ya cerrado.
  }
  if (activeId === id) activeId = null
  if (entries.size === 0) cancelUnload()
  applyVisibility()
  emitState()
}

function activate(id: string | null): void {
  if (id !== null && !entries.has(id)) return
  activeId = id
  applyVisibility()
  emitState()
}

function navigate(id: string, url: string): void {
  const entry = entries.get(id)
  if (!entry) return
  const target = parseBrowserUrl(url)
  patch(id, { url: target, loading: true })
  void entry.view.webContents.loadURL(target)
}

export function attachBrowserWindow(window: BrowserWindow): void {
  win = window
  window.on('closed', () => {
    cancelUnload()
    entries.clear()
    activeId = null
    win = null
  })
}

export function registerBrowserIpc(): void {
  // Un cambio de tema repinta las pestañas que estén en el welcome.
  subscribeBrowserTheme(() => {
    for (const entry of entries.values()) {
      if (entry.state.url === BROWSER_WELCOME_URL) entry.view.webContents.reload()
    }
  })

  ipcMain.on(BROWSER_IPC.create, (_event, id: string, url: string) => create(id, url))
  ipcMain.on(BROWSER_IPC.close, (_event, id: string) => close(id))
  ipcMain.on(BROWSER_IPC.activate, (_event, id: string | null) => activate(id))
  ipcMain.on(BROWSER_IPC.navigate, (_event, id: string, url: string) => navigate(id, url))
  ipcMain.on(BROWSER_IPC.goBack, (_event, id: string) => {
    const wc = entries.get(id)?.view.webContents
    if (wc?.canGoBack()) wc.goBack()
  })
  ipcMain.on(BROWSER_IPC.goForward, (_event, id: string) => {
    const wc = entries.get(id)?.view.webContents
    if (wc?.canGoForward()) wc.goForward()
  })
  ipcMain.on(BROWSER_IPC.reload, (_event, id: string) => entries.get(id)?.view.webContents.reload())
  ipcMain.on(BROWSER_IPC.stop, (_event, id: string) => entries.get(id)?.view.webContents.stop())
  ipcMain.on(BROWSER_IPC.setBounds, (_event, next: BrowserBounds) => {
    bounds = {
      x: Math.max(0, Math.round(next.x)),
      y: Math.max(0, Math.round(next.y)),
      width: Math.max(0, Math.round(next.width)),
      height: Math.max(0, Math.round(next.height))
    }
    applyVisibility()
  })
  ipcMain.on(BROWSER_IPC.setOverlayCount, (_event, count: number) => {
    overlayCount = Math.max(0, count)
    applyVisibility()
  })
  ipcMain.on(BROWSER_IPC.setPanelVisible, (_event, visible: boolean) => {
    panelVisible = Boolean(visible)
    if (panelVisible) cancelUnload()
    else scheduleUnload()
    applyVisibility()
  })
  ipcMain.on(BROWSER_IPC.setTheme, (_event, theme: BrowserTheme) => {
    setBrowserTheme(theme)
  })
}
