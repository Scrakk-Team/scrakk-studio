// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0

import { useEffect, useRef, useState, type JSX, type MouseEvent } from 'react'
import { ToggleSwitch } from '@ui'
import { ProductIcon } from '@services/productIcons/components'
import { showContextMenu } from '@features/editor/engines/innerta/menuHost'
import type { ContextMenuItem } from '@ui'
import {
  getActivityBarMode,
  getDisabledActivitySide,
  setActivityBarMode,
  setDisabledActivitySide,
  subscribeToActivityBarSettings,
  type ActivityBarMode,
  type DisabledActivitySide
} from '@services/activityBarSettings'
import { isNativeTabsEnabled, setNativeTabsEnabled, subscribeToNativeTabs } from '@services/nativeTabs'
import {
  isCompactChromeEnabled,
  setCompactChromeEnabled,
  isExtraBordersEnabled,
  setExtraBordersEnabled,
  subscribeToCompactChrome
} from '@services/compactChrome'
import {
  isSkipFilesOnExpandAll,
  setSkipFilesOnExpandAll,
  subscribeExplorerSettings
} from '@services/explorerSettings'
import {
  isExternalOpenHidePanels,
  setExternalOpenHidePanels,
  subscribeExternalOpenSettings
} from '@services/externalOpenSettings'
import {
  isProjectThemeEnabled,
  setProjectThemeEnabled,
  subscribeToProjectTheme
} from '@services/projectTheme'
import {
  TabStrip,
  isTabWidthFixed,
  getTabWidth,
  setTabWidthFixed,
  setTabWidth,
  isTabLabelCentered,
  setTabLabelCentered,
  subscribeToTabWidth,
  clampTabWidth,
  mountPreviewStrip,
  unmountPreviewStrip,
  PREVIEW_STRIP_ID,
  TAB_WIDTH_MIN,
  TAB_WIDTH_MAX
} from '@features/tabs'
import { t } from '@core/i18n'
import styles from './ExperimentalSection.module.css'

export function ExperimentalSection(): JSX.Element {
  const [skipFiles, setSkipFiles] = useState<boolean>(() => isSkipFilesOnExpandAll())
  const [hidePanels, setHidePanels] = useState<boolean>(() => isExternalOpenHidePanels())
  const [projectTheme, setProjectTheme] = useState<boolean>(() => isProjectThemeEnabled())
  const [compactChrome, setCompactChrome] = useState<boolean>(() => isCompactChromeEnabled())
  const [nativeTabs, setNativeTabs] = useState<boolean>(() => isNativeTabsEnabled())
  const [extraBorders, setExtraBorders] = useState<boolean>(() => isExtraBordersEnabled())
  const [activityMode, setActivityMode] = useState<ActivityBarMode>(getActivityBarMode)
  const [disabledSide, setDisabledSide] = useState<DisabledActivitySide>(getDisabledActivitySide)
  const [fixedTabs, setFixedTabs] = useState<boolean>(() => isTabWidthFixed())
  const [tabWidth, setTabWidthState] = useState<number>(() => getTabWidth())
  const [centerLabel, setCenterLabel] = useState<boolean>(() => isTabLabelCentered())
  // Resorte bidireccional: el pulgar vuelve al centro al soltar, pero el ancho
  // SE QUEDA (y la próxima pasada suma desde ese valor, no desde cero).
  const sliderCenter = Math.round((TAB_WIDTH_MIN + TAB_WIDTH_MAX) / 2)
  const [sliderValue, setSliderValue] = useState<number>(sliderCenter)
  const sliderBase = useRef<number>(getTabWidth())
  const [query, setQuery] = useState('')

  useEffect(
    () =>
      subscribeExplorerSettings(() => {
        setSkipFiles(isSkipFilesOnExpandAll())
      }),
    []
  )

  useEffect(() => subscribeExternalOpenSettings(() => setHidePanels(isExternalOpenHidePanels())), [])

  useEffect(
    () => subscribeToProjectTheme(() => setProjectTheme(isProjectThemeEnabled())),
    []
  )

  useEffect(
    () =>
      subscribeToCompactChrome(() => {
        setCompactChrome(isCompactChromeEnabled())
        setExtraBorders(isExtraBordersEnabled())
      }),
    []
  )

  useEffect(() => subscribeToNativeTabs(() => setNativeTabs(isNativeTabsEnabled())), [])

  useEffect(
    () =>
      subscribeToActivityBarSettings(() => {
        setActivityMode(getActivityBarMode())
        setDisabledSide(getDisabledActivitySide())
      }),
    []
  )

  useEffect(
    () =>
      subscribeToTabWidth(() => {
        setFixedTabs(isTabWidthFixed())
        setTabWidthState(getTabWidth())
        setCenterLabel(isTabLabelCentered())
      }),
    []
  )

  // El ejemplo usa el TabStrip REAL con un strip efímero del tabsStore.
  useEffect(() => {
    mountPreviewStrip()
    return unmountPreviewStrip
  }, [])

  const modeLabel: Record<ActivityBarMode, string> = {
    default: t('settings.activitybar.normal'),
    centered: t('settings.activitybar.centered'),
    wheel: t('settings.activitybar.wheel')
  }
  const sideLabel: Record<DisabledActivitySide, string> = {
    none: t('settings.activitybar.none'),
    left: t('settings.activitybar.left'),
    right: t('settings.activitybar.right')
  }

  // Distancia máxima al centro (simétrica porque el rango es 80…320).
  const sliderSpan = Math.max(sliderCenter - TAB_WIDTH_MIN, TAB_WIDTH_MAX - sliderCenter)

  /** Ancla el ancho actual al empezar un gesto: desde ahí se SUMA. */
  const beginSliderGesture = (): void => {
    sliderBase.current = tabWidth
  }

  /** Mover a la izquierda O a la derecha aumenta el ancho desde el ancla. */
  const widthFromSlider = (position: number): number =>
    clampTabWidth(
      sliderBase.current +
        (Math.abs(position - sliderCenter) / sliderSpan) * (TAB_WIDTH_MAX - TAB_WIDTH_MIN)
    )

  // Buscador de la lista: filtra por título + pista, como Servidores LSP.
  const search = query.trim().toLowerCase()
  const hidden = (title: string, hint: string): boolean =>
    search.length > 0 && !`${title} ${hint}`.toLowerCase().includes(search)

  const openActivityModeMenu = (event: MouseEvent<HTMLButtonElement>): void => {
    const rect = event.currentTarget.getBoundingClientRect()
    const modes: ActivityBarMode[] = ['default', 'centered', 'wheel']
    showContextMenu(
      rect.left,
      rect.bottom,
      modes.map((value): ContextMenuItem => ({
        label: modeLabel[value],
        checked: activityMode === value,
        onClick: () => setActivityBarMode(value)
      }))
    )
  }

  const openDisabledSideMenu = (event: MouseEvent<HTMLButtonElement>): void => {
    const rect = event.currentTarget.getBoundingClientRect()
    const sides: DisabledActivitySide[] = ['none', 'left', 'right']
    showContextMenu(
      rect.left,
      rect.bottom,
      sides.map((value): ContextMenuItem => ({
        label: sideLabel[value],
        checked: disabledSide === value,
        onClick: () => setDisabledActivitySide(value)
      }))
    )
  }

  return (
    <div className={styles.section}>
      <div className={styles.header}>
        <div className={styles.headerText}>
          <h3>{t('settings.experimental')}</h3>
          <p>{t('settings.experimental.descripcion')}</p>
        </div>
      </div>

      <div className={styles.listWrap}>
        <div className={styles.list}>
          <div className={styles.searchWrap}>
            <input
              className={styles.searchInput}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('settings.buscar.opciones')}
              aria-label={t('settings.buscar.opciones-2')}
            />
          </div>

          <div className={styles.row} hidden={hidden(t('settings.expandir.todo.omitir.archivos'), t('settings.expandir.todo.omitir.archivos.hint'))}>
            <div className={styles.rowText}>
              <span className={styles.rowTitle}>
                {t('settings.expandir.todo.omitir.archivos')}
              </span>
              <span className={styles.rowHint}>
                {t('settings.expandir.todo.omitir.archivos.hint')}
              </span>
            </div>
            <ToggleSwitch
              checked={skipFiles}
              onChange={(next) => {
                setSkipFilesOnExpandAll(next)
                setSkipFiles(next)
              }}
              label={t('settings.expandir.todo.omitir.archivos')}
            />
          </div>

          <div className={styles.row} hidden={hidden(t('settings.abrir.desde.so.ocultar.paneles'), t('settings.abrir.desde.so.ocultar.paneles.hint'))}>
            <div className={styles.rowText}>
              <span className={styles.rowTitle}>
                {t('settings.abrir.desde.so.ocultar.paneles')}
              </span>
              <span className={styles.rowHint}>
                {t('settings.abrir.desde.so.ocultar.paneles.hint')}
              </span>
            </div>
            <ToggleSwitch
              checked={hidePanels}
              onChange={(next) => {
                setExternalOpenHidePanels(next)
                setHidePanels(next)
              }}
              label={t('settings.abrir.desde.so.ocultar.paneles')}
            />
          </div>

          <div className={styles.row} hidden={hidden(t('settings.tema.por.proyecto'), t('settings.tema.por.proyecto.hint'))}>
            <div className={styles.rowText}>
              <span className={styles.rowTitle}>{t('settings.tema.por.proyecto')}</span>
              <span className={styles.rowHint}>{t('settings.tema.por.proyecto.hint')}</span>
            </div>
            <ToggleSwitch
              checked={projectTheme}
              onChange={(next) => {
                setProjectThemeEnabled(next)
                setProjectTheme(next)
              }}
              label={t('settings.tema.por.proyecto')}
            />
          </div>

          <div className={styles.row} hidden={hidden(t('settings.chrome.compacto'), t('settings.chrome.compacto.hint'))}>
            <div className={styles.rowText}>
              <span className={styles.rowTitle}>{t('settings.chrome.compacto')}</span>
              <span className={styles.rowHint}>{t('settings.chrome.compacto.hint')}</span>
            </div>
            <ToggleSwitch
              checked={compactChrome}
              onChange={(next) => {
                setCompactChromeEnabled(next)
                setCompactChrome(next)
              }}
              label={t('settings.chrome.compacto')}
            />
          </div>

          <div className={styles.row} hidden={hidden(t('settings.tabs.nativas'), t('settings.tabs.nativas.hint'))}>
            <div className={styles.rowText}>
              <span className={styles.rowTitle}>{t('settings.tabs.nativas')}</span>
              <span className={styles.rowHint}>{t('settings.tabs.nativas.hint')}</span>
            </div>
            <ToggleSwitch
              checked={nativeTabs}
              onChange={(next) => {
                setNativeTabsEnabled(next)
                setNativeTabs(next)
              }}
              label={t('settings.tabs.nativas')}
            />
          </div>

          <div className={styles.row} hidden={hidden(t('settings.chrome.bordes.extra'), t('settings.chrome.bordes.extra.hint'))}>
            <div className={styles.rowText}>
              <span className={styles.rowTitle}>{t('settings.chrome.bordes.extra')}</span>
              <span className={styles.rowHint}>{t('settings.chrome.bordes.extra.hint')}</span>
            </div>
            <ToggleSwitch
              checked={extraBorders}
              disabled={!compactChrome}
              onChange={(next) => {
                setExtraBordersEnabled(next)
                setExtraBorders(next)
              }}
              label={t('settings.chrome.bordes.extra')}
            />
          </div>

          <div className={styles.row} hidden={hidden(t('settings.activitybar.centrado'), t('settings.activitybar.centrado.hint'))}>
            <div className={styles.rowText}>
              <span className={styles.rowTitle}>{t('settings.activitybar.centrado')}</span>
              <span className={styles.rowHint}>{t('settings.activitybar.centrado.hint')}</span>
            </div>
            <div className={styles.rowControl}>
              <button type="button" className={styles.pickerBtn} onClick={openActivityModeMenu}>
                <span className={styles.pickerValue}>{modeLabel[activityMode]}</span>
                <ProductIcon id="chevron-down" size={12} className={styles.pickerCaret} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className={styles.row} hidden={hidden(t('settings.activitybar.desactivar'), t('settings.activitybar.desactivar.hint'))}>
            <div className={styles.rowText}>
              <span className={styles.rowTitle}>{t('settings.activitybar.desactivar')}</span>
              <span className={styles.rowHint}>{t('settings.activitybar.desactivar.hint')}</span>
            </div>
            <div className={styles.rowControl}>
              <button type="button" className={styles.pickerBtn} onClick={openDisabledSideMenu}>
                <span className={styles.pickerValue}>{sideLabel[disabledSide]}</span>
                <ProductIcon id="chevron-down" size={12} className={styles.pickerCaret} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className={styles.row} hidden={hidden(t('settings.tabs.mismo.tamano'), t('settings.tabs.mismo.tamano.hint'))}>
            <div className={styles.rowText}>
              <span className={styles.rowTitle}>
                {t('settings.tabs.mismo.tamano')}
              </span>
              <span className={styles.rowHint}>
                {t('settings.tabs.mismo.tamano.hint')}
              </span>
            </div>
            <div className={styles.rowControl}>
              <div className={styles.sliderWrap}>
                <input
                  className={styles.widthSlider}
                  type="range"
                  min={TAB_WIDTH_MIN}
                  max={TAB_WIDTH_MAX}
                  value={sliderValue}
                  disabled={!fixedTabs}
                  aria-label={t('settings.tabs.mismo.tamano.ancho')}
                  onPointerDown={beginSliderGesture}
                  onKeyDown={beginSliderGesture}
                  onChange={(event) => {
                    const position = Number(event.target.value)
                    const next = widthFromSlider(position)
                    setSliderValue(position)
                    setTabWidth(next)
                    setTabWidthState(next)
                  }}
                  onPointerUp={() => setSliderValue(sliderCenter)}
                  onKeyUp={() => setSliderValue(sliderCenter)}
                  onBlur={() => setSliderValue(sliderCenter)}
                />
                <span className={styles.widthValue}>{tabWidth} px</span>
              </div>
              <ToggleSwitch
                checked={fixedTabs}
                onChange={(next) => {
                  setTabWidthFixed(next)
                  setFixedTabs(next)
                }}
                label={t('settings.tabs.mismo.tamano')}
              />
            </div>
          </div>

          <div className={styles.row} hidden={hidden(t('settings.tabs.centrar.texto'), t('settings.tabs.centrar.texto.hint'))}>
            <div className={styles.rowText}>
              <span className={styles.rowTitle}>
                {t('settings.tabs.centrar.texto')}
              </span>
              <span className={styles.rowHint}>
                {t('settings.tabs.centrar.texto.hint')}
              </span>
            </div>
            <ToggleSwitch
              checked={centerLabel}
              disabled={!fixedTabs}
              onChange={(next) => {
                setTabLabelCentered(next)
                setCenterLabel(next)
              }}
              label={t('settings.tabs.centrar.texto')}
            />
          </div>

          {/* Ejemplo REAL: el mismo TabStrip del workspace sobre un strip efímero
              creado con la API de tabs (tabsStore + fileTab/panelTab). */}
          <div
            className={styles.exampleBox}
            hidden={hidden(t('settings.tabs.mismo.tamano.ejemplo'), '')}
          >
            <span className={styles.exampleLabel}>{t('settings.tabs.mismo.tamano.ejemplo')}</span>
            <div className={styles.exampleStrip}>
              <TabStrip stripId={PREVIEW_STRIP_ID} />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
