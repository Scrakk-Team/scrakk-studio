// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0
// Licencia completa en LICENSE (Apache License 2.0).

/**
 * ToggleSwitch — interruptor con role="switch", USADO POR TODA LA APP.
 *
 * Track compacto con relieve (degradado + anillo de 0.5px) y thumb que se
 * ensancha al apuntar, al estilo del switch de OpenCode. Encendido = acento
 * de la app. Accesible por teclado (es un <button> nativo) y con foco visible.
 */

import type { JSX } from 'react'
import styles from './ToggleSwitch.module.css'

interface ToggleSwitchProps {
  /** Estado actual. */
  checked: boolean
  /** Se llama con el estado siguiente. */
  onChange: (next: boolean) => void
  /** Nombre accesible (aria-label). */
  label: string
  disabled?: boolean
}

export function ToggleSwitch({
  checked,
  onChange,
  label,
  disabled = false
}: ToggleSwitchProps): JSX.Element {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      className={[styles.track, checked ? styles.on : null].filter(Boolean).join(' ')}
      onClick={() => onChange(!checked)}
    >
      <span className={styles.thumb} aria-hidden="true" />
    </button>
  )
}
