// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0
// Licencia completa en LICENSE (Apache License 2.0).

/**
 * Página de bienvenida del browser, servida por el esquema `local:`.
 * Página de pestaña nueva convencional: logo centrado, buscador ancho y
 * accesos directos. Sin tarjetas "de componente": los colores y radios vienen
 * del tema activo que empuja el renderer por IPC.
 */

import { protocol, session } from 'electron'
import type { BrowserTheme } from '@shared/browser'
import { BROWSER_PARTITION } from './session'
import { getBrowserTheme } from './theme'

/** Sólo caracteres de un color CSS / longitud: nada de HTML ni `;`. */
function safeToken(value: string, fallback: string): string {
  const v = typeof value === 'string' ? value.trim() : ''
  return v && /^[#\w().,%\s/-]+$/.test(v) ? v : fallback
}

/** SVG real de Scrakk (el de Acerca de), pintado con el acento del tema. */
const LOGO = `<svg class="logo" viewBox="4.694831207986795 -2.6581372857357195 84 84" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Scrakk Studio">
  <defs>
    <mask id="scrakkInner" maskUnits="userSpaceOnUse" x="4.694831207986795" y="-2.6581372857357195" width="84" height="84">
      <rect x="4.694831207986795" y="-2.6581372857357195" width="84" height="84" fill="#ffffff"/>
      <path d="m58.77 29.93v-5.66c0-3.57-2.73-6.24-6.16-6.24h-25.1c-3.47 0-6.25 2.74-6.25 6.24v9.42h10.45l7.48 11.52 0.98 1.77h-18.91v7.07c0 3.5 2.78 6.25 6.25 6.25h25.1c3.46 0 6.16-2.89 6.16-6.15v-9.19h-10.33l-9.89-15.03h20.22z" fill="#000000" transform="matrix(1 0 0 1 7.194836932407128 0.3418617253274476)"/>
    </mask>
  </defs>
  <circle cx="46.694831207986795" cy="39.34186271426428" r="40" style="fill:var(--accent)" mask="url(#scrakkInner)"/>
</svg>`

const SHORTCUTS = [
  ['https://github.com', 'G', 'GitHub'],
  ['https://developer.mozilla.org', 'M', 'MDN'],
  ['https://www.npmjs.com', 'N', 'npm'],
  ['https://www.youtube.com', '▶', 'YouTube'],
  ['https://es.wikipedia.org', 'W', 'Wikipedia']
] as const

function html(theme: BrowserTheme): string {
  const vars = [
    `--bg:${safeToken(theme.bg, '#000')}`,
    `--surface:${safeToken(theme.surface, '#101010')}`,
    `--raised:${safeToken(theme.surfaceRaised, '#161616')}`,
    `--border:${safeToken(theme.border, '#262626')}`,
    `--border-strong:${safeToken(theme.borderStrong, '#3a3a3a')}`,
    `--text:${safeToken(theme.text, '#fff')}`,
    `--text-secondary:${safeToken(theme.textSecondary, '#b8b8b8')}`,
    `--text-muted:${safeToken(theme.textMuted, '#7a7a7a')}`,
    `--accent:${safeToken(theme.accent, '#fb7d57')}`,
    `--hover:${safeToken(theme.hover, 'rgba(255,255,255,.07)')}`,
    `--radius-md:${safeToken(theme.radiusMd, '12px')}`
  ].join(';')

  const shortcuts = SHORTCUTS.map(
    ([href, glyph, label]) => `<a href="${href}"><span class="glyph">${glyph}</span><span class="label">${label}</span></a>`
  ).join('\n      ')

  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Nueva pestaña</title>
<style>
  :root { ${vars}; color-scheme: dark; }
  * { box-sizing: border-box; }
  html, body { height: 100%; }
  body {
    margin: 0; padding: 40px 24px;
    display: flex; flex-direction: column;
    align-items: center; justify-content: center;
    gap: 40px;
    background: var(--bg); color: var(--text);
    font: 13px/1.5 Inter, system-ui, -apple-system, 'Segoe UI', sans-serif;
    font-variant-numeric: tabular-nums;
  }
  .logo { width: 84px; height: 84px; display: block; }
  .search {
    display: flex; align-items: center; gap: 12px;
    width: min(640px, 100%); height: 52px;
    padding: 0 20px;
    border: 1px solid var(--border); border-radius: 26px;
    background: var(--raised);
    transition: border-color 120ms ease-out;
  }
  .search:focus-within { border-color: var(--border-strong); }
  .glass { flex-shrink: 0; color: var(--text-muted); }
  input {
    flex: 1; min-width: 0; height: 100%;
    border: none; outline: none; background: transparent;
    color: var(--text); font: inherit; font-size: 15px;
  }
  input::placeholder { color: var(--text-muted); }
  .shortcuts {
    display: flex; flex-wrap: wrap; justify-content: center;
    gap: 20px; width: min(640px, 100%);
  }
  a {
    display: flex; flex-direction: column; align-items: center; gap: 8px;
    width: 84px; padding: 8px 4px;
    border-radius: var(--radius-md);
    color: var(--text-secondary); text-decoration: none;
    transition: background-color 120ms ease-out, color 120ms ease-out;
  }
  a:hover { background: var(--hover); color: var(--text); }
  .glyph {
    width: 52px; height: 52px;
    display: grid; place-items: center;
    border: 1px solid var(--border); border-radius: 50%;
    background: var(--surface); color: var(--text);
    font-size: 17px; font-weight: 600;
  }
  a:hover .glyph { border-color: var(--border-strong); }
  .label {
    max-width: 84px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    font-size: 12px;
  }
  .hint { margin: 0; font-size: 11px; color: var(--text-muted); }
</style>
</head>
<body>
  ${LOGO}
  <form class="search" action="https://duckduckgo.com/" method="get">
    <svg class="glass" width="18" height="18" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="7" cy="7" r="4.5" stroke="currentColor" stroke-width="1.4"/>
      <path d="M10.5 10.5 14 14" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
    </svg>
    <input name="q" autofocus autocomplete="off" placeholder="Buscar en la web…" aria-label="Buscar">
  </form>
  <nav class="shortcuts">
      ${shortcuts}
  </nav>
  <p class="hint">Intro para buscar · / para comandos</p>
</body>
</html>`
}

/** Debe llamarse ANTES de app.whenReady (esquemas privilegiados). */
export function registerLocalScheme(): void {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: 'local',
      privileges: { standard: true, secure: true, supportFetchAPI: true }
    }
  ])
}

/** Handler en la sesión del browser, ya con la app lista. */
export function registerLocalProtocol(): void {
  session.fromPartition(BROWSER_PARTITION).protocol.registerBufferProtocol(
    'local',
    (request, callback) => {
      let name = ''
      try {
        const url = new URL(request.url)
        name = url.host || url.pathname.replace(/^\/+/, '')
      } catch {
        name = ''
      }
      if (name !== 'welcome') {
        callback({ error: -3 }) // ERR_FILE_NOT_FOUND
        return
      }
      // OJO: Chromium trata `text/html; charset=…` de registerBufferProtocol
      // como texto plano (lo muestra dentro de un <pre>). El charset ya va en
      // el <meta> del HTML, así que el mimeType debe ser sólo `text/html`.
      callback({ mimeType: 'text/html', data: Buffer.from(html(getBrowserTheme())) })
    }
  )
}
