// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0
// Licencia completa en LICENSE (Apache License 2.0).

/** Interfaz con profundidad (experimental): API de activar/desactivar. */

import { beforeEach, describe, expect, it, vi } from 'vitest'

const store = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => {
    store.set(k, v)
  },
  removeItem: (k: string) => {
    store.delete(k)
  }
})

const attrs = new Map<string, string>()
vi.stubGlobal('document', {
  documentElement: {
    setAttribute: (k: string, v: string) => attrs.set(k, v),
    removeAttribute: (k: string) => attrs.delete(k),
    getAttribute: (k: string) => attrs.get(k) ?? null
  }
})

const {
  isDepthUIEnabled,
  setDepthUIEnabled,
  isDepthUIPanelsEnabled,
  setDepthUIPanelsEnabled,
  isDepthUIActivityBarEnabled,
  setDepthUIActivityBarEnabled,
  subscribeToDepthUI,
  installDepthUI,
  _resetDepthUIForTests
} = await import('../src/renderer/src/services/depthUI')

beforeEach(() => {
  store.clear()
  attrs.clear()
  _resetDepthUIForTests()
})

describe('depth UI', () => {
  it('empieza apagada', () => {
    expect(isDepthUIEnabled()).toBe(false)
    expect(attrs.has('data-depth-ui')).toBe(false)
  })

  it('activa y desactiva el atributo en <html>', () => {
    setDepthUIEnabled(true)
    expect(isDepthUIEnabled()).toBe(true)
    expect(attrs.has('data-depth-ui')).toBe(true)

    setDepthUIEnabled(false)
    expect(isDepthUIEnabled()).toBe(false)
    expect(attrs.has('data-depth-ui')).toBe(false)
  })

  it('persiste la preferencia', () => {
    setDepthUIEnabled(true)
    expect(store.get('scrakk-studio:depth-ui')).toBe('1')
    setDepthUIEnabled(false)
    expect(store.get('scrakk-studio:depth-ui')).toBe('0')
  })

  it('notifica a los suscriptores del cambio', () => {
    const listener = vi.fn()
    const unsubscribe = subscribeToDepthUI(listener)
    setDepthUIEnabled(true)
    expect(listener).toHaveBeenCalledTimes(1)
    unsubscribe()
    setDepthUIEnabled(false)
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('installDepthUI refleja el estado actual al arrancar', () => {
    setDepthUIEnabled(true)
    attrs.clear()
    const uninstall = installDepthUI()
    expect(attrs.has('data-depth-ui')).toBe(true)
    uninstall()
    expect(attrs.has('data-depth-ui')).toBe(false)
  })

  it('sub-opción de paneles: atributo propio, persistencia y reset', () => {
    expect(isDepthUIPanelsEnabled()).toBe(false)

    setDepthUIPanelsEnabled(true)
    expect(isDepthUIPanelsEnabled()).toBe(true)
    expect(attrs.has('data-depth-ui-panels')).toBe(true)
    expect(store.get('scrakk-studio:depth-ui-panels')).toBe('1')

    setDepthUIPanelsEnabled(false)
    expect(attrs.has('data-depth-ui-panels')).toBe(false)
    expect(store.get('scrakk-studio:depth-ui-panels')).toBe('0')
  })

  it('sub-opción de activity bars: atributo propio y persistencia', () => {
    expect(isDepthUIActivityBarEnabled()).toBe(false)

    setDepthUIActivityBarEnabled(true)
    expect(isDepthUIActivityBarEnabled()).toBe(true)
    expect(attrs.has('data-depth-ui-activitybar')).toBe(true)
    expect(store.get('scrakk-studio:depth-ui-activitybar')).toBe('1')

    setDepthUIActivityBarEnabled(false)
    expect(attrs.has('data-depth-ui-activitybar')).toBe(false)
  })
})
