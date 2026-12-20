// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0
// Licencia completa en LICENSE (Apache License 2.0).

/**
 * Lich como lenguaje builtin del PACK (`langs/lich`).
 *
 * No alcanza con que los archivos existan: se verifica que el manifiesto del
 * pack y el índice lo declaren, que el wasm coincida con su sha256 y que el
 * parser REAL produzca scopes de resaltado sobre código Lich.
 */

import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { detectLanguageFromPath } from '../src/renderer/src/features/editor/languages'
import { parseLanguagesContribution } from '../src/renderer/src/services/extensions/types/languages/schema'
import type { DynamicTokenizeRequest, DynamicTokenizeResult } from '../src/shared/extensions'

const LANGS = join(process.cwd(), 'langs')
const LICH = join(LANGS, 'lich')

const { createTreeSitterTokenizer } = await import('../src/main/extensions/treeSitter/tokenizer')

const CATEGORIES = [
  'highlights',
  'injections',
  'locals',
  'tags',
  'folds',
  'indents',
  'textobjects',
  'rainbows'
] as const

function queryRefs(): DynamicTokenizeRequest['queries'] {
  return CATEGORIES.map((category) => ({
    file: join(LICH, 'queries', `${category}.scm`),
    category
  }))
}

/**
 * Scope con el que se PINTA ese rango. Si dos capturas caen en el mismo rango
 * (p. ej. `@type` y `@type.builtin`), el renderer aplica la última: el
 * tokenizador las emite contiguas y gana la de más adelante.
 */
function scopeAt(result: DynamicTokenizeResult, line: number, start: number, end: number): string[] {
  const tokens = result.tokens.filter((t) => t.line === line && t.start === start && t.end === end)
  if (tokens.length === 0) {
    throw new Error(
      `sin token en L${line + 1}:${start}-${end} (hay: ${result.tokens
        .filter((t) => t.line === line)
        .map((t) => `${t.start}-${t.end}`)
        .join(', ')})`
    )
  }
  return result.scopeSets[tokens[tokens.length - 1].scopes]
}

describe('Lich en el pack de lenguajes', () => {
  it('está declarado en langs/manifest.json con wasm y queries', () => {
    const pack = JSON.parse(readFileSync(join(LANGS, 'manifest.json'), 'utf8')) as {
      hidden?: boolean
      contributes: { languages: Array<Record<string, unknown>> }
    }
    expect(pack.hidden).toBe(true)
    const lich = pack.contributes.languages.find((entry) => entry.id === 'lich')
    expect(lich).toBeTruthy()
    expect(lich!.extensions).toEqual(['.lich'])

    const grammar = (lich!.grammars as Array<Record<string, unknown>>)[0]
    expect(grammar.parser).toBe('lich/grammars/lich.wasm')
    expect(grammar.abi).toBe('tree-sitter-abi-15')
    for (const query of grammar.queries as string[]) {
      expect(existsSync(join(LANGS, query))).toBe(true)
    }
  })

  it('el manifiesto pasa el parser de contribuciones que usa el loader', () => {
    const pack = JSON.parse(readFileSync(join(LANGS, 'manifest.json'), 'utf8')) as {
      contributes: { languages: unknown }
    }
    const parsed = parseLanguagesContribution(pack.contributes.languages)
    const lich = parsed?.find((language) => language.id === 'lich')
    expect(lich).toBeTruthy()
    expect(lich!.extensions).toContain('.lich')
    expect(lich!.filenames).toEqual(['lich.toml'])
    const grammar = lich!.grammars![0]
    expect(grammar.kind).toBe('treeSitter')
    if (grammar.kind !== 'treeSitter') return
    expect(grammar.parser).toBe('lich/grammars/lich.wasm')
    expect(grammar.abi).toBe('tree-sitter-abi-15')
    expect(grammar.queries.length).toBe(8)
  })

  it('coincide con langs/index.json y con el sha256 del wasm', () => {
    const index = JSON.parse(readFileSync(join(LANGS, 'index.json'), 'utf8')) as {
      languages: Array<Record<string, unknown>>
    }
    const entry = index.languages.find((language) => language.id === 'lich')
    expect(entry).toBeTruthy()
    expect(entry!.extensions).toEqual(['.lich'])
    expect(entry!.parser).toBe('grammars/lich.wasm')

    const wasm = readFileSync(join(LICH, 'grammars', 'lich.wasm'))
    const sha = createHash('sha256').update(wasm).digest('hex')
    expect(entry!.sha256).toBe(sha)
  })

  it('detecta .lich y lich.toml', () => {
    expect(detectLanguageFromPath('/tmp/app/main.lich')).toBe('lich')
    expect(detectLanguageFromPath('/tmp/app/lich.toml')).toBe('lich')
  })

  it('el parser REAL resuelve scopes de Lich', async () => {
    const tokenizer = createTreeSitterTokenizer()
    const text = 'fn doble(x: int) -> int => x * 2\n'
    const result = await tokenizer.tokenize({
      languageId: 'lich',
      parserPath: join(LICH, 'grammars', 'lich.wasm'),
      queries: queryRefs(),
      text
    })

    expect(result.ok).toBe(true)
    expect(result.failed).toEqual([])
    expect(result.applied.some((file) => file.endsWith('highlights.scm'))).toBe(true)

    expect(scopeAt(result, 0, 0, 2)).toContain('keyword.function')
    expect(scopeAt(result, 0, 3, 8)).toContain('function')
    expect(scopeAt(result, 0, 12, 15)).toContain('type.builtin')
    expect(scopeAt(result, 0, 9, 10)).toContain('variable.parameter')
  })
})
