// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0
// Licencia completa en LICENSE (Apache License 2.0).

import { afterEach, describe, expect, it, vi } from 'vitest'
import { wireInnertaInput } from '@features/editor/engines/innerta/innertaInput'
import { fileUriToPath } from '@features/editor/definitionNavigation'
import { saveFileByPath } from '@features/editor/save'
import { hasFileSession } from '@features/editor/fileSession'
import { clearProvidedContent, setProvidedContent } from '@features/editor/providedContent'

const { InnertaEngine } = await import(
  '../src/renderer/src/features/editor/engines/innerta/InnertaEngine'
)

type Listener = (event: any) => void

function createFakeEventTarget() {
  const map = new Map<string, Set<Listener>>()
  return {
    addEventListener(type: string, cb: Listener) {
      let set = map.get(type)
      if (!set) {
        set = new Set()
        map.set(type, set)
      }
      set.add(cb)
    },
    removeEventListener(type: string, cb: Listener) {
      map.get(type)?.delete(cb)
    },
    dispatch(type: string, event: any) {
      for (const cb of [...(map.get(type) ?? [])]) cb(event)
    },
    listenerCount(type: string) {
      return map.get(type)?.size ?? 0
    }
  }
}

describe('fileUriToPath', () => {
  it('normaliza URIs de Windows eliminando la barra inicial', () => {
    expect(fileUriToPath('file:///C:/Users/dev/app.ts')).toBe('C:/Users/dev/app.ts')
    expect(fileUriToPath('file:///c%3A/mi%20proyecto/index.ts')).toBe('c:/mi proyecto/index.ts')
  })

  it('conserva rutas POSIX sin alterar la barra raíz', () => {
    expect(fileUriToPath('file:///home/dev/app.ts')).toBe('/home/dev/app.ts')
  })
})

describe('wireInnertaInput (AltGr, IME y portapapeles)', () => {
  const originalWindow = globalThis.window
  const originalNavigator = globalThis.navigator

  afterEach(() => {
    Object.defineProperty(globalThis, 'window', { value: originalWindow, configurable: true })
    Object.defineProperty(globalThis, 'navigator', {
      value: originalNavigator,
      configurable: true
    })
  })

  function setupInput() {
    const win = createFakeEventTarget()
    const canvas = createFakeEventTarget() as any
    Object.defineProperty(globalThis, 'window', { value: win, configurable: true })
    const mod: any = {
      char: vi.fn(),
      key: vi.fn(),
      mouseButton: vi.fn(),
      mouseMove: vi.fn(),
      mouseLeave: vi.fn(),
      scroll: vi.fn(),
      setFocus: vi.fn(),
      setWasmClipboard: vi.fn()
    }
    const handle = wireInnertaInput(canvas, () => mod)
    return { canvas, mod, handle }
  }

  it('entrega caracteres escritos con AltGr (ctrl+alt) vía char()', () => {
    const { canvas, mod, handle } = setupInput()
    const preventDefault = vi.fn()
    canvas.dispatch('keydown', {
      key: '{',
      code: 'Quote',
      ctrlKey: true,
      altKey: true,
      shiftKey: false,
      metaKey: false,
      isComposing: false,
      repeat: false,
      getModifierState: (m: string) => m === 'AltGraph',
      preventDefault
    })
    expect(mod.char).toHaveBeenCalledWith('{'.codePointAt(0))
    expect(mod.key).not.toHaveBeenCalled()
    expect(preventDefault).toHaveBeenCalled()
    handle.dispose()
  })

  it('no bloquea teclas muertas ni composición IME y entrega texto en compositionend', () => {
    const { canvas, mod, handle } = setupInput()
    const preventDefault = vi.fn()
    canvas.dispatch('keydown', {
      key: 'Dead',
      code: 'BracketLeft',
      ctrlKey: false,
      altKey: false,
      shiftKey: false,
      metaKey: false,
      isComposing: false,
      preventDefault
    })
    expect(preventDefault).not.toHaveBeenCalled()
    expect(mod.char).not.toHaveBeenCalled()
    expect(mod.key).not.toHaveBeenCalled()

    canvas.dispatch('compositionend', { data: 'áñ' })
    expect(mod.char).toHaveBeenNthCalledWith(1, 'á'.codePointAt(0))
    expect(mod.char).toHaveBeenNthCalledWith(2, 'ñ'.codePointAt(0))
    handle.dispose()
  })

  it('Ctrl+V entrega la tecla aunque navigator.clipboard no esté disponible', () => {
    Object.defineProperty(globalThis, 'navigator', { value: {}, configurable: true })
    const { canvas, mod, handle } = setupInput()
    const preventDefault = vi.fn()
    canvas.dispatch('keydown', {
      key: 'v',
      code: 'KeyV',
      ctrlKey: true,
      altKey: false,
      shiftKey: false,
      metaKey: false,
      isComposing: false,
      repeat: false,
      preventDefault
    })
    expect(preventDefault).toHaveBeenCalled()
    expect(mod.key).toHaveBeenCalledWith(86, 1, 0x02)
    handle.dispose()
  })
})

describe('InnertaEngine ciclo de vida, resize y streaming', () => {
  const originalWindow = globalThis.window
  const originalResizeObserver = globalThis.ResizeObserver
  const originalRaf = globalThis.requestAnimationFrame
  const originalCancelRaf = globalThis.cancelAnimationFrame

  afterEach(() => {
    Object.defineProperty(globalThis, 'window', { value: originalWindow, configurable: true })
    Object.defineProperty(globalThis, 'ResizeObserver', {
      value: originalResizeObserver,
      configurable: true
    })
    Object.defineProperty(globalThis, 'requestAnimationFrame', {
      value: originalRaf,
      configurable: true
    })
    Object.defineProperty(globalThis, 'cancelAnimationFrame', {
      value: originalCancelRaf,
      configurable: true
    })
  })

  it('no acumula listeners resize ni ResizeObserver al re-adjuntar o llamar dispose()', () => {
    const win = createFakeEventTarget()
    Object.defineProperty(globalThis, 'window', { value: win, configurable: true })
    const disconnects: Array<ReturnType<typeof vi.fn>> = []
    class FakeResizeObserver {
      observe = vi.fn()
      disconnect = vi.fn()
      constructor() {
        disconnects.push(this.disconnect)
      }
    }
    Object.defineProperty(globalThis, 'ResizeObserver', {
      value: FakeResizeObserver,
      configurable: true
    })
    Object.defineProperty(globalThis, 'requestAnimationFrame', {
      value: vi.fn(() => 1),
      configurable: true
    })
    Object.defineProperty(globalThis, 'cancelAnimationFrame', {
      value: vi.fn(),
      configurable: true
    })

    const engine = new InnertaEngine({ isolated: true }) as any
    engine.ready = true
    engine.module = { setBounds: vi.fn(), frame: vi.fn(), shutdown: vi.fn() }
    engine.persistentCanvas = { style: { display: '' }, remove: vi.fn() }
    engine.inputHandle = { dispose: vi.fn() }

    const hostA = { appendChild: vi.fn(), clientWidth: 800, clientHeight: 600 } as any
    const hostB = { appendChild: vi.fn(), clientWidth: 800, clientHeight: 600 } as any

    engine.attach(hostA)
    expect(win.listenerCount('resize')).toBe(1)
    engine.attach(hostB)
    expect(win.listenerCount('resize')).toBe(1)
    expect(disconnects[0]).toHaveBeenCalledTimes(1)

    engine.dispose()
    expect(win.listenerCount('resize')).toBe(0)
    expect(disconnects[1]).toHaveBeenCalledTimes(1)
  })

  it('aborta el streaming si se activa otra sesión en medio de createFileSession', async () => {
    const rafQueue: Array<() => void> = []
    Object.defineProperty(globalThis, 'requestAnimationFrame', {
      value: (cb: () => void) => {
        rafQueue.push(cb)
        return rafQueue.length
      },
      configurable: true
    })

    const engine = new InnertaEngine({ isolated: true }) as any
    const mod = {
      createSession: vi.fn(),
      activateSession: vi.fn(),
      destroySession: vi.fn(),
      beginContent: vi.fn(),
      appendContent: vi.fn(),
      endContent: vi.fn(),
      getSessionText: vi.fn(() => 'b')
    }
    engine.module = mod
    engine.bridge = { setPath: vi.fn(), syncCursor: vi.fn() }
    engine.fileSessions.add('/b.ts')
    engine.preparedSessions.add('/b.ts')
    vi.spyOn(engine, 'activatePreparedSession').mockImplementation(() => undefined)

    // Contenido > 256 KB para forzar al menos 2 chunks y un yield entre frames.
    const bigContent = 'a'.repeat(300 * 1024)
    const loadPromise = engine.createFileSession('/a.ts', bigContent)
    expect(mod.appendContent).toHaveBeenCalledTimes(1)

    // El usuario cambia a /b.ts antes del siguiente frame.
    engine.activateFileSession('/b.ts')
    while (rafQueue.length > 0) rafQueue.shift()?.()
    await loadPromise

    expect(mod.appendContent).toHaveBeenCalledTimes(1)
    expect(mod.endContent).not.toHaveBeenCalled()
    expect(engine.hasFileSession('/a.ts')).toBe(false)
    expect(engine.currentFileSessionId()).toBe('/b.ts')
  })

  it('activatePreparedSession re-aplica autoPairs/indentUnit del lenguaje', () => {
    const engine = new InnertaEngine({ isolated: true }) as any
    engine.module = {
      setHostTokens: vi.fn(),
      setUnderlines: vi.fn(),
      setDiffDecorations: vi.fn(),
      setBookmarks: vi.fn()
    }
    engine.bridge = { setPath: vi.fn(), syncCursor: vi.fn() }
    const spy = vi.spyOn(engine, 'applyAutoPairs').mockImplementation(() => undefined)
    Object.defineProperty(globalThis, 'requestAnimationFrame', {
      value: vi.fn(),
      configurable: true
    })

    engine.activatePreparedSession('/project/app.py')
    expect(spy).toHaveBeenCalledWith('/project/app.py')
  })
})

describe('saveFileByPath guardas', () => {
  it('rechaza archivos sólo lectura sin tocar disco ni crear sesiones huérfanas', async () => {
    const diffPath = 'diff://virtual/sample.ts'
    setProvidedContent(diffPath, { text: 'readonly', readOnly: true })
    try {
      const res = await saveFileByPath(diffPath)
      expect(res.ok).toBe(false)
      expect(hasFileSession(diffPath)).toBe(false)
    } finally {
      clearProvidedContent(diffPath)
    }
  })

  it('no crea una sesión huérfana si el archivo no está abierto', async () => {
    const missing = '/never-opened-file.ts'
    const res = await saveFileByPath(missing)
    expect(res.ok).toBe(false)
    expect(hasFileSession(missing)).toBe(false)
  })
})
