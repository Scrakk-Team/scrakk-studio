// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0
// Licencia completa en LICENSE (Apache License 2.0).

/**
 * HTML → Markdown para los tools web del proceso main.
 *
 * Usa `webforai` (Apache-2.0, TS puro, sin dependencias): extracción reader +
 * modos de agente con los links útiles, code blocks, tablas y metadatos.
 * El fetch y la protección SSRF siguen en `fetch.ts`; aquí sólo se convierte.
 */

import {
  detectClientShell,
  htmlToMarkdownWithMetadata,
  presetExtractors,
  stripScriptBodies,
  type PageMetadata
} from 'webforai'

export interface HtmlReadResult {
  title: string
  content: string
  metadata: PageMetadata
  /** SPA / anti-bot: no hay contenido útil sin un navegador que ejecute JS. */
  isShell?: boolean
}

/** Un documento grande con megabytes de inline script se poda antes de parsear. */
const STRIP_SCRIPTS_OVER = 500_000

function extractTitle(html: string): string {
  const match = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)
  if (!match) return ''
  return match[1]
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Convierte el HTML principal a markdown. Siempre en modo AGENT: el contenido
 * más los enlaces que un agente necesita para seguir navegando.
 */
export function htmlToMarkdown(html: string, url?: string): HtmlReadResult {
  const shell = detectClientShell(html)
  if (shell.isShell) {
    return { title: '', content: '', metadata: {}, isShell: true }
  }

  const source = html.length > STRIP_SCRIPTS_OVER ? stripScriptBodies(html) : html
  const { markdown, metadata } = htmlToMarkdownWithMetadata(source, {
    url,
    extractors: presetExtractors('agent')
  })

  return {
    title: metadata.title ?? extractTitle(source),
    content: markdown.trim(),
    metadata
  }
}
