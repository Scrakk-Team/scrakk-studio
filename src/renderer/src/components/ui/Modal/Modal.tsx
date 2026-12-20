// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0
// Licencia completa en LICENSE (Apache License 2.0).

import { useEffect, useRef, type JSX, type ReactNode } from 'react'
import { ProductIcon } from '@services/productIcons/components'
import { IconButton } from '../IconButton/IconButton'
import styles from './Modal.module.css'

import { t } from '@core/i18n'
/**
 * Tamaños del panel: md (default), xl para paneles grandes y full para vistas
 * que ocupan toda la ventana (ajustes).
 */
export type ModalSize = 'sm' | 'md' | 'xl' | 'full'

interface ModalProps {
  open: boolean
  onClose: () => void
  /** Si se pasa, el header muestra una flecha para volver a la app. */
  onBack?: () => void
  title: string
  children: ReactNode
  size?: ModalSize
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'

/**
 * Primitive UI — modal plano (sin sombras ni glow): overlay oscuro,
 * panel centrado con título, botón de cierre, Esc y click afuera cierran.
 * Al abrir, el foco entra al panel y queda atrapado (Tab cicla adentro);
 * al cerrar, el foco vuelve al elemento que lo abrió.
 */
export function Modal({
  open,
  onClose,
  onBack,
  title,
  children,
  size = 'md'
}: ModalProps): JSX.Element | null {
  const panelRef = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (!open) return
    const previousFocus = document.activeElement as HTMLElement | null
    panelRef.current?.focus()

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        onCloseRef.current()
        return
      }
      if (event.key !== 'Tab') return
      const focusables = panelRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
      if (!focusables || focusables.length === 0) return
      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      const active = document.activeElement
      const insidePanel = panelRef.current?.contains(active) ?? false
      if (event.shiftKey && (active === first || !insidePanel)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && (active === last || !insidePanel)) {
        event.preventDefault()
        first.focus()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      // Solo al cerrar de verdad (deps [open]): el foco vuelve al trigger.
      previousFocus?.focus()
    }
  }, [open])

  if (!open) return null

  const sizeClass =
    size === 'xl' ? styles.panelXl : size === 'full' ? styles.panelFull : null

  return (
    <div
      className={[styles.overlay, size === 'full' ? styles.overlayFull : null]
        .filter(Boolean)
        .join(' ')}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        data-depth-surface="overlay"
        className={[styles.panel, sizeClass].filter(Boolean).join(' ')}
      >
        <header className={styles.header}>
          <div className={styles.headerLeft}>
            {onBack ? (
              <IconButton label={t('common.volver.a.la.app')} size="sm" onClick={onBack}>
                <ProductIcon id="arrow-left" size={14} />
              </IconButton>
            ) : null}
            <h2 className={styles.title}>{title}</h2>
          </div>
          <IconButton label={t('common.cerrar')} size="sm" onClick={onClose}>
            <ProductIcon id="close" size={14} />
          </IconButton>
        </header>
        <div className={styles.body}>{children}</div>
      </div>
    </div>
  )
}
