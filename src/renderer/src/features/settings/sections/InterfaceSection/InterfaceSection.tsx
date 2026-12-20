// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0
// Licencia completa en LICENSE (Apache License 2.0).

/**
 * Interfaz — opciones de apariencia del chrome: tema por proyecto, chrome
 * compacto, tabs nativas, activity bars, ancho de tabs e interfaz con
 * profundidad. Vivían en Experimental; son apariencia, así que se abren desde
 * Apariencia.
 *
 * La lista usa filas separadas por hairlines dentro de una tarjeta, al estilo
 * del panel de ajustes de OpenCode.
 */

import { useEffect, useRef, useState, type JSX, type MouseEvent, type ReactNode } from 'react'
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
  isDepthUIEnabled,
  setDepthUIEnabled,
  isDepthUIPanelsEnabled,
  setDepthUIPanelsEnabled,
  isDepthUIActivityBarEnabled,
  setDepthUIActivityBarEnabled,
  subscribeToDepthUI
} from '@services/depthUI'
import {
  isCompactChromeEnabled,
  setCompactChromeEnabled,
  isExtraBordersEnabled,
  setExtraBordersEnabled,
  subscribeToCompactChrome
} from '@services/compactChrome'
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
import styles from './InterfaceSection.module.css'

interface RowProps {
  title: string
  hint: string
  /** Control a la derecha. */
  children: ReactNode
  /** Contenido opcional a la izquierda del texto (chevron de grupo). */
  leading?: ReactNode
}

/** Fila de ajuste: título + pista a la izquierda y control a la derecha. */
function Row({ title, hint, children, leading }: RowProps): JSX.Element {
  return (
    <div className={styles.row}>
      <div className={styles.rowMain}>
        {leading}
        <div className={styles.rowText}>
          <span className={styles.rowTitle}>{title}</span>
          <span className={styles.rowHint}>{hint}</span>
        </div>
      </div>
      {children}
    </div>
  )
}

export function InterfaceSection(): JSX.Element {
  const [projectTheme, setProjectTheme] = useState<boolean>(() => isProjectThemeEnabled())
  const [compactChrome, setCompactChrome] = useState<boolean>(() => isCompactChromeEnabled())
  const [nativeTabs, setNativeTabs] = useState<boolean>(() => isNativeTabsEnabled())
  const [depthUI, setDepthUI] = useState<boolean>(() => isDepthUIEnabled())
  const [depthPanels, setDepthPanels] = useState<boolean>(() => isDepthUIPanelsEnabled())
  const [depthActivityBar, setDepthActivityBar] = useState<boolean>(() => isDepthUIActivityBarEnabled())
  const [depthExpanded, setDepthExpanded] = useState(false)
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

  useEffect(() => subscribeToProjectTheme(() => setProjectTheme(isProjectThemeEnabled())), [])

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
      subscribeToDepthUI(() => {
        setDepthUI(isDepthUIEnabled())
        setDepthPanels(isDepthUIPanelsEnabled())
        setDepthActivityBar(isDepthUIActivityBarEnabled())
      }),
    []
  )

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
      <div className={styles.headerText}>
        <h3>{t('settings.interfaz')}</h3>
        <p>{t('settings.interfaz.hint')}</p>
      </div>

      <div className={styles.card}>
        <Row title={t('settings.tema.por.proyecto')} hint={t('settings.tema.por.proyecto.hint')}>
          <ToggleSwitch
            checked={projectTheme}
            onChange={(next) => {
              setProjectThemeEnabled(next)
              setProjectTheme(next)
            }}
            label={t('settings.tema.por.proyecto')}
          />
        </Row>

        <Row title={t('settings.chrome.compacto')} hint={t('settings.chrome.compacto.hint')}>
          <ToggleSwitch
            checked={compactChrome}
            onChange={(next) => {
              setCompactChromeEnabled(next)
              setCompactChrome(next)
            }}
            label={t('settings.chrome.compacto')}
          />
        </Row>

        <Row title={t('settings.chrome.bordes.extra')} hint={t('settings.chrome.bordes.extra.hint')}>
          <ToggleSwitch
            checked={extraBorders}
            disabled={!compactChrome}
            onChange={(next) => {
              setExtraBordersEnabled(next)
              setExtraBorders(next)
            }}
            label={t('settings.chrome.bordes.extra')}
          />
        </Row>

        <Row title={t('settings.tabs.nativas')} hint={t('settings.tabs.nativas.hint')}>
          <ToggleSwitch
            checked={nativeTabs}
            onChange={(next) => {
              setNativeTabsEnabled(next)
              setNativeTabs(next)
            }}
            label={t('settings.tabs.nativas')}
          />
        </Row>

        <Row title={t('settings.activitybar.centrado')} hint={t('settings.activitybar.centrado.hint')}>
          <button
            type="button"
            className={styles.pickerBtn}
            onClick={openActivityModeMenu}
          >
            <span className={styles.pickerValue}>{modeLabel[activityMode]}</span>
            <ProductIcon id="chevron-down" size={12} className={styles.pickerCaret} aria-hidden="true" />
          </button>
        </Row>

        <Row title={t('settings.activitybar.desactivar')} hint={t('settings.activitybar.desactivar.hint')}>
          <button
            type="button"
            className={styles.pickerBtn}
            onClick={openDisabledSideMenu}
          >
            <span className={styles.pickerValue}>{sideLabel[disabledSide]}</span>
            <ProductIcon id="chevron-down" size={12} className={styles.pickerCaret} aria-hidden="true" />
          </button>
        </Row>

        <Row title={t('settings.tabs.mismo.tamano')} hint={t('settings.tabs.mismo.tamano.hint')}>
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
        </Row>

        <Row title={t('settings.tabs.centrar.texto')} hint={t('settings.tabs.centrar.texto.hint')}>
          <ToggleSwitch
            checked={centerLabel}
            disabled={!fixedTabs}
            onChange={(next) => {
              setTabLabelCentered(next)
              setCenterLabel(next)
            }}
            label={t('settings.tabs.centrar.texto')}
          />
        </Row>

        {/* Grupo desplegable: interfaz con profundidad + sus sub-opciones. */}
        <div className={styles.group}>
          <Row
            title={t('settings.interfaz.con.profundidad')}
            hint={t('settings.interfaz.con.profundidad.hint')}
            leading={
              <button
                type="button"
                className={styles.expandBtn}
                aria-expanded={depthExpanded}
                aria-label={t('settings.interfaz.con.profundidad')}
                onClick={() => setDepthExpanded((prev) => !prev)}
              >
                <ProductIcon
                  id="chevron-right"
                  size={12}
                  className={depthExpanded ? styles.chevronOpen : styles.chevron}
                  aria-hidden="true"
                />
              </button>
            }
          >
            <ToggleSwitch
              checked={depthUI}
              onChange={(next) => {
                setDepthUIEnabled(next)
                setDepthUI(next)
              }}
              label={t('settings.interfaz.con.profundidad')}
            />
          </Row>
          {depthExpanded ? (
            <div className={styles.children}>
              <Row
                title={t('settings.interfaz.con.profundidad.paneles')}
                hint={t('settings.interfaz.con.profundidad.paneles.hint')}
              >
                <ToggleSwitch
                  checked={depthPanels}
                  disabled={!depthUI}
                  onChange={(next) => {
                    setDepthUIPanelsEnabled(next)
                    setDepthPanels(next)
                  }}
                  label={t('settings.interfaz.con.profundidad.paneles')}
                />
              </Row>
              <Row
                title={t('settings.interfaz.con.profundidad.activitybar')}
                hint={t('settings.interfaz.con.profundidad.activitybar.hint')}
              >
                <ToggleSwitch
                  checked={depthActivityBar}
                  disabled={!depthUI}
                  onChange={(next) => {
                    setDepthUIActivityBarEnabled(next)
                    setDepthActivityBar(next)
                  }}
                  label={t('settings.interfaz.con.profundidad.activitybar')}
                />
              </Row>
            </div>
          ) : null}
        </div>
      </div>

      {/* Ejemplo REAL: el mismo TabStrip del workspace sobre un strip efímero
          creado con la API de tabs (tabsStore + fileTab/panelTab). */}
      <div className={styles.exampleBox}>
        <span className={styles.exampleLabel}>{t('settings.tabs.mismo.tamano.ejemplo')}</span>
        <div className={styles.exampleStrip}>
          <TabStrip stripId={PREVIEW_STRIP_ID} />
        </div>
      </div>
    </div>
  )
}
