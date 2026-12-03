// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0
// Licencia completa en LICENSE (Apache License 2.0).

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type JSX
} from 'react'
import { api } from '@services/api'
import { ProductIcon } from '@services/productIcons/components'
import {
  TabStrip,
  tabsStore,
  tabHeaderKey,
  setTabHeader,
  type TabSpec
} from '@features/tabs'
import { usePanelTitle } from '@features/layout'
import {
  activateBrowserTab,
  browserActiveId,
  browserFavicon,
  browserGoBack,
  browserGoForward,
  browserReload,
  browserState,
  browserStop,
  browserTab,
  closeBrowserTab,
  consumePendingBrowserTabs,
  createBrowserTab,
  navigateBrowserTab,
  normalizeBrowserUrl,
  subscribeToBrowser
} from '@services/browser'
import { browserCommands, registerBrowserCommands } from '@services/browser/commands'
import { BROWSER_WELCOME_URL } from '@shared/browser'
import { t } from '@core/i18n'
import styles from './BrowserPanel.module.css'

/** Strip efímero: las pestañas de este panel no se mezclan con el layout. */
const STRIP = '__browser-internal__'

function BrowserTabIcon({ size }: { size?: number }): JSX.Element {
  return <ProductIcon id="browser" size={size} aria-hidden="true" />
}

/** Un componente estable por URL para no remontar el <img> en cada render. */
const faviconComponents = new Map<string, ComponentType<{ size?: number }>>()

function faviconIcon(url: string): ComponentType<{ size?: number }> {
  let component = faviconComponents.get(url)
  if (!component) {
    component = ({ size }) => (
      <img className={styles.favicon} src={url} width={size ?? 14} height={size ?? 14} alt="" />
    )
    faviconComponents.set(url, component)
  }
  return component
}

function labelOf(title: string, url: string): string {
  if (/^local:/i.test(url)) return t('layout.browser.inicio')
  if (title && title !== url) return title
  if (url && !/^local:/i.test(url)) {
    try {
      return new URL(url).hostname || t('layout.browser.pestana.inicial')
    } catch {
      return url
    }
  }
  return t('layout.browser.pestana.inicial')
}

function specFor(id: string, label: string): TabSpec {
  return { id, kind: 'panel', panelId: 'browser', label }
}

export function BrowserPanel(): JSX.Element {
  const { setTitle } = usePanelTitle()
  const viewportRef = useRef<HTMLDivElement>(null)
  const [version, setVersion] = useState(0)
  const bump = useCallback(() => setVersion((v) => v + 1), [])
  void version

  const reportBounds = useCallback((): void => {
    const el = viewportRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    api.browser.setBounds({
      x: rect.left,
      y: rect.top,
      width: rect.width,
      height: rect.height
    })
  }, [])

  /**Refleja el estado del main en el strip y publica títulos dinámicos. */
  const syncTabs = useCallback((): void => {
    const strip = tabsStore.getStrip(STRIP)
    if (!strip) return
    for (const tab of browserState()) {
      const label = labelOf(tab.title, tab.url)
      const favicon = tab.favicon ?? browserFavicon(tab.id)
      const icon = favicon ? faviconIcon(favicon) : undefined
      if (!strip.tabs.some((t) => t.id === tab.id)) {
        tabsStore.spawnTab(
          STRIP,
          { ...specFor(tab.id, label), ...(icon ? { icon } : {}) },
          { activate: false }
        )
      } else if (icon) {
        // El favicon suele llegar DESPUÉS de crear la tab: actualizar el spec
        // fuerza al TabStrip a repintar (iconFor por sí solo no lo garantiza).
        tabsStore.setTabIcon(STRIP, tab.id, icon)
      }
      setTabHeader(tabHeaderKey(STRIP, tab.id), { title: label, actions: () => null })
    }
    for (const { id, url, activate } of consumePendingBrowserTabs()) {
      tabsStore.spawnTab(STRIP, specFor(id, labelOf('', url)), { activate: false })
      if (activate) {
        tabsStore.activateTab(STRIP, id)
        activateBrowserTab(id)
      }
    }
  }, [])

  useEffect(() => {
    setTitle(t('layout.panel.browser'))
  }, [setTitle])

  useEffect(() => {
    api.browser.setPanelVisible(true)
    registerBrowserCommands()
    tabsStore.removeStrip(STRIP)
    tabsStore.createStrip(STRIP)
    syncTabs()

    // Siempre hay al menos una pestaña, y una activa, al abrir el panel.
    const current = tabsStore.getStrip(STRIP)
    if (!current?.tabs.length) {
      const id = createBrowserTab(BROWSER_WELCOME_URL)
      tabsStore.spawnTab(STRIP, specFor(id, labelOf('', BROWSER_WELCOME_URL)))
    }
    const ready = tabsStore.getStrip(STRIP)
    if (ready && ready.tabs.length) {
      // La pestaña que estaba activa sigue siéndolo al reabrir el panel.
      const previous = browserActiveId()
      const preferred =
        previous && ready.tabs.some((tab) => tab.id === previous)
          ? previous
          : (ready.activeId ?? ready.tabs[0].id)
      tabsStore.activateTab(STRIP, preferred)
      activateBrowserTab(preferred)
    }

    const unsubBrowser = subscribeToBrowser(() => {
      syncTabs()
      bump()
    })
    const unsubTabs = tabsStore.subscribe(() => bump())

    const ro = new ResizeObserver(reportBounds)
    if (viewportRef.current) ro.observe(viewportRef.current)
    window.addEventListener('resize', reportBounds)
    window.addEventListener('scroll', reportBounds, true)
    reportBounds()

    return () => {
      unsubBrowser()
      unsubTabs()
      ro.disconnect()
      window.removeEventListener('resize', reportBounds)
      window.removeEventListener('scroll', reportBounds, true)
      // NO desactivamos la pestaña: las vivas siguen cargadas en el main.
      api.browser.setPanelVisible(false)
      tabsStore.removeStrip(STRIP)
    }
  }, [bump, reportBounds, syncTabs])

  const strip = tabsStore.getStrip(STRIP)
  const active = strip?.activeId ?? null
  const info = active ? browserTab(active) : undefined
  const [urlDraft, setUrlDraft] = useState('')

  // El welcome tiene una URL real (`local:welcome`) que NO se muestra.
  const displayUrl = info?.url && /^local:/i.test(info.url) ? '' : (info?.url ?? '')
  useEffect(() => {
    setUrlDraft(displayUrl)
  }, [displayUrl, active])

  const handleActivate = (tab: TabSpec): void => {
    tabsStore.activateTab(STRIP, tab.id)
    activateBrowserTab(tab.id)
    reportBounds()
  }

  const handleClose = (tab: TabSpec): void => {
    closeBrowserTab(tab.id)
    tabsStore.closeTab(STRIP, tab.id)
    activateBrowserTab(tabsStore.getStrip(STRIP)?.activeId ?? null)
  }

  const addTab = (): void => {
    const id = createBrowserTab(BROWSER_WELCOME_URL)
    tabsStore.spawnTab(STRIP, specFor(id, labelOf('', BROWSER_WELCOME_URL)))
    activateBrowserTab(id)
  }

  /** Ejecuta un `/comando`: el registry resuelve nombre y args. */
  const runCommandInput = async (value: string): Promise<boolean> =>
    browserCommands.run(value, {
      activeId: active,
      navigate: (url) => {
        if (active) navigateBrowserTab(active, url)
      },
      newTab: (url) => {
        const id = createBrowserTab(url)
        tabsStore.spawnTab(STRIP, specFor(id, labelOf('', url)))
        activateBrowserTab(id)
      },
      closeTab: () => {
        if (!active) return
        closeBrowserTab(active)
        tabsStore.closeTab(STRIP, active)
        activateBrowserTab(tabsStore.getStrip(STRIP)?.activeId ?? null)
      },
      goBack: () => {
        if (active) browserGoBack(active)
      },
      goForward: () => {
        if (active) browserGoForward(active)
      },
      rawArgs: ''
    })

  const submitUrl = (): void => {
    const value = urlDraft.trim()
    if (!value) return
    if (value.startsWith('/')) {
      void runCommandInput(value).then((handled) => {
        if (handled) setUrlDraft('')
        else if (active) navigateBrowserTab(active, normalizeBrowserUrl(value))
      })
      return
    }
    if (active) navigateBrowserTab(active, normalizeBrowserUrl(value))
  }

  const commandQuery = urlDraft.trimStart().startsWith('/')
    ? (urlDraft.trimStart().slice(1).split(/\s+/)[0] ?? '')
    : ''
  const commandMatches = commandQuery ? browserCommands.match(commandQuery) : []

  return (
    <div className={styles.browser}>
      <div className={styles.tabRow}>
        <TabStrip
          stripId={STRIP}
          iconFor={(tab) => {
            const favicon = browserFavicon(tab.id) ?? browserTab(tab.id)?.favicon
            return favicon ? faviconIcon(favicon) : BrowserTabIcon
          }}
          onActivate={handleActivate}
          onClose={handleClose}
          onAddTab={addTab}
          addTabLabel={t('layout.browser.nueva.pestana')}
        />
      </div>

      <div className={styles.toolbar}>
        <button
          type="button"
          className={styles.toolBtn}
          title={t('layout.browser.atr')}
          aria-label={t('layout.browser.atr')}
          disabled={!info?.canGoBack}
          onClick={() => active && browserGoBack(active)}
        >
          <ProductIcon id="chevron-right" size={14} className={styles.backIcon} aria-hidden="true" />
        </button>
        <button
          type="button"
          className={styles.toolBtn}
          title={t('layout.browser.adelante')}
          aria-label={t('layout.browser.adelante')}
          disabled={!info?.canGoForward}
          onClick={() => active && browserGoForward(active)}
        >
          <ProductIcon id="chevron-right" size={14} aria-hidden="true" />
        </button>
        <button
          type="button"
          className={styles.toolBtn}
          title={t('layout.browser.recargar')}
          aria-label={t('layout.browser.recargar')}
          disabled={!active}
          onClick={() => active && (info?.loading ? browserStop(active) : browserReload(active))}
        >
          <ProductIcon id={info?.loading ? 'record-stop' : 'refresh'} size={14} aria-hidden="true" />
        </button>
        <div className={styles.urlWrap}>
          <input
            className={styles.url}
            type="text"
            value={urlDraft}
            disabled={!active}
            spellCheck={false}
            placeholder={t('layout.browser.direccion')}
            aria-label={t('layout.browser.direccion')}
            onChange={(event) => setUrlDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') submitUrl()
              else if (event.key === 'Escape') setUrlDraft(displayUrl)
            }}
          />
          {commandMatches.length ? (
            <div className={styles.suggestions}>
              {commandMatches.map((command) => (
                <button
                  key={command.name}
                  type="button"
                  className={styles.suggestion}
                  onClick={() => setUrlDraft(`/${command.name} `)}
                >
                  <strong>/{command.name}</strong>
                  <span>{command.definition.description}</span>
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      <div ref={viewportRef} className={styles.viewport}>
        {!active ? (
          <div className={styles.empty}>
            <ProductIcon id="browser" size={24} aria-hidden="true" />
            <p>{t('layout.browser.vacio')}</p>
          </div>
        ) : null}
      </div>
    </div>
  )
}
