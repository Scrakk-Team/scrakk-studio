// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0
// Licencia completa en LICENSE (Apache License 2.0).

/**
 * Página de bienvenida del browser, servida por el esquema `local:`.
 * Vive en el proceso main (sin archivos ni fetch) y usa el mismo lenguaje
 * visual que Ajustes / Git / búsqueda de archivos: cabeceras de zona con línea,
 * superficies elevadas, filas planas y cápsulas, sin sombras ni gradientes.
 * Los colores y radios los inyecta el renderer vía IPC (tema activo).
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
    `--accent-hover:${safeToken(theme.accent, '#fb7d57')}`,
    `--on-accent:${safeToken(theme.onAccent, '#fff')}`,
    `--hover:${safeToken(theme.hover, 'rgba(255,255,255,.07)')}`,
    `--radius-sm:${safeToken(theme.radiusSm, '8px')}`,
    `--radius-md:${safeToken(theme.radiusMd, '12px')}`
  ].join(';')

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
    margin: 0; padding: 32px;
    display: flex; align-items: center; justify-content: center;
    background: var(--bg); color: var(--text);
    font: 13px/1.5 Inter, system-ui, -apple-system, 'Segoe UI', sans-serif;
    font-variant-numeric: tabular-nums;
  }
  .shell {
    width: min(680px, 100%);
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    background: var(--surface);
    overflow: hidden;
  }
  .head { display: flex; align-items: center; gap: 12px; padding: 16px 16px 12px; }
  .mark {
    width: 40px; height: 40px; flex-shrink: 0;
    display: grid; place-items: center;
    border-radius: var(--radius-md);
    background: var(--accent); color: var(--on-accent);
    font-size: 20px; font-weight: 600;
  }
  h1 { margin: 0; font-size: 13px; font-weight: 600; }
  .sub { margin: 2px 0 0; font-size: 12px; color: var(--text-secondary); }
  .zone {
    display: flex; align-items: center; gap: 8px;
    margin: 12px 0 4px; padding: 0 16px;
    font-size: 11px; font-weight: 500; color: var(--text-muted);
  }
  .zone::after { content: ''; flex: 1; height: 1px; background: var(--border); }
  .box {
    display: flex; align-items: center; gap: 8px;
    margin: 0 16px; padding: 4px 4px 4px 12px;
    border: 1px solid transparent; border-radius: 10px;
    background: var(--raised);
    transition: border-color 120ms ease-out;
  }
  .box:focus-within { border-color: var(--border-strong); }
  .glass { flex-shrink: 0; color: var(--text-muted); }
  input {
    flex: 1; min-width: 0; height: 32px;
    padding: 4px 0; border: none; outline: none; background: transparent;
    color: var(--text); font: inherit; font-size: 13px;
  }
  input::placeholder { color: var(--text-muted); }
  button {
    height: 34px; padding: 0 14px; flex-shrink: 0;
    border: none; border-radius: var(--radius-sm);
    background: var(--accent); color: var(--on-accent);
    font: inherit; font-size: 12px; font-weight: 600; cursor: pointer;
    transition: background-color 120ms ease-out;
  }
  button:hover { background: var(--accent-hover); }
  .list {
    display: flex; flex-direction: column; gap: 1px;
    margin: 8px 16px 16px; padding: 4px;
    border-radius: var(--radius-md); background: var(--raised);
  }
  a {
    display: flex; align-items: center; gap: 12px;
    padding: 8px 10px; border-radius: var(--radius-sm);
    color: inherit; text-decoration: none;
    transition: background-color 120ms ease-out;
  }
  a:hover { background: var(--hover); }
  .glyph {
    width: 28px; height: 28px; flex-shrink: 0;
    display: grid; place-items: center;
    border-radius: var(--radius-sm);
    background: var(--hover); color: var(--accent);
    font-size: 12px; font-weight: 600;
  }
  .name { flex: 1; min-width: 0; font-size: 13px; }
  .path {
    max-width: 45%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 11px; color: var(--text-muted);
  }
  .badge {
    padding: 1px 6px; border-radius: 9999px;
    background: var(--hover); color: var(--text-muted);
    font-size: 10px; font-weight: 500; letter-spacing: .02em;
  }
  .foot {
    display: flex; align-items: center; justify-content: space-between;
    padding: 8px 16px; border-top: 1px solid var(--border);
    font-size: 10px; color: var(--text-muted);
  }
  .foot strong { color: var(--text-secondary); font-weight: 500; }
</style>
</head>
<body>
  <main class="shell">
    <div class="head">
      <div class="mark">S</div>
      <div>
        <h1>Scrakk Browser</h1>
        <p class="sub">Nueva pestaña · busca en la web o elige un acceso directo</p>
      </div>
    </div>

    <div class="zone">Buscar</div>
    <form class="box" action="https://duckduckgo.com/" method="get">
      <svg class="glass" width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <circle cx="7" cy="7" r="4.5" stroke="currentColor" stroke-width="1.4"/>
        <path d="M10.5 10.5 14 14" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
      </svg>
      <input name="q" autofocus autocomplete="off" placeholder="Buscar en la web…" aria-label="Buscar">
      <button type="submit">Buscar</button>
    </form>

    <div class="zone">Accesos directos <span class="badge">3</span></div>
    <div class="list">
      <a href="https://github.com">
        <span class="glyph">G</span><span class="name">GitHub</span>
        <span class="path">github.com</span><span class="badge">Código</span>
      </a>
      <a href="https://developer.mozilla.org">
        <span class="glyph">M</span><span class="name">MDN Web Docs</span>
        <span class="path">developer.mozilla.org</span><span class="badge">Docs</span>
      </a>
      <a href="https://www.npmjs.com">
        <span class="glyph">N</span><span class="name">npm</span>
        <span class="path">npmjs.com</span><span class="badge">Paquetes</span>
      </a>
    </div>

    <div class="foot">
      <span><strong>3</strong> accesos directos</span>
      <span>Intro para buscar · / para comandos</span>
    </div>
  </main>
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
