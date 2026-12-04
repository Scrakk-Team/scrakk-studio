// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0
// Licencia completa en LICENSE (Apache License 2.0).

import type { InnertaModule } from './InnertaEngine'
import { isShortcutConsumed } from '@services/shortcuts'

/**
 * Input del host → Innerta (WASM).
 *
 * El puerto GLFW de emscripten no entrega los eventos del canvas de forma
 * fiable, así que el canvas del editor enruta pointer/keyboard/wheel aquí y se
 * empujan directo a los exports C (InnertaMouse* / InnertaKey / InnertaChar).
 * Los keycodes se convierten de `KeyboardEvent.code` (físico) a GLFW.
 */

// GLFW_KEY_* de glfw3.h
const CODE_TO_GLFW: Record<string, number> = {
  Space: 32,
  Quote: 39,
  Comma: 44,
  Minus: 45,
  Period: 46,
  Slash: 47,
  Semicolon: 59,
  Equal: 61,
  BracketLeft: 91,
  Backslash: 92,
  BracketRight: 93,
  Backquote: 96,
  Escape: 256,
  Enter: 257,
  Tab: 258,
  Backspace: 259,
  Insert: 260,
  Delete: 261,
  ArrowRight: 262,
  ArrowLeft: 263,
  ArrowDown: 264,
  ArrowUp: 265,
  PageUp: 266,
  PageDown: 267,
  Home: 268,
  End: 269,
  CapsLock: 280,
  ScrollLock: 281,
  NumLock: 282,
  PrintScreen: 283,
  Pause: 284,
  ShiftLeft: 340,
  ControlLeft: 341,
  AltLeft: 342,
  MetaLeft: 343,
  ShiftRight: 344,
  ControlRight: 345,
  AltRight: 346,
  MetaRight: 347,
  ContextMenu: 348,
  NumpadDecimal: 330,
  NumpadDivide: 331,
  NumpadMultiply: 332,
  NumpadSubtract: 333,
  NumpadAdd: 334,
  NumpadEnter: 335,
  NumpadEqual: 336
}

for (let i = 0; i < 10; i++) CODE_TO_GLFW[`Digit${i}`] = 48 + i
for (let i = 0; i < 26; i++) CODE_TO_GLFW[`Key${String.fromCharCode(65 + i)}`] = 65 + i
for (let i = 0; i < 10; i++) CODE_TO_GLFW[`Numpad${i}`] = 320 + i
for (let i = 1; i <= 25; i++) CODE_TO_GLFW[`F${i}`] = 289 + i // GLFW F1 = 290

// GLFW_MOD_*
function modsOf(e: { shiftKey: boolean; ctrlKey: boolean; altKey: boolean; metaKey: boolean }): number {
  return (
    (e.shiftKey ? 0x01 : 0) |
    (e.ctrlKey ? 0x02 : 0) |
    (e.altKey ? 0x04 : 0) |
    (e.metaKey ? 0x08 : 0)
  )
}

// DOM button → GLFW (DOM: 0=izq, 1=medio, 2=der; GLFW: 0=izq, 1=der, 2=medio)
/**
 * DOM PointerEvent.button → índice GLFW.
 *
 * DOM: 0=izq, 1=medio, 2=der, 3=atrás, 4=adelante.
 * GLFW: 0=izq, 1=der, 2=medio, 3..=botones EXTRA.
 *
 * OJO: antes CUALQUIER cosa que no fuera 1/2 caía en 0 (izquierdo), así que los
 * botones extra llegaban como click izquierdo y una app que los bindea (nvim
 * `<X1Mouse>`) nunca los veía.
 */
function buttonToGlfw(button: number): number {
  if (button === 1) return 2 // medio
  if (button === 2) return 1 // derecho
  if (button >= 3) return 3 + (button - 3) // atrás/adelante/… → 3,4,5…
  return 0 // izquierdo
}

function offsetX(e: PointerEvent, canvas: HTMLCanvasElement): number {
  return e.clientX - canvas.getBoundingClientRect().left
}

function offsetY(e: PointerEvent, canvas: HTMLCanvasElement): number {
  return e.clientY - canvas.getBoundingClientRect().top
}

export interface InnertaInputHandle {
  dispose(): void
}

export interface WireInnertaInputOpts {
  /** Si true, no registra handler de keyboard (para terminal PTY). */
  skipKeyboard?: boolean
  /**
   * Se llama ANTES de entregar la tecla al motor. Devuelve `true` si la
   * consumió (p. ej. la lista de sugerencias con ↑↓/Enter/Esc): el editor no
   * la ve. Ver `@services/completion`.
   */
  interceptKey?: (event: KeyboardEvent) => boolean
  /** Se llama DESPUÉS de entregarle la tecla al motor (para reaccionar). */
  onKeyDelivered?: (event: KeyboardEvent, kind: 'char' | 'key') => void
}

/**
 * Conecta los eventos del canvas a los exports C de input. Devuelve un handle
 * para desconectar (dispose). No-op mientras el module sea null.
 */
export function wireInnertaInput(
  canvas: HTMLCanvasElement,
  getModule: () => InnertaModule | null,
  opts?: WireInnertaInputOpts
): InnertaInputHandle {
  const module = (): InnertaModule | null => getModule()
  let capturedPointerId: number | null = null

  /**
   * Suelta todos los botones (blur / pointercancel / lostpointercapture).
   * Transporte fiel: el engine filtra releases redundantes por su cuenta
   * (m_mouseButtonDown), así que re-enviar de más aquí es inofensivo y
   * auto-sana desincronizaciones (HMR, captura fallida).
   */
  const releaseAllButtons = (): void => {
    const m = module()
    if (m) {
      m.mouseButton(0, 0, 0) // izquierdo
      m.mouseButton(1, 0, 0) // derecho
      m.mouseButton(2, 0, 0) // medio
      m.mouseButton(3, 0, 0) // extra (X1)
      m.mouseButton(4, 0, 0) // extra (X2)
    }
    if (capturedPointerId !== null) {
      try {
        canvas.releasePointerCapture(capturedPointerId)
      } catch {
        /* sin capture */
      }
      capturedPointerId = null
    }
  }

  const onPointerMove = (e: PointerEvent): void => {
    module()?.mouseMove(offsetX(e, canvas), offsetY(e, canvas))
  }

  const onPointerDown = (e: PointerEvent): void => {
    try {
      canvas.setPointerCapture(e.pointerId)
      capturedPointerId = e.pointerId
    } catch {
      /* pointer ya liberado */
    }
    canvas.focus()
    const m = module()
    if (m) {
      m.setFocus(true)
      m.mouseMove(offsetX(e, canvas), offsetY(e, canvas))
      m.mouseButton(buttonToGlfw(e.button), 1, modsOf(e))
    }
    e.preventDefault()
  }

  const onPointerUp = (e: PointerEvent): void => {
    const m = module()
    if (m) {
      m.mouseMove(offsetX(e, canvas), offsetY(e, canvas))
      m.mouseButton(buttonToGlfw(e.button), 0, modsOf(e))
    }
    if (capturedPointerId === e.pointerId) {
      try {
        canvas.releasePointerCapture(e.pointerId)
      } catch {
        /* sin capture */
      }
      capturedPointerId = null
    }
  }

  const onPointerCancel = (): void => {
    releaseAllButtons()
    module()?.mouseLeave()
  }

  const onLostPointerCapture = (): void => {
    releaseAllButtons()
  }

  const onPointerLeave = (): void => {
    if (capturedPointerId === null) {
      module()?.mouseLeave()
    }
  }

  const onWheel = (e: WheelEvent): void => {
    // deltaMode 0=px, 1=lines → normalizar a px y a unidades GLFW (~1 notch = 120px)
    const px = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY
    const pxX = e.deltaMode === 1 ? e.deltaX * 16 : e.deltaX
    // GLFW: yoffset > 0 = scroll up; el navegador entrega deltaY > 0 con el
    // wheel hacia abajo → se niega para que coincida con OnScroll.
    //
    // 100 px = UNA muesca de rueda (lo que manda Chromium): así el motor recibe
    // exactamente 1.0 por muesca y puede emitir UN evento por muesca (ver
    // `m_termWheelAccum`). Con 120 la muesca valía 0.83 y todo quedaba a medias.
    module()?.scroll(-pxX / 100, -px / 100)
    e.preventDefault()
  }

  const onKeyDown = (e: KeyboardEvent): void => {
    // El sistema de atajos corre en CAPTURA: si esta tecla ya fue consumida
    // (p. ej. Ctrl+Tab), NO se entrega al motor — antes insertaba un tab.
    if (isShortcutConsumed(e)) return
    // No interferir con composición IME ni teclas muertas (tildes á/é/í/ó/ú).
    if (e.isComposing || e.key === 'Dead' || e.key === 'Process') return
    const m = module()
    if (!m) return

    // El autocompletado intercepta ANTES que el motor: si la lista está abierta
    // y la tecla es de navegación/aceptar, el editor no la ve.
    if (opts?.interceptKey?.(e)) {
      e.preventDefault()
      return
    }

    const glfwKey = CODE_TO_GLFW[e.code]
    const mods = modsOf(e)

    // Ctrl+V / Cmd+V: el engine pega desde su clipboard interno (_SetInnertaWasmClipboard),
    // así que el host precarga el texto del portapapeles del navegador antes de
    // entregar la tecla. Si la lectura falla o no hay clipboard API, se entrega igual.
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'v') {
      e.preventDefault()
      const forward = (): void => {
        const mm = module()
        if (mm && glfwKey !== undefined) mm.key(glfwKey, e.repeat ? 2 : 1, mods)
        opts?.onKeyDelivered?.(e, 'key')
      }
      const readText = navigator.clipboard?.readText
      if (typeof readText !== 'function') {
        forward()
        return
      }
      readText
        .call(navigator.clipboard)
        .then((text) => {
          const mm = module()
          if (!mm) return
          mm.setWasmClipboard?.(text)
          forward()
        })
        .catch(forward)
      return
    }

    // AltGr en Windows/Linux llega como ctrlKey+altKey (o AltGraph): los
    // caracteres imprimibles ({, }, [, ], \, @, |, ~) deben entrar por char().
    const isAltGr =
      (typeof e.getModifierState === 'function' && e.getModifierState('AltGraph')) ||
      (e.ctrlKey && e.altKey && !e.metaKey)
    const isPrintable =
      e.key.length === 1 && !e.metaKey && (isAltGr || (!e.ctrlKey && !e.altKey))
    if (isPrintable) {
      // Caracter imprimible → char (inserta texto).
      m.char(e.key.codePointAt(0) ?? 0)
      opts?.onKeyDelivered?.(e, 'char')
    } else if (glfwKey !== undefined) {
      // Navegación / shortcuts → key con GLFW_KEY + mods (press/repeat).
      m.key(glfwKey, e.repeat ? 2 : 1, mods)
      opts?.onKeyDelivered?.(e, 'key')
    }
    // Evitar defaults del navegador (scroll con flechas, Tab cambia foco, etc.)
    e.preventDefault()
  }

  const onCompositionEnd = (e: CompositionEvent): void => {
    const m = module()
    if (!m || !e.data) return
    for (const ch of e.data) {
      const cp = ch.codePointAt(0)
      if (cp !== undefined) m.char(cp)
    }
  }

  const onWindowBlur = (): void => {
    releaseAllButtons()
    module()?.setFocus(false)
  }

  const onCanvasFocus = (): void => {
    module()?.setFocus(true)
  }

  const onCanvasBlur = (): void => {
    releaseAllButtons()
    module()?.setFocus(false)
  }

  canvas.addEventListener('pointermove', onPointerMove)
  canvas.addEventListener('pointerdown', onPointerDown)
  canvas.addEventListener('pointerup', onPointerUp)
  canvas.addEventListener('pointercancel', onPointerCancel)
  canvas.addEventListener('lostpointercapture', onLostPointerCapture)
  canvas.addEventListener('pointerleave', onPointerLeave)
  canvas.addEventListener('wheel', onWheel, { passive: false })
  if (!opts?.skipKeyboard) {
    canvas.addEventListener('keydown', onKeyDown)
    canvas.addEventListener('compositionend', onCompositionEnd)
  }
  canvas.addEventListener('focus', onCanvasFocus)
  canvas.addEventListener('blur', onCanvasBlur)
  window.addEventListener('blur', onWindowBlur)

  return {
    dispose(): void {
      releaseAllButtons()
      canvas.removeEventListener('pointermove', onPointerMove)
      canvas.removeEventListener('pointerdown', onPointerDown)
      canvas.removeEventListener('pointerup', onPointerUp)
      canvas.removeEventListener('pointercancel', onPointerCancel)
      canvas.removeEventListener('lostpointercapture', onLostPointerCapture)
      canvas.removeEventListener('pointerleave', onPointerLeave)
      canvas.removeEventListener('wheel', onWheel)
      canvas.removeEventListener('keydown', onKeyDown)
      canvas.removeEventListener('compositionend', onCompositionEnd)
      canvas.removeEventListener('focus', onCanvasFocus)
      canvas.removeEventListener('blur', onCanvasBlur)
      window.removeEventListener('blur', onWindowBlur)
    }
  }
}