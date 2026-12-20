// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0
// Licencia completa en LICENSE (Apache License 2.0).

/**
 * LSP — servidores builtin.
 *
 * Réplica del patrón de builtin_servers/ del CLI: definiciones declarativas
 * { command, extensions, rootMarkers, gatedBy }. Un server builtin se
 * registra si su binario existe (PATH → node_modules/.bin del proyecto) o
 * siempre que la config lo pida explícitamente. Los "gated" (linters) solo
 * se registran si el proyecto declara la dependencia.
 *
 * El catálogo cubre los lenguajes core; el usuario puede definir/agregar
 * cualquiera vía .scrakk/lsp.json (que siempre gana).
 */

import * as fs from 'fs/promises'
import * as path from 'path'
import { spawn } from 'node:child_process'
import type { LspServerConfig } from '@shared/lsp'
import { isExecutableFile, resolveExecutable, resolveProjectExecutable } from '../binaries'
import { parseLspServerConfig } from './config'
import { canInstallRequirement, resolveManagedCommand, type InstallRecipe } from './install'
import type { LspRequirementStatus } from '@shared/lsp'

import { t } from '@shared/i18n'
export interface BuiltinServerDef {
  id: string
  command: string
  args?: string[]
  /** Extensión (con punto) → language id. */
  extensions: Record<string, string>
  /** Markers de raíz de proyecto; sin ellos el server atiende todo. */
  rootMarkers?: string[]
  /** Solo registrar si package.json declara esta dependencia. */
  gatedBy?: string
  /** Opciones del `initialize` (algunos servers las necesitan para arrancar). */
  initializationOptions?: unknown
  /** Settings iniciales (se mandan en didChangeConfiguration y configuration). */
  settings?: unknown
  /** Receta de auto-instalación si el binario no existe. */
  install?: InstallRecipe
  /**
   * Prerrequisitos del LENGUAJE que el server necesita para instalarse/correr
   * (ej. gopls → toolchain de Go). Si faltan, la UI los muestra debajo con su
   * botón Instalar.
   */
  requires?: LspRequirementDef[]
}

/** Prerrequisito de un server (ej. el toolchain de Go). */
export interface LspRequirementDef {
  id: string
  /** Nombre a mostrar. */
  label: string
  /** Ejecutable a detectar en el PATH (aumentado). */
  command: string
}

/**
 * Patrones de asset por OS/arch. Los releases de GitHub NO publican un solo
 * archivo: hardcodear `linux-x64` hacía fallar la instalación (y el server
 * quedaba "no instalado") en macOS, Windows o ARM.
 */
const IS_MAC = process.platform === 'darwin'
const IS_WIN = process.platform === 'win32'
const IS_ARM = process.arch === 'arm64'

function rustAnalyzerAsset(): string {
  if (IS_WIN) return 'rust-analyzer-x86_64-pc-windows-msvc\\.zip'
  if (IS_MAC) {
    return IS_ARM
      ? 'rust-analyzer-aarch64-apple-darwin\\.gz'
      : 'rust-analyzer-x86_64-apple-darwin\\.gz'
  }
  return IS_ARM
    ? 'rust-analyzer-aarch64-unknown-linux-gnu\\.gz'
    : 'rust-analyzer-x86_64-unknown-linux-gnu\\.gz'
}

function clangdAsset(): string {
  if (IS_WIN) return 'clangd-windows-\\d+\\.\\d+\\.\\d+\\.zip'
  if (IS_MAC) return 'clangd-mac-\\d+\\.\\d+\\.\\d+\\.zip'
  return 'clangd-linux-\\d+\\.\\d+\\.\\d+\\.zip'
}

function luaLsAsset(): string {
  const os = IS_WIN ? 'win32' : IS_MAC ? 'darwin' : 'linux'
  const arch = IS_ARM ? 'arm64' : 'x64'
  const ext = IS_WIN ? 'zip' : 'tar\\.gz'
  return `lua-language-server-.*-${os}-${arch}\\.${ext}`
}

function zlsAsset(): string {
  const os = IS_WIN ? 'windows' : IS_MAC ? 'macos' : 'linux'
  const arch = IS_ARM ? 'aarch64' : 'x86_64'
  const ext = IS_WIN ? 'zip' : 'tar\\.xz'
  return `zls-${arch}-${os}\\.${ext}`
}

function marksmanAsset(): string {
  if (IS_WIN) return 'marksman\\.exe$'
  if (IS_MAC) return 'marksman-macos'
  return IS_ARM ? 'marksman-linux-arm64' : 'marksman-linux-x64'
}

export const BUILTIN_SERVERS: BuiltinServerDef[] = [
  {
    id: 'typescript',
    command: 'typescript-language-server',
    args: ['--stdio'],
    extensions: {
      '.ts': 'typescript',
      '.tsx': 'typescriptreact',
      '.js': 'javascript',
      '.jsx': 'javascriptreact',
      '.mjs': 'javascript',
      '.cjs': 'javascript'
    },
    rootMarkers: ['package.json', 'tsconfig.json', 'jsconfig.json'],
    // typescript@5: la 6/7 cambió el layout del API JS y rompía tanto a
    // typescript-language-server (tsserver) como a svelte-language-server.
    install: { kind: 'npm', package: 'typescript-language-server typescript@5' },
  },
  {
    id: 'eslint',
    command: 'vscode-eslint-language-server',
    args: ['--stdio'],
    extensions: {
      '.ts': 'typescript',
      '.tsx': 'typescriptreact',
      '.js': 'javascript',
      '.jsx': 'javascriptreact',
      '.vue': 'vue',
      '.svelte': 'svelte'
    },
    rootMarkers: ['package.json', '.eslintrc', '.eslintrc.js', '.eslintrc.json', 'eslint.config.js'],
    gatedBy: 'eslint',
    // El server viene en el mismo paquete npm que css/html/json; sin receta,
    // el botón Instalar no existía y quedaba como "no instalado" para siempre.
    install: { kind: 'npm', package: 'vscode-langservers-extracted' }
  },
  {
    id: 'biome',
    command: 'biome',
    args: ['lsp-proxy'],
    extensions: {
      '.ts': 'typescript',
      '.tsx': 'typescriptreact',
      '.js': 'javascript',
      '.jsx': 'javascriptreact',
      '.json': 'json'
    },
    rootMarkers: ['biome.json', 'biome.jsonc', 'package.json'],
    gatedBy: '@biomejs/biome',
    install: { kind: 'npm', package: '@biomejs/biome' }
  },
  {
    id: 'python',
    command: 'pyright-langserver',
    args: ['--stdio'],
    extensions: { '.py': 'python', '.pyi': 'python' },
    rootMarkers: ['pyproject.toml', 'setup.py', 'setup.cfg', 'requirements.txt', '.git'],
    install: { kind: 'npm', package: 'pyright' },
  },
  {
    id: 'rust',
    command: 'rust-analyzer',
    extensions: { '.rs': 'rust' },
    rootMarkers: [t('main.cargo.toml')],
    // rust-analyzer sin cargo/rustc arranca pero no indexa: el requisito se
    // muestra en Ajustes (no instalable desde la app).
    requires: [{ id: 'rust', label: 'Rust (cargo)', command: 'cargo' }],
    install: {
      kind: 'github',
      repo: 'rust-lang/rust-analyzer',
      assetPattern: rustAnalyzerAsset(),
      binaryPath: 'rust-analyzer'
    }
  },
  {
    id: 'go',
    command: 'gopls',
    extensions: { '.go': 'go' },
    rootMarkers: ['go.mod', 'go.work'],
    install: { kind: 'go', package: 'golang.org/x/tools/gopls@latest' },
    // gopls se compila con el toolchain de Go: si falta, la app lo descarga.
    requires: [{ id: 'go', label: 'Go (toolchain)', command: 'go' }]
  },
  {
    id: 'cpp',
    command: 'clangd',
    args: ['--background-index'],
    extensions: { '.c': 'c', '.h': 'c', '.cpp': 'cpp', '.cc': 'cpp', '.hpp': 'hpp' },
    rootMarkers: ['compile_commands.json', 'CMakeLists.txt', t('main.makefile'), '.git'],
    install: { kind: 'github', repo: 'clangd/clangd', assetPattern: clangdAsset(), binaryPath: 'clangd' }
  },
  {
    id: 'java',
    command: 'jdtls',
    // jdtls es un launcher Python: necesita un `-data` escribible por workspace.
    args: ['-data', '${scrakkHome}/lsp/jdtls-data'],
    extensions: { '.java': 'java' },
    rootMarkers: ['pom.xml', 'build.gradle', 'build.gradle.kts', '.git'],
    requires: [
      { id: 'java', label: 'Java 21+ (JDK)', command: 'java' },
      { id: 'python3', label: 'Python 3', command: 'python3' }
    ],
    install: { kind: 'eclipse', product: 'jdtls', binaryPath: 'bin/jdtls' }
  },
  {
    id: 'kotlin',
    command: 'kotlin-language-server',
    extensions: { '.kt': 'kotlin', '.kts': 'kotlin' },
    rootMarkers: ['build.gradle', 'build.gradle.kts', 'settings.gradle', 'settings.gradle.kts'],
    // El server corre sobre la JVM: sin JDK no arranca.
    requires: [{ id: 'java', label: 'Java 21+ (JDK)', command: 'java' }],
    // El zip trae `server/bin/...` + `server/lib/*.jar`: copiar solo el
    // binario perdía las libs y el server moría al arrancar.
    install: {
      kind: 'githubTree',
      repo: 'fwcd/kotlin-language-server',
      assetPattern: '^server\\.zip$',
      binaryPath: 'server/bin/kotlin-language-server'
    }
  },
  {
    id: 'ruby',
    command: 'ruby-lsp',
    extensions: { '.rb': 'ruby' },
    rootMarkers: [t('main.gemfile'), '.git'],
    install: { kind: 'gem', package: 'ruby-lsp' }
  },
  {
    id: 'bash',
    command: 'bash-language-server',
    args: ['start'],
    extensions: { '.sh': 'shellscript', '.bash': 'shellscript', '.zsh': 'shellscript' },
    install: { kind: 'npm', package: 'bash-language-server' },
  },
  {
    id: 'lua',
    command: 'lua-language-server',
    extensions: { '.lua': 'lua' },
    rootMarkers: ['.luarc.json', '.git'],
    install: {
      kind: 'githubTree',
      repo: 'LuaLS/lua-language-server',
      assetPattern: luaLsAsset(),
      binaryPath: 'bin/lua-language-server'
    }
  },
  {
    id: 'css',
    command: 'vscode-css-language-server',
    args: ['--stdio'],
    extensions: { '.css': 'css', '.scss': 'scss', '.less': 'less' },
    install: { kind: 'npm', package: 'vscode-langservers-extracted' },
  },
  {
    id: 'html',
    command: 'vscode-html-language-server',
    args: ['--stdio'],
    extensions: { '.html': 'html' },
    install: { kind: 'npm', package: 'vscode-langservers-extracted' },
  },
  {
    id: 'json',
    command: 'vscode-json-language-server',
    args: ['--stdio'],
    extensions: { '.json': 'json', '.jsonc': 'jsonc' },
    install: { kind: 'npm', package: 'vscode-langservers-extracted' },
  },
  {
    id: 'yaml',
    command: 'yaml-language-server',
    args: ['--stdio'],
    extensions: { '.yaml': 'yaml', '.yml': 'yaml' },
    install: { kind: 'npm', package: 'yaml-language-server' },
  },
  {
    id: 'markdown',
    command: 'marksman',
    extensions: { '.md': 'markdown' },
    install: { kind: 'github', repo: 'artempyanykh/marksman', assetPattern: marksmanAsset(), binaryPath: 'marksman' },
  },
  {
    id: 'zig',
    command: 'zls',
    extensions: { '.zig': 'zig' },
    rootMarkers: ['build.zig', '.git'],
    install: { kind: 'github', repo: 'zigtools/zls', assetPattern: zlsAsset(), binaryPath: 'zls' }
  },
  {
    id: 'elixir',
    command: 'elixir-ls',
    extensions: { '.ex': 'elixir', '.exs': 'elixir' },
    rootMarkers: ['mix.exs'],
    requires: [{ id: 'elixir', label: 'Elixir + Erlang', command: 'elixir' }],
    // El release es un árbol: `language_server.sh` + `elixir_ls/`. Antes no
    // había receta y el server quedaba como "no instalado" para siempre.
    install: {
      kind: 'githubTree',
      repo: 'elixir-lsp/elixir-ls',
      assetPattern: '^elixir-ls-.*\\.zip$',
      binaryPath: 'language_server.sh'
    }
  },
  {
    id: 'dart',
    command: 'dart',
    // `--protocol=lsp4raw` NO existe: el server salía al instante con
    // "Could not find an option named protocol". El flag correcto es `lsp`.
    args: ['language-server', '--protocol=lsp'],
    extensions: { '.dart': 'dart' },
    rootMarkers: ['pubspec.yaml'],
    initializationOptions: {
      onlyAnalyzeProjectsWithOpenFiles: true,
      suggestFromUnimportedLibraries: true,
      closingLabels: true,
      outline: true,
      flutterOutline: true
    },
    settings: { dart: { completeFunctionCalls: true, showTodos: true } },
    // El language server ES `dart language-server`: el SDK es el prerrequisito.
    requires: [{ id: 'dart', label: 'Dart SDK', command: 'dart' }]
  },
  {
    id: 'prisma',
    command: 'prisma-language-server',
    args: ['--stdio'],
    extensions: { '.prisma': 'prisma' },
    rootMarkers: ['package.json', 'schema.prisma'],
    install: { kind: 'npm', package: '@prisma/language-server' }
  },
  {
    id: 'terraform',
    command: 'terraform-ls',
    args: ['serve'],
    extensions: { '.tf': 'terraform' },
    rootMarkers: ['.terraform', '*.tf'],
    install: { kind: 'hashicorp', product: 'terraform-ls' }
  },
  {
    id: 'dockerfile',
    command: 'docker-langserver',
    args: ['--stdio'],
    extensions: { Dockerfile: 'dockerfile', '.dockerfile': 'dockerfile' },
    install: { kind: 'npm', package: 'dockerfile-language-server-nodejs' }
  },
  {
    id: 'cmake',
    command: 'cmake-language-server',
    extensions: { '.cmake': 'cmake', 'CMakeLists.txt': 'cmake' },
    requires: [{ id: 'python3', label: 'Python 3', command: 'python3' }],
    // pip global choca con PEP 668: se instala en un venv gestionado.
    // pygls 2+/3 eliminó `pygls.server.LanguageServer`, que este paquete aún
    // importa; se fija 1.x (>=1.1.1) hasta que se actualice.
    install: { kind: 'python', package: 'cmake-language-server pygls<2' }
  },
  {
    id: 'vue',
    command: 'vue-language-server',
    args: ['--stdio'],
    extensions: { '.vue': 'vue' },
    rootMarkers: ['package.json'],
    install: { kind: 'npm', package: '@vue/language-server' }
  },
  {
    id: 'svelte',
    command: 'svelteserver',
    args: ['--stdio'],
    extensions: { '.svelte': 'svelte' },
    rootMarkers: ['package.json'],
    // Su peer pide TS ^5.9 || ^6; con TS 7 del registro el módulo arranca
    // con `typescript_1.default` undefined. Se fija 5 (comparte dir npm).
    install: { kind: 'npm', package: 'svelte-language-server typescript@5' }
  }
]

/**
 * Markers de raíz del server. Se devuelven TODOS (también los globs como
 * `*.tf`): `nearestRoot` ya sabe matchearlos. Antes se filtraban y Terraform
 * quedaba sin raíz — y sin server — hasta correr `terraform init`.
 */
export function rootMarkersFor(serverName: string): string[] | undefined {
  const def = BUILTIN_SERVERS.find((server) => server.id === serverName)
  if (!def?.rootMarkers) return undefined
  return def.rootMarkers.length > 0 ? def.rootMarkers : undefined
}

/**
 * ¿El server tiene RECETA de instalación propia? (Los requisitos tienen su
 * propio botón; por eso no cuentan aquí.)
 */
export function serverCanInstall(serverName: string): boolean {
  const def = BUILTIN_SERVERS.find((server) => server.id === serverName)
  return Boolean(def?.install)
}

/**
 * Estado de los REQUISITOS de un server builtin ([] si no tiene). Síncrono
 * (usa `resolveExecutable`, igual que el binario del server) para poder
 * incluirlo en `status()`.
 */
export function requirementStatuses(serverName: string): LspRequirementStatus[] {
  const def = BUILTIN_SERVERS.find((server) => server.id === serverName)
  if (!def?.requires?.length) return []
  return def.requires.map((req) => ({
    id: req.id,
    label: req.label,
    command: req.command,
    available: resolveExecutable(req.command) !== null,
    installable: canInstallRequirement(req.id)
  }))
}

/**
 * ¿Existe el binario en PATH?
 *
 * Se resuelve con `resolveExecutable` y no spawneando `which`/`where`: esos dos
 * comandos faltan en instalaciones mínimas (y dependen ellos mismos del PATH,
 * que es justo lo que aquí hay que mirar). Además `resolveExecutable` usa el
 * PATH AUMENTADO (`binaries.ts`), así que un server instalado con nvm o en
 * `~/.local/bin` cuenta como disponible aunque la app se haya abierto desde el
 * menú del escritorio.
 */
export function commandResolves(command: string): Promise<boolean> {
  // Un server que escucha en TCP no tiene binario que resolver.
  if (command.includes(':') && /^\d{1,3}(\.\d{1,3}){3}:\d+/.test(command)) return Promise.resolve(true)
  if (path.isAbsolute(command)) {
    // `access` solo mira que exista: un archivo sin bit +x "resolvía" y el
    // spawn moría con EACCES. Tiene que ser ejecutable de verdad.
    return Promise.resolve(isExecutableFile(command))
  }
  return Promise.resolve(resolveExecutable(command) !== null)
}

/**
 * ¿El binario arranca de verdad?
 *
 * `~/.cargo/bin/rust-analyzer` es un SHIM de rustup: existe y es ejecutable,
 * así que se veía "instalado", pero si el componente no está agregado al
 * toolchain muere con "Unknown binary 'rust-analyzer'". Se prueba `--version`
 * (cacheado) y, si falla, se descarta para que la receta baje el binario
 * standalone. El resto de servers no se sondea (no todos soportan --version).
 */
const probeCache = new Map<string, { ok: boolean; at: number }>()
const PROBE_TTL_MS = 60_000

async function probeVersion(command: string): Promise<boolean> {
  const cached = probeCache.get(command)
  if (cached && Date.now() - cached.at < PROBE_TTL_MS) return cached.ok
  const ok = await new Promise<boolean>((resolve) => {
    let settled = false
    const finish = (value: boolean): void => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      try {
        child.kill()
      } catch {
        /* ya murió */
      }
      resolve(value)
    }
    const child = spawn(command, ['--version'], { stdio: 'ignore' })
    const timer = setTimeout(() => finish(false), 4_000)
    child.on('error', () => finish(false))
    child.on('exit', (code) => finish(code === 0))
  })
  probeCache.set(command, { ok, at: Date.now() })
  return ok
}

/** Los shims de rustup son los únicos que necesitan sondeo. */
function needsProbe(command: string): boolean {
  return path.basename(command).replace(/\.exe$/i, '') === 'rust-analyzer'
}

async function executableUsable(command: string, candidate: string): Promise<boolean> {
  if (!needsProbe(command)) return true
  return probeVersion(candidate)
}

/**
 * Resolución ÚNICA de un binario de server, en el orden que usa el manager:
 *   1. ruta absoluta (el usuario la fijó en su config)
 *   2. PATH aumentado
 *   3. `node_modules/.bin` del proyecto y sus padres (devDependency)
 *   4. directorios gestionados por la app (bin / npm / gem / dotnet)
 *
 * Sin el paso 3, Ajustes decía "disponible" (lo miraba) y el arranque fallaba
 * con "binario no encontrado": la causa de "dice que no está cuando sí está".
 */
export async function resolveServerExecutable(
  command: string,
  root?: string
): Promise<string | null> {
  if (!command) return null
  if (command.includes(':') && /^\d{1,3}(\.\d{1,3}){3}:\d+/.test(command)) return command
  if (path.isAbsolute(command)) {
    if (!isExecutableFile(command)) return null
    return (await executableUsable(command, command)) ? command : null
  }

  const candidates: string[] = []
  const fromPath = resolveExecutable(command)
  if (fromPath) candidates.push(fromPath)
  if (root) {
    const fromProject = resolveProjectExecutable(command, root)
    if (fromProject) candidates.push(fromProject)
  }
  const managed = await resolveManagedCommand(command)
  if (managed) candidates.push(managed)

  for (const candidate of candidates) {
    if (await executableUsable(command, candidate)) return candidate
  }
  return null
}

/**
 * Registra TODOS los builtins del catálogo (para que el modal de gestión
 * muestre la lista completa). Los gated (linters) solo si package.json
 * declara la dependencia.
 *
 * La DISPONIBILIDAD del binario NO filtra aquí: se reporta por-server vía
 * `builtinAvailability` y decide el botón Instalar / auto-instalación al
 * abrir un archivo matcheo.
 */
export async function discoverBuiltinServers(projectRoot: string): Promise<Record<string, LspServerConfig>> {
  const discovered: Record<string, LspServerConfig> = {}

  let packageJsonDeps: Set<string> | null = null
  try {
    const raw = await fs.readFile(path.join(projectRoot, 'package.json'), 'utf-8')
    const parsed = JSON.parse(raw) as Record<string, Record<string, unknown>>
    packageJsonDeps = new Set(
      Object.keys({ ...parsed.dependencies, ...parsed.devDependencies })
    )
  } catch {
    packageJsonDeps = null
  }

  for (const def of BUILTIN_SERVERS) {
    if (def.gatedBy && (!packageJsonDeps || !packageJsonDeps.has(def.gatedBy))) continue

    const config = parseLspServerConfig(
      {
        command: def.command,
        args: def.args,
        extensions: def.extensions,
        initializationOptions: def.initializationOptions,
        settings: def.settings
      },
      def.id
    )
    if (config) discovered[def.id] = config
  }

  return discovered
}

/**
 * Disponibilidad real por id (PATH o node_modules/.bin del proyecto),
 * cacheada por carga de root. Alimenta status().available y el botón.
 */
export async function builtinAvailability(
  projectRoot: string,
  ids: string[]
): Promise<Record<string, boolean>> {
  const out: Record<string, boolean> = {}
  for (const id of ids) {
    const def = BUILTIN_SERVERS.find((candidate) => candidate.id === id)
    if (!def) continue
    out[id] = (await resolveServerExecutable(def.command, projectRoot)) !== null
  }
  return out
}
