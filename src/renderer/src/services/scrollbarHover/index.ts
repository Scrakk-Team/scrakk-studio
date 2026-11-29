// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0
// Licencia completa en LICENSE (Apache License 2.0).

/**
 * Revelado del scrollbar universal.
 *
 * `*:hover::-webkit-scrollbar-thumb` NO es fiable en Chromium con overlay
 * scrollbars: el pseudo-elemento no se repinta cuando el cursor entra en el
 * contenedor (solo al moverlo sobre la barra o al hacer scroll). Este servicio
 * detecta por JS qué contenedor scrolleable está bajo el puntero y le pone un
 * atributo; el CSS revela el pulgar a partir de ese atributo.
 *
 * Sin clases por componente y sin escuchar scroll: aplica a CUALQUIER
 * contenedor con overflow, igual que la regla global que sustituye.
 */

const ATTR = 'data-scroll-hover'

/** ¿Este elemento tiene scroll real en algún eje? */
function isScrollable(el: Element): boolean {
  if (!(el instanceof HTMLElement)) return false
  const style = getComputedStyle(el)
  const canY = /auto|scroll/.test(style.overflowY) && el.scrollHeight > el.clientHeight + 1
  const canX = /auto|scroll/.test(style.overflowX) && el.scrollWidth > el.clientWidth + 1
  return canY || canX
}

/**
 * Instala el detector. Devuelve el cleanup (StrictMode-safe).
 */
export function installScrollbarHover(): () => void {
  if (typeof window === 'undefined') return () => undefined

  let marked: HTMLElement | null = null
  let frame = 0
  let lastX = -1
  let lastY = -1

  const clear = (): void => {
    if (marked) marked.removeAttribute(ATTR)
    marked = null
  }

  const apply = (): void => {
    frame = 0
    let el = document.elementFromPoint(lastX, lastY)
    while (el && !isScrollable(el)) el = el.parentElement
    const next = el instanceof HTMLElement ? el : null
    if (next === marked) return
    clear()
    marked = next
    if (marked) marked.setAttribute(ATTR, '')
  }

  const onMove = (event: PointerEvent): void => {
    if (event.pointerType === 'touch') return
    lastX = event.clientX
    lastY = event.clientY
    if (!frame) frame = requestAnimationFrame(apply)
  }

  window.addEventListener('pointermove', onMove, { passive: true })
  window.addEventListener('pointerleave', clear)
  window.addEventListener('blur', clear)

  return () => {
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerleave', clear)
    window.removeEventListener('blur', clear)
    if (frame) cancelAnimationFrame(frame)
    clear()
  }
}
