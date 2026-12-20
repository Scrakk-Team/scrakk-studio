// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0
// Licencia completa en LICENSE (Apache License 2.0).

/**
 * LSP — routing de archivos a servers.
 *
 * Réplica de config.rs::resolve_servers / nearest_root:
 * un server atiende un archivo cuando su extensión matchea Y — si declara
 * root markers — se encuentra un marker caminando hacia arriba hasta el
 * workspace root. Multi-server: un .ts puede ser atendido por tsserver Y
 * eslint a la vez.
 */

import * as fs from 'fs/promises'
import * as path from 'path'
import type { LspServerConfig } from '@shared/lsp'

export interface ServerMatch {
  serverName: string
  languageId: string
}

/** ¿El directorio contiene el marker? Soporta globs simples (`*.tf`). */
async function hasMarker(dir: string, marker: string): Promise<boolean> {
  if (!marker.includes('*')) {
    try {
      await fs.access(path.join(dir, marker))
      return true
    } catch {
      return false
    }
  }
  const pattern = new RegExp(
    '^' +
      marker
        .split('*')
        .map((part) => part.replace(/[.+^$\{\}()|[\]\\]/g, '\\$&'))
        .join('.*') +
      '$'
  )
  try {
    const entries = await fs.readdir(dir)
    return entries.some((entry) => pattern.test(entry))
  } catch {
    return false
  }
}

/**
 * Camina desde el directorio del archivo hacia `stop` (inclusive) buscando
 * cualquiera de los markers. Devuelve el primer directorio que contenga uno.
 */
export async function nearestRoot(
  file: string,
  stop: string,
  markers: string[]
): Promise<string | null> {
  let dir = path.dirname(path.resolve(file))
  const stopAbs = path.resolve(stop)
  // `startsWith` hacía que `/proj-evil` contara como dentro de `/proj` y el
  // walk subiera buscando markers fuera del workspace.
  const rel = path.relative(stopAbs, dir)
  if (rel.startsWith('..') || path.isAbsolute(rel)) return null

  while (true) {
    for (const marker of markers) {
      if (await hasMarker(dir, marker)) return dir
    }
    if (dir === stopAbs) return null
    const parent = path.dirname(dir)
    if (parent === dir) return null
    dir = parent
  }
}

/** Marker raíz declarado para un server (builtin o config explícita). */
export type RootMarkersResolver = (serverName: string) => string[] | undefined

/**
 * Resuelve TODOS los servers que deben atender `path`.
 * Orden determinista: alfabético por nombre (como el BTreeMap del CLI).
 */
export async function resolveServers(
  servers: Record<string, LspServerConfig>,
  workspaceRoot: string,
  filePath: string,
  rootMarkersFor: RootMarkersResolver
): Promise<ServerMatch[]> {
  const ext = path.extname(filePath).toLowerCase()
  const base = path.basename(filePath).toLowerCase()
  /**
   * Las extensiones se normalizan con punto y minúsculas (`Dockerfile` →
   * `.dockerfile`, `CMakeLists.txt` → `.cmakelists.txt`). Para archivos SIN
   * extensión (`Dockerfile`) `extname` es `''` y antes se salía sin mirar
   * ningún server: Dockerfile y CMake nunca arrancaban. Se prueban también el
   * nombre completo y su forma con punto.
   */
  const keys = new Set<string>()
  if (ext) keys.add(ext)
  if (base) {
    keys.add(base)
    keys.add(`.${base}`)
  }
  if (keys.size === 0) return []

  const matched: ServerMatch[] = []
  for (const serverName of Object.keys(servers).sort()) {
    const config = servers[serverName]
    let languageId: string | undefined
    for (const key of keys) {
      languageId = config.extensions?.[key]
      if (languageId) break
    }
    if (!languageId) continue

    const markers = rootMarkersFor(serverName)
    if (markers && markers.length > 0) {
      const root = await nearestRoot(filePath, workspaceRoot, markers)
      if (!root) continue
    }
    matched.push({ serverName, languageId })
  }
  return matched
}
