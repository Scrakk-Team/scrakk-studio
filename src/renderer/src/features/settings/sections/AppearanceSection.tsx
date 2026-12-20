// Copyright 2026 Scrakk Studio
// SPDX-License-Identifier: Apache-2.0
// Licencia completa en LICENSE (Apache License 2.0).

/**
 * Sección Apariencia — selector de temas SEF.
 *
 * CERO hardcodeo: los temas vienen del ecosistema de extensiones vía la
 * API de themes (listRegisteredThemes / activateTheme / deactivateTheme /
 * subscribeToThemes). Builtin e instaladas .sef aparecen solas al
 * registrarse; la UI se re-renderiza suscrita a ese stream.
 */

import { useCallback, useEffect, useRef, useState, type JSX } from 'react'
import { ProductIcon } from '@services/productIcons/components'
import {
  listRegisteredThemes,
  getActiveThemeId,
  activateTheme,
  deactivateTheme,
  subscribeToThemes,
  getFontFallbackMode,
  setFontFallbackMode,
  ExtensionRegistry,
  type RegisteredThemeEntry,
  type FontFallbackMode
} from '@services/extensions'
import { SegmentedTabs } from '@ui'
import {
  getLocalePreference,
  setLocalePreference,
  useT,
  type LocalePreference
} from '@core/i18n'
import styles from './AppearanceSection.module.css'
import { InterfaceSection } from './InterfaceSection/InterfaceSection'

interface ThemeCardProps {
  theme: RegisteredThemeEntry
  isActive: boolean
  onActivate: (id: string) => void
}

function ThemeSwatches({ theme }: { theme: RegisteredThemeEntry }): JSX.Element {
  const colors = theme.definition.colors
  const isTransparent = (value: string | undefined): boolean =>
    !value || value.trim().toLowerCase() === 'transparent'
  const c0 = colors.accent ?? '#888'
  const text = colors.text ?? 'var(--color-text)'
  const c1Base = !isTransparent(colors.editorBg)
    ? colors.editorBg!
    : !isTransparent(colors.surface)
      ? colors.surface!
      : '#222'
  const c1 = `color-mix(in srgb, ${c1Base} 90%, ${text} 10%)`
  const c2Base = !isTransparent(colors.bg)
    ? colors.bg!
    : (colors.surfaceRaised ?? colors.surface ?? '#000')
  const c2 = `color-mix(in srgb, ${c2Base} 70%, ${text} 30%)`
  // Tres franjas rectas, en diagonal, con el mismo peso.
  const gradient = `linear-gradient(135deg,
    ${c0} 0%,
    ${c0} 33.333%,
    ${c1} 33.333%,
    ${c1} 66.666%,
    ${c2} 66.666%,
    ${c2} 100%)`
  return (
    <div
      className={styles.swatches}
      style={{ backgroundImage: gradient }}
      aria-hidden="true"
    />
  )
}

function ThemeCard({ theme, isActive, onActivate }: ThemeCardProps): JSX.Element {
  const t = useT()
  const extension = theme.isBuiltin ? null : ExtensionRegistry.getExtension(theme.extensionId)
  const extensionName = theme.isBuiltin
    ? t('settings.scrakk')
    : (extension?.name ?? theme.extensionId)
  const author = theme.isBuiltin
    ? t('settings.scrakk')
    : (extension?.author?.trim() || extensionName)

  return (
    <button
      type="button"
      className={[styles.card, isActive ? styles.cardActive : null]
        .filter(Boolean)
        .join(' ')}
      data-theme-id={theme.id}
      onClick={() => onActivate(theme.id)}
      title={`${theme.name} · ${extensionName} (${theme.type})`}
    >
      <ThemeSwatches theme={theme} />
      <span className={styles.cardName}>{theme.name}</span>
      <span className={styles.cardSource}>{extensionName}</span>
      <span className={styles.cardMeta}>
        <span className={styles.themeType} title={theme.type === 'light' ? t('appearance.theme.light') : t('appearance.theme.dark')}>
          <ProductIcon id={theme.type === 'light' ? 'light-theme' : 'dark-theme'} size={12} />
          {theme.type === 'light' ? t('appearance.theme.light') : t('appearance.theme.dark')}
        </span>
        {author !== extensionName ? <span className={styles.author}>{author}</span> : null}
        {isActive ? <ProductIcon id="check" size={13} className={styles.activeCheck} aria-hidden="true" /> : null}
      </span>
    </button>
  )
}

export function AppearanceSection(): JSX.Element {
  const t = useT()
  const [themes, setThemes] = useState<RegisteredThemeEntry[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [fallback, setFallback] = useState<FontFallbackMode>(() => getFontFallbackMode())
  const [localePref, setLocalePref] = useState<LocalePreference>(() => getLocalePreference())

  const refresh = useCallback((): void => {
    setThemes(listRegisteredThemes())
    setActiveId(getActiveThemeId())
  }, [])

  // Stream reactivo del ecosistema de temas: builtin, .sef instaladas en
  // runtime, activación y desinstalación — todo llega por aquí.
  useEffect(() => {
    refresh()
    return subscribeToThemes(refresh)
  }, [refresh])

  useEffect(() => subscribeToThemes(() => setFallback(getFontFallbackMode())), [])

  const handleActivate = useCallback((id: string): void => {
    if (!activateTheme(id)) return
    setActiveId(getActiveThemeId())
  }, [])

  const handleReset = useCallback((): void => {
    deactivateTheme()
    setActiveId(getActiveThemeId())
  }, [])

  // Lista ÚNICA: builtin + temas de extensiones .sef, todos juntos.
  // Orden alfabético ESTABLE: activar un tema no mueve su card (solo cambia
  // su badge a "Activo").
  const allThemes = [...themes].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
  )

  const activeTheme = themes.find((theme) => theme.id === activeId) ?? null
  const activeFontFamily = activeTheme?.definition.fonts?.ui?.family ?? null

  const pickFallback = (mode: FontFallbackMode): void => {
    setFontFallbackMode(mode)
    setFallback(mode)
  }

  const pickLocale = (preference: LocalePreference): void => {
    setLocalePreference(preference)
    setLocalePref(preference)
  }

  const [query, setQuery] = useState('')

  // Búsqueda libre: nombre, id, tipo y extensión del tema. Sin filtros ni
  // orden manual: la lista ya viene ordenada por nombre.
  const q = query.trim().toLowerCase()
  const visibleThemes = allThemes.filter((theme) => {
    if (!q) return true
    const extensionName = theme.isBuiltin
      ? t('settings.scrakk')
      : (ExtensionRegistry.getExtension(theme.extensionId)?.name ?? theme.extensionId)
    return [theme.name, theme.id, theme.type, extensionName].some((field) =>
      field.toLowerCase().includes(q)
    )
  })

  // Scroll de la lista: es un scroller PROPIO (`.browser`, 340px). Al entrar a
  // Ajustes el modal hace `scrollTo(0)` sobre SU contenedor, así que la lista
  // quedaba en el inicio en vez de en el tema que tenés puesto. La primera vez
  // que hay lista + tema activo, se centra la card activa. Después el scroll es
  // del usuario: nada lo vuelve a mover (el orden alfabético es estable).
  const browserRef = useRef<HTMLDivElement | null>(null)
  const centeredOnActive = useRef(false)
  useEffect(() => {
    if (centeredOnActive.current) return
    const browser = browserRef.current
    if (!browser || !activeId || visibleThemes.length === 0) return
    const card = browser.querySelector<HTMLElement>(`[data-theme-id="${CSS.escape(activeId)}"]`)
    if (!card) return
    centeredOnActive.current = true
    const box = browser.getBoundingClientRect()
    const target = card.getBoundingClientRect()
    browser.scrollTop += target.top - box.top - (browser.clientHeight - target.height) / 2
  }, [activeId, visibleThemes.length])

  // El aviso menciona `.sef` en medio del texto: se parte por ese token para
  // conservar el `<code>` sin meter HTML en el catálogo.
  const [hintBefore, hintAfter] = t('appearance.hint').split('.sef')

  return (
    <div className={styles.section}>
      <div className={styles.headerText}>
        <h3>{t('settings.nav.appearance')}</h3>
        <p>{t('appearance.hint')}</p>
      </div>
      <div className={styles.fontBox}>
        <div className={styles.fontHead}>
          <span className={styles.fontName}>{t('appearance.language.label')}</span>
        </div>
        <SegmentedTabs
          ariaLabel={t('appearance.language.aria')}
          activeId={localePref}
          onChange={(id) => pickLocale(id as LocalePreference)}
          items={[
            { id: 'system', label: t('common.system') },
            { id: 'es', label: t('settings.espanol') },
            { id: 'en', label: t('settings.english') }
          ]}
        />
        <p className={styles.hint}>{t('appearance.language.hint')}</p>
      </div>

      <p className={styles.hint}>
        {hintBefore}
        <code>.sef</code>
        {hintAfter ?? ''}
      </p>

      {allThemes.length === 0 ? (
        <p className={styles.empty}>{t('appearance.empty')}</p>
      ) : (
        <div ref={browserRef} className={styles.browser}>
          <div className={styles.themeSearchWrap}>
            {/* Progressive blur: capas con blur creciente, cada una enmascarada
                en su banda; el blur se apaga de a poco hasta desaparecer. */}
            <div className={styles.searchFade} aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
              <span />
              <span />
              <span />
            </div>
            <input
              className={styles.themeSearchInput}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('appearance.search.placeholder')}
              aria-label={t('appearance.search.aria')}
              spellCheck={false}
            />
          </div>
          {visibleThemes.length === 0 ? (
            <p className={styles.empty}>
              {q
                ? t('appearance.search.noResults', { query: query.trim() })
                : t('appearance.filter.empty')}
            </p>
          ) : (
            <div className={styles.grid}>
              {visibleThemes.map((theme) => (
                <ThemeCard
                  key={theme.id}
                  theme={theme}
                  isActive={theme.id === activeId}
                  onActivate={handleActivate}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {activeFontFamily ? (
        <div className={styles.fontBox}>
          <div className={styles.fontHead}>
            <span className={styles.fontName}>{activeFontFamily}</span>
            <span className={styles.fontTag}>{t('appearance.font.source')}</span>
          </div>
          <p className={styles.hint}>{t('appearance.font.fallbackHint')}</p>
          <div
            className={styles.fontTabs}
            role="tablist"
            aria-label={t('appearance.font.fallbackAria')}
          >
            {(['system', 'original'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                role="tab"
                aria-selected={fallback === mode}
                className={[styles.fontTab, fallback === mode ? styles.fontTabActive : null]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => pickFallback(mode)}
              >
                {mode === 'system' ? t('common.system') : t('common.original')}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {activeId !== null ? (
        <div className={styles.activeRow}>
          <span className={styles.activeText}>
            {t('appearance.active.prefix')}{' '}
            <strong>{themes.find((theme) => theme.id === activeId)?.name ?? activeId}</strong>
          </span>
          <button type="button" className={styles.resetBtn} onClick={handleReset}>
            {t('appearance.active.reset')}
          </button>
        </div>
      ) : (
        <p className={styles.baseNote}>{t('appearance.base.note')}</p>
      )}

      {/* Opciones de interfaz (antes en Experimental): chrome, tabs,
          activity bars y profundidad. Son apariencia, viven acá. */}
      <InterfaceSection />
    </div>
  )
}
