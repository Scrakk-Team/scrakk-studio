// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0
// Licencia completa en LICENSE (Apache License 2.0).

import { app, BrowserWindow, Menu, ipcMain, session, shell } from 'electron'
import { I18N_IPC } from '@shared/window-controls'
import { setLocale } from '@shared/i18n'
import { registerLlmIpc } from './ipc/llm'
import { registerFsIpc } from './ipc/fs'
import { registerWindowControlsIpc } from './ipc/window-controls'
import { registerScreenshotIpc } from './ipc/screenshot'
import { registerExtensionsIpc } from './ipc/extensions'
import { registerLspIpc } from './lsp'
import { registerUpdatesIpc } from './app-updates'
import { registerExtensionFsIpc } from './extensions/permissions'
import { registerEncodingsIpc } from './encodings'
import { registerTerminalIpc } from './ipc/terminal'
import { registerGitIpc } from './ipc/git'
import { registerAccountIpc } from './account'
import { registerSocialIpc } from './social'
import { registerMarketIpc } from './ipc/market'
import { checkInstalledUpdates } from './market/service'
import { registerScrakkIpc } from './scrakk'
import { registerModelsDevIpc } from './models-dev'
import { registerWebIpc } from './web'
import { registerUninstallIpc } from './uninstall'
import { attachBrowserWindow, registerBrowserIpc } from './browser'
import { BROWSER_PARTITION } from './browser/session'
import { registerLocalScheme, registerLocalProtocol } from './browser/localWelcome'
import {
  registerExtensionHostIpc,
  registerExtensionScheme,
  shutdownExtensionHosts
} from './ipc/extension-host'
import { registerPreviewScheme, registerPreviewProtocol } from './previewProtocol'
import { mcpManager } from './mcp/manager'
import { flushAllTokens } from './supabaseClient'
import { installShutdownHandler } from './shutdown'
import { loadLocalEnv } from './env'
import { createMainWindow, isAppLocalUrl } from './windows/main-window'
import { stopKolargrepServers } from './search/kolargrepServer'
import { applyPathAugmentation } from './binaries'
import { applyChromiumSwitches, registerGpuFallback } from './perf/startup'
import {
  extractLaunchArgs,
  parseOpenPaths,
  pushOpenPaths,
  registerOpenPaths
} from './openPaths'

// PATH ANTES QUE NADA: lanzada desde el menú, la app hereda el PATH pelado de la
// sesión (sin nvm/fnm/volta/~/.local/bin), y entonces `npm`, `node` y `git` no
// existen para el LSP, la terminal ni el panel de Git — sin ningún error visible.
// Se aumenta una sola vez aquí y todo hijo lo hereda. Ver `binaries.ts`.
applyPathAugmentation()

// Switches de Chromium/Electron (GPU, memoria) ANTES de ready.
applyChromiumSwitches()

// Si la GPU muere en Linux, relanzar UNA vez con software rendering.
registerGpuFallback()

// Nombre de app ANTES de ready: en Linux define el WM_CLASS/app_id.
// Sin esto, en dev la ventana se agrupa como "electron" y el dock ignora
// el logo (en Windows basta setIcon; en Linux/Wayland manda el .desktop
// + StartupWMClass, ver assets/scrakk-studio.desktop y desktop:install).
// Esquema de las extensiones (`scrakk-ext://`): sirve los documentos de
// webview y los assets de los paquetes. DEBE registrarse antes de `ready`.
registerExtensionScheme()
// Esquema de streaming para visores (PDF/video/audio), con jail de roots.
registerPreviewScheme()
// Esquema `local:` para la página de bienvenida del browser nativo.
registerLocalScheme()

app.setName('scrakk-studio')
if (process.platform === 'linux') {
  app.setDesktopName('scrakk-studio.desktop')
}

// Instancia única: si ya hay una app corriendo, se enfoca su ventana.
const gotTheLock = app.requestSingleInstanceLock()

if (!gotTheLock) {
  app.quit()
} else {
  // Rutas pasadas por el menú contextual del SO en el arranque (y en macOS).
  const launchArgs = (argv: string[]): string[] =>
    extractLaunchArgs(argv, app.getAppPath(), process.execPath)
  pushOpenPaths(parseOpenPaths(launchArgs(process.argv)))
  app.on('open-file', (_event, path) => {
    pushOpenPaths(parseOpenPaths([path]))
  })

  app.on('second-instance', (_event, argv) => {
    // El explorador del SO lanza un nuevo proceso con la ruta; el lock de
    // instancia única lo redirige acá. Hay que abrir el archivo/carpeta.
    pushOpenPaths(parseOpenPaths(launchArgs(argv)))
    const main = BrowserWindow.getAllWindows()[0]
    if (main) {
      if (main.isMinimized()) main.restore()
      main.focus()
    }
  })

  app.whenReady().then(() => {
    // SIN menú de aplicación. La app tiene el suyo en la titlebar (MenuBar) y el
    // menú POR DEFECTO de Electron trae los roles `zoomIn`/`zoomOut`/`resetZoom`
    // (Ctrl+= / Ctrl+- / Ctrl+0): esos aceleradores los procesa Chromium de forma
    // GLOBAL, sin pasar por el DOM, así que ningún preventDefault del renderer
    // los frena y zoomeaban el IDE ENTERO. Además el zoom de página se guarda
    // por origen en el perfil y sobrevive al reinicio.
    // Los atajos útiles de ese menú (Recargar, DevTools, F11) se reponen en
    // `main-window.ts` con `before-input-event`, sin volver a habilitar el zoom.
    Menu.setApplicationMenu(null)
    // .env local (R2 y dev): el entorno real siempre gana.
    loadLocalEnv()
    // Idioma activo: lo persiste el renderer y lo aplica el main, para que
    // los mensajes/errores del proceso principal salgan en el idioma elegido.
    ipcMain.on(I18N_IPC.setLocale, (_event, locale: unknown) => {
      if (locale === 'es' || locale === 'en') setLocale(locale)
    })
    registerPreviewProtocol()
    registerLocalProtocol()
    registerWindowControlsIpc()
    registerScreenshotIpc()
    registerLlmIpc()
    registerFsIpc()
    registerExtensionsIpc()
    registerLspIpc()
    registerUpdatesIpc()
    registerExtensionFsIpc()
    registerEncodingsIpc()
    registerTerminalIpc()
    registerGitIpc()
    registerAccountIpc()
    registerSocialIpc()
    registerMarketIpc()
    registerScrakkIpc()
    registerModelsDevIpc()
    registerWebIpc()
    registerExtensionHostIpc()
    registerUninstallIpc()
    registerBrowserIpc()

    // Links externos (target=_blank) se abren en el navegador del sistema,
    // nunca en una ventana nueva de Electron.
    app.on('web-contents-created', (_event, contents) => {
      // El browser nativo tiene su propio manejo de navegación; la defensa
      // global de la ventana NO debe aplicar a sus WebContentsView.
      if (contents.session === session.fromPartition(BROWSER_PARTITION)) return
      contents.setWindowOpenHandler(({ url }) => {
        // El dev server (HMR) jamás se abre afuera.
        if (!isAppLocalUrl(url) && (url.startsWith('http://') || url.startsWith('https://'))) {
          void shell.openExternal(url)
        }
        return { action: 'deny' }
      })
      // La ventana de la app jamás navega a una web externa (defensa extra
      // para links sin target=_blank o redirects): se abre afuera. Las
      // navegaciones al propio dev server (reload de Vite HMR) se dejan pasar
      // EN la ventana; si no, el reload se cancela, la app queda congelada y
      // la URL local termina abierta en el navegador del sistema.
      contents.on('will-navigate', (event, url) => {
        if (isAppLocalUrl(url)) return
        // Cualquier otra navegación se cancela. Antes solo se bloqueaba
        // http(s): un link `file:///…` navegaba la ventana (y una página local
        // cargada en el origen de la app hereda el preload con `window.api`).
        event.preventDefault()
        if (url.startsWith('http://') || url.startsWith('https://')) {
          void shell.openExternal(url)
        }
      })
    })

    const mainWindow = createMainWindow()
    attachBrowserWindow(mainWindow)
    registerOpenPaths(mainWindow)
    // Cliente MCP: registra IPC y publica cambios de estado en la ventana.
    mcpManager.registerIpc()
    mcpManager.attachWindow(mainWindow)

    // Auto-update (en background) de las extensiones instaladas desde la tienda.
    setTimeout(() => {
      void checkInstalledUpdates().catch(() => undefined)
    }, 8_000)

    // macOS: re-crear la ventana al activar el dock si no hay ninguna.
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createMainWindow()
    })
  })

  // Cierre ordenado: se espera a que los tokens queden en disco antes de dejar
  // morir el proceso. Sin esta espera el flush se pierde y el usuario tiene que
  // re-autenticarse al reabrir.
  installShutdownHandler(app, {
    flushTokens: flushAllTokens,
    shutdownHosts: shutdownExtensionHosts,
    stopSearchServers: stopKolargrepServers
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })
}
