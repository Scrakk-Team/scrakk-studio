// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0
// Licencia completa en LICENSE (Apache License 2.0).

/**
 * Página de bienvenida del browser, servida por el esquema `local:`.
 * Vive en el proceso main (no hay archivos ni fetch al filesystem), y su URL
 * real `local:welcome` se oculta en la barra de direcciones del panel.
 */

import { protocol, session } from 'electron'
import { BROWSER_PARTITION } from './session'

const WELCOME_HTML = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Nueva pestaña</title>
<style>
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  body {
    margin: 0; min-height: 100vh;
    display: flex; flex-direction: column;
    align-items: center; justify-content: center;
    gap: 32px; padding: 32px;
    background: #0b0b0b; color: #f2f2f2;
    font: 14px/1.5 Inter, system-ui, -apple-system, sans-serif;
  }
  .brand { display: flex; align-items: center; gap: 12px; }
  .mark {
    width: 42px; height: 42px; border-radius: 12px;
    background: #fb7d57; color: #161616;
    display: grid; place-items: center;
    font-size: 22px; font-weight: 700;
  }
  h1 { margin: 0; font-size: 20px; font-weight: 600; letter-spacing: -0.2px; }
  p { margin: 0; color: #8a8a8a; font-size: 12px; }
  form { width: min(560px, 100%); display: flex; }
  input {
    flex: 1; height: 46px; padding: 0 18px;
    border: 1px solid #262626; border-radius: 12px 0 0 12px;
    background: #161616; color: #f2f2f2;
    font: inherit; font-size: 14px; outline: none;
  }
  input:focus { border-color: #fb7d57; }
  button {
    width: 92px; border: none; border-radius: 0 12px 12px 0;
    background: #fb7d57; color: #161616;
    font: inherit; font-size: 13px; font-weight: 600; cursor: pointer;
  }
  .grid {
    width: min(560px, 100%);
    display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px;
  }
  a {
    display: flex; flex-direction: column; gap: 4px;
    padding: 14px; border: 1px solid #262626; border-radius: 12px;
    background: #111; color: #f2f2f2; text-decoration: none;
    transition: background-color 120ms, border-color 120ms;
  }
  a:hover { background: #1a1a1a; border-color: #3a3a3a; }
  a strong { font-size: 13px; font-weight: 600; }
  a span { font-size: 11px; color: #8a8a8a; }
</style>
</head>
<body>
  <div class="brand">
    <div class="mark">S</div>
    <div>
      <h1>Scrakk Browser</h1>
      <p>Una pestaña nueva. Escribe para buscar o elige un acceso directo.</p>
    </div>
  </div>
  <form action="https://duckduckgo.com/" method="get">
    <input name="q" autofocus autocomplete="off" placeholder="Buscar en la web…" aria-label="Buscar">
    <button type="submit">Buscar</button>
  </form>
  <div class="grid">
    <a href="https://github.com"><strong>GitHub</strong><span>github.com</span></a>
    <a href="https://developer.mozilla.org"><strong>MDN</strong><span>developer.mozilla.org</span></a>
    <a href="https://www.npmjs.com"><strong>npm</strong><span>npmjs.com</span></a>
  </div>
</body>
</html>`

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
      // como texto plano (lo muestra dentro de un <pre>). El charset ya va
      // en el <meta> del HTML, así que el mimeType debe ser sólo `text/html`.
      callback({ mimeType: 'text/html', data: Buffer.from(WELCOME_HTML) })
    }
  )
}
