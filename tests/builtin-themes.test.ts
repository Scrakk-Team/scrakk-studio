import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { normalizeThemeDefinition } from '../src/renderer/src/services/extensions/types/themes/schema'

const ROOT = 'src/renderer/src/services/extensions/builtin/themes'

describe('builtin themes', () => {
  it('every theme.json parses with the schema', () => {
    const bad: string[] = []
    for (const entry of readdirSync(ROOT, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue
      const file = join(ROOT, entry.name, 'theme.json')
      let raw: unknown
      try {
        raw = JSON.parse(readFileSync(file, 'utf-8'))
      } catch {
        bad.push(`${entry.name}: JSON inválido`)
        continue
      }
      const def = normalizeThemeDefinition(raw)
      if (!def) {
        bad.push(`${entry.name}: schema`)
        continue
      }
      for (const key of ['bg', 'surface', 'border', 'accent', 'text']) {
        if (!def.colors[key]) bad.push(`${entry.name}: falta colors.${key}`)
      }
    }
    expect(bad).toEqual([])
  })
})
