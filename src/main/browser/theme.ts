// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0
// Licencia completa en LICENSE (Apache License 2.0).

/** Tema que el renderer envía al main para pintar el welcome del browser. */

import type { BrowserTheme } from '@shared/browser'

const DEFAULT_THEME: BrowserTheme = {
  bg: '#0b0b0b',
  surface: '#121212',
  surfaceRaised: '#181818',
  border: '#262626',
  borderStrong: '#3a3a3a',
  text: '#f2f2f2',
  textSecondary: '#b8b8b8',
  textMuted: '#7a7a7a',
  accent: '#fb7d57',
  onAccent: '#161616',
  hover: '#1f1f1f',
  radiusSm: '8px',
  radiusMd: '12px'
}

let current: BrowserTheme = { ...DEFAULT_THEME }
const listeners = new Set<() => void>()

export function getBrowserTheme(): BrowserTheme {
  return current
}

export function setBrowserTheme(next: BrowserTheme): void {
  current = { ...DEFAULT_THEME, ...next }
  for (const listener of [...listeners]) {
    try {
      listener()
    } catch {
      // Un suscriptor roto no tumba a los demás.
    }
  }
}

export function subscribeBrowserTheme(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
