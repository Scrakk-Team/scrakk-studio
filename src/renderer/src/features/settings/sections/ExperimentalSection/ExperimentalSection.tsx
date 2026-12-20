// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0

import { useEffect, useState, type JSX } from 'react'
import { ToggleSwitch } from '@ui'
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
import { t } from '@core/i18n'
import styles from './ExperimentalSection.module.css'

/**
 * Experimental — sólo comportamiento que todavía se está probando. Las
 * opciones de apariencia (chrome, tabs, activity bars, profundidad) viven en
 * Apariencia → Interfaz.
 */
export function ExperimentalSection(): JSX.Element {
  const [skipFiles, setSkipFiles] = useState<boolean>(() => isSkipFilesOnExpandAll())
  const [hidePanels, setHidePanels] = useState<boolean>(() => isExternalOpenHidePanels())

  useEffect(
    () =>
      subscribeExplorerSettings(() => {
        setSkipFiles(isSkipFilesOnExpandAll())
      }),
    []
  )

  useEffect(() => subscribeExternalOpenSettings(() => setHidePanels(isExternalOpenHidePanels())), [])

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
          <div className={styles.row}>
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

          <div className={styles.row}>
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
        </div>
      </div>
    </div>
  )
}
