// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0
// Licencia completa en LICENSE (Apache License 2.0).

/**
 * Interfaz con profundidad (experimental).
 *
 * Efecto del lenguaje visual de OpenCode Desktop: cada superficie elevada
 * dibuja un borde superior de 1px (luz), un anillo de 0.5px en los laterales y
 * una sombra corta hacia abajo. El resultado es relieve, no un borde duro.
 *
 * El estado se publica como `data-depth-ui` en <html>: el CSS global define
 * los tokens (`--depth-elevation`) y cualquier componente se suma al efecto
 * declarando `data-depth-surface`.
 */

const KEY = 'scrakk-studio:depth-ui'
const ATTR = 'data-depth-ui'
/** Sub-opción: replica el relieve en los paneles del layout. */
const PANELS_KEY = 'scrakk-studio:depth-ui-panels'
const PANELS_ATTR = 'data-depth-ui-panels'
/** Sub-opción: replica el relieve en las activity bars. */
const ACTIVITYBAR_KEY = 'scrakk-studio:depth-ui-activitybar'
const ACTIVITYBAR_ATTR = 'data-depth-ui-activitybar'

type Listener = () => void
const listeners = new Set<Listener>()

function read(): boolean {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

let enabled = read()
let panels = readPanels()
let activitybar = readActivitybar()

function readPanels(): boolean {
  try {
    return localStorage.getItem(PANELS_KEY) === '1'
  } catch {
    return false
  }
}

function readActivitybar(): boolean {
  try {
    return localStorage.getItem(ACTIVITYBAR_KEY) === '1'
  } catch {
    return false
  }
}

function applyAttribute(): void {
  if (typeof document === 'undefined') return
  const html = document.documentElement
  if (enabled) html.setAttribute(ATTR, '')
  else html.removeAttribute(ATTR)
  // El CSS exige AMBOS atributos: cada sub-opción sólo tiene efecto con la
  // profundidad activa, pero se guardan aparte para no perder la preferencia.
  if (panels) html.setAttribute(PANELS_ATTR, '')
  else html.removeAttribute(PANELS_ATTR)
  if (activitybar) html.setAttribute(ACTIVITYBAR_ATTR, '')
  else html.removeAttribute(ACTIVITYBAR_ATTR)
}

function emit(): void {
  for (const listener of [...listeners]) {
    try {
      listener()
    } catch {
      // Suscriptor roto no tumba a los demás.
    }
  }
}

export function isDepthUIEnabled(): boolean {
  return enabled
}

export function setDepthUIEnabled(next: boolean): void {
  if (enabled === next) return
  enabled = next
  try {
    localStorage.setItem(KEY, next ? '1' : '0')
  } catch {
    /* sin storage: solo memoria */
  }
  applyAttribute()
  emit()
}

export function subscribeToDepthUI(listener: Listener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function isDepthUIPanelsEnabled(): boolean {
  return panels
}

export function setDepthUIPanelsEnabled(next: boolean): void {
  if (panels === next) return
  panels = next
  try {
    localStorage.setItem(PANELS_KEY, next ? '1' : '0')
  } catch {
    /* sin storage: solo memoria */
  }
  applyAttribute()
  emit()
}

export function isDepthUIActivityBarEnabled(): boolean {
  return activitybar
}

export function setDepthUIActivityBarEnabled(next: boolean): void {
  if (activitybar === next) return
  activitybar = next
  try {
    localStorage.setItem(ACTIVITYBAR_KEY, next ? '1' : '0')
  } catch {
    /* sin storage: solo memoria */
  }
  applyAttribute()
  emit()
}

/** Se llama una vez al arrancar para reflejar la preferencia persistida. */
export function installDepthUI(): () => void {
  applyAttribute()
  return () => {
    if (typeof document !== 'undefined') {
      document.documentElement.removeAttribute(ATTR)
      document.documentElement.removeAttribute(PANELS_ATTR)
      document.documentElement.removeAttribute(ACTIVITYBAR_ATTR)
    }
  }
}

/** Solo tests. */
export function _resetDepthUIForTests(): void {
  enabled = false
  panels = false
  activitybar = false
  listeners.clear()
  if (typeof document !== 'undefined') {
    document.documentElement.removeAttribute(ATTR)
    document.documentElement.removeAttribute(PANELS_ATTR)
    document.documentElement.removeAttribute(ACTIVITYBAR_ATTR)
  }
}
