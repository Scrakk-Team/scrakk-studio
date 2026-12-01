// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0
// Licencia completa en LICENSE (Apache License 2.0).

/**
 * La WebContentsView es una capa NATIVA: siempre pinta por encima del DOM.
 * Para que los modales/menús de Scrakk puedan tapar la página, avisamos al main
 * de cuántos overlays hay abiertos y éste oculta la vista mientras haya uno.
 *
 * Se detecta por rol/atributo (no por clases CSS Module hasheadas) y cubre
 * tanto los portales (ContextMenu, ImageLightbox) como los mounts inline.
 */

import { api } from '@services/api'

const OVERLAY_SELECTOR = [
  '[role="dialog"]',
  '[role="menu"]',
  '[role="listbox"]',
  '[data-anchored-id]'
].join(', ')

export function installBrowserOverlayObserver(): () => void {
  if (typeof document === 'undefined') return () => undefined

  let last = -1
  let frame = 0

  const apply = (): void => {
    const count = document.querySelectorAll(OVERLAY_SELECTOR).length
    if (count === last) return
    last = count
    api.browser.setOverlayCount(count)
  }

  const schedule = (): void => {
    if (frame) return
    frame = requestAnimationFrame(() => {
      frame = 0
      apply()
    })
  }

  apply()
  const observer = new MutationObserver(schedule)
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['role', 'data-anchored-id']
  })

  return () => {
    observer.disconnect()
    if (frame) cancelAnimationFrame(frame)
    api.browser.setOverlayCount(0)
  }
}
