---
title: "Changelog 0.1.7"
group: changelog
order: 50
summary: "Relevant changes in Scrakk Studio. The welcome screen shows the first entry (the newest) in the Announcements section, so the newest goes on top."
---
# Changelog

Relevant changes in Scrakk Studio. The **welcome screen** shows the first
entry (the newest) in the **Announcements** section, so the newest goes on top.

Format: `## <version> — <title>` and bullets per area. Entries already
published are not edited. The file goes per version:
`docs/changelog/changelog-<x.y.z>.md`.

---

## 0.1.7 — Compact mode for the whole chrome

### Tabs (native / experimental)
- **Tab strips can now be drawn by a native C++/WASM module, in the same
  container.** The React `TabStrip` is kept intact as a fallback; the
  Experimental preference "Native tabs (WASM)" swaps its tab list for a canvas
  inside that exact container. The rendering reproduces Scrakk's real tab UI
  (radius from the theme's `--radius-sm`, active background/underline, hover,
  close button and dirty dot, deleted styling, fixed-width mode) with the same
  padding, gaps and icon sizes as the React strip, so tabs start at the same x
  and the welcome tab has the same minimum width. The active tab never takes
  the hover or drag feedback. The close X is the same `x` ProductIcon as
  Scrakk, and the welcome label comes from i18n. Dragging a tab now reorders
  the strip live: the dragged tab follows the pointer horizontally, clamped to
  the container, is painted above the others, and neighbours shift as you
  cross their midpoint (browser-tab behaviour). Switching tabs is immediate:
  the pointerdown activates the already-loaded Innerta buffer synchronously
  (`activateFileSessionNow`) instead of waiting for a React effect and
  `engine.whenReady()`, so the C++→C++ switch happens in the same input event.
  Theme changes repaint the native canvas immediately from the `theme-changed`
  event (colors and `--radius-sm`), with no React re-render in between. Drag
  was polished: a data push during the gesture no longer cancels it, and the
  dragged tab stays under the pointer when neighbours shift (no jumps): the
  core now records the exact grab point and preserves it, so the tab no longer
  snaps its left edge to the cursor the instant you start dragging. Rows are
  also resolved by tab ID during the gesture instead of by array index — the
  core reorders its own list live while the host store still has the old order,
  which made the dragged tab briefly adopt another tab's icon/label (e.g.
  "Welcome"). The strip's "+" button (e.g. new terminal) is now drawn natively
  in the same canvas and invoked through the existing `onAddTab` API, so it is
  as fast as the rest of the strip. Tabs without an icon no longer get a
  forced square placeholder — only their name is drawn. The
  editor host no longer unmounts on every tab change (`FileTabView` is keyed
  per strip) and the session is attached in a layout effect, so the native
  buffer switched at pointerdown is visible in the same frame. The native
  core also activates the highlight itself (`tabs_set_active`) in that same
  call, and repaints synchronously, so neither the tab nor the editor waits for
  a store roundtrip or an animation frame. Tab widths are measured with the
  theme's real `--text-sm`/`--font-sans` (so they follow the file name/title
  length), header-title changes re-measure them, and identical snapshots are
  not re-uploaded to WASM.
- **Instant tab switching inside Innerta.** Switching to an already-prepared
  session now only calls `activateSession` and clears the previous file's
  decorations; it no longer re-pushes the whole theme, re-reads the buffer into
  JS, or restarts the semantic/grammar/tree-sitter highlight pipelines. Those
  expensive channels are deferred to idle after the switch. The first
  activation of a session still does the full setup, and renames transfer the
  "prepared" state.
  Icons use the native explorer's pipeline
  (file-icon themes + ProductIcons rasterized to images). The core owns layout, hit-testing, hover, wheel scroll
  and same-strip drag reorder; `tabsStore` stays the source of truth. Snapshots
  are pushed only on state changes and painting is frame-coalesced, so pointer
  movement never re-uploads the tab list (no lag). One WASM instance per strip.
  The module is shipped prebuilt; no build command is exposed publicly.

### Extensions (settings)
- **Redesigned the Extensions manager** with the same zone separators as
  About/Highlighting/Shortcuts: installed extensions, install actions, file
  icon themes and UI icon themes are now distinct sections. Rows keep all their
  data (version, author, VSIX coverage, contributions, on/off toggle, uninstall)
  and every button uses the shared About style (visible background, no border,
  `--radius-md`). One hardcoded UI-icon hint moved into i18n.

### About / Legal (settings)
- **About was redesigned and Legal follows the same base.** The Scrakk logo
  (the one from the welcome screen) now sits to the left of the product name and
  is painted as a silhouette with the active theme's accent through a
  `mask-image`, so it recolours with every theme. The version/build and author
  are grouped in an identity card, with zone line headers for Updates and the
  destructive action. Check for updates, Learn more and Uninstall sit on the
  same action row with a visible background, no borders, and the shared
  `--radius-md`. Legal keeps only the legal documents (Terms, Privacy, License)
  as buttons in that same row — no redundant product name or hardcoded version.
- **Settings nav icons are larger (18px)** and every section header uses the
  same shared style.

### Controls (UI)
- **The Search panel has a configurable result limit.** A `Limit` field in
  Filters sets the maximum number of matches/results asked to the backend
  (1–1000, default 100), is persisted in localStorage, counts as an active
  filter and is reset by "Clear filters".
- **The terminal corner resize handle draws the two gaps it controls.** Its
  hover decoration was a diagonal capsule. Hovering it now lights up the dots
  that already live in the two gaps it controls: the column of 3 in the side
  panel divider (`|`) and the row of 3 in the terminal divider (`-`), giving
  `|-` on the left and `-|` on the right. Nothing is drawn on top of the corner
  itself, and the dots stay lit while dragging.
- **Toggle switches follow the theme radius.** The thumb's `3px` hardcoded
  radius was replaced by `--radius-xs` (the track uses `--radius-sm`), so both
  parts flatten on `rect` themes and round with the rest of the chrome. Since
  `ToggleSwitch` is the single shared component, every switch in Scrakk keeps
  the same style.
- **Old capsule buttons were replaced everywhere.** Real buttons (IconButton,
  LoadingButton, confirm/cancel, explode/lightbox/chat/tool actions, onboarding
  chips, appearance reset, scroll-to-top, marketplace image remove…) now use
  `--radius-md` like the About buttons. Avatars, status dots, counters/badges
  and progress bars keep their capsule shape — those are forms, not buttons.

### Scrollbars (UI)
- **The universal scrollbar thumb reliably appears on hover.** The old CSS-only
  `*:hover::-webkit-scrollbar-thumb` did not repaint on Chromium's overlay
  scrollbars, so the thumb sometimes stayed invisible even with the pointer
  inside the scroll container. A small global service marks the scrollable
  element under the pointer with `data-scroll-hover` (one `pointermove` +
  rAF, no per-component code), and CSS reveals the thumb from that attribute.

### Settings (UI)
- **Full Permissions UI redesign, same options.** The scope capsule was
  replaced by flat radio rows, the mode and action pickers now use the shared
  `select` trigger with the global context menu (like the rest of Settings),
  and the rule builder puts Action and Rule in two columns instead of stacking
  them. The pickers use the **exact same CSS classes as Experimental** (they
  import that module rather than copying tokens), so they cannot drift apart.
  Zone line headers (Storage / Rules / Add rule) structure the page.
  Every option (scope, initial mode, rule list with colors and delete, action,
  templates, mode chips, add/save) is preserved.
- **Redesigned Highlight section.** It now uses the same visual language as
  Appearance, Extensions, Providers and the Git/Notes panels: zone separators
  with a line (Git), bordered boxes and option rows with a radio indicator
  instead of loose cards, and the active-state strip from Appearance. The two
  decisions (highlight source and grammar engine) are still independent, with
  the live diagnostic and token inspector intact. The "Live" badge was removed;
  the always-on diagnostic row is the state indicator.
- **Experimental pickers match the theme search field** (same height, surface,
  radius and label/value/chevron layout) instead of looking like different
  buttons. They are imported directly by Permissions/Agents, so they cannot
  drift. The MCP servers section uses the exact shared `headerText` class as the
  other Chat sub-sections, and the Appearance nav icon is a paintbrush from the
  ProIcons pack.
- **Agent editor rebuilt from scratch** in its own `AgentEditor.module.css`:
  a card with a header (name + kind) and a body divided into Identity, Behavior,
  Access and Prompt sections with line titles, a two-column field grid, tool and
  subagent rows, and a separate footer. All the original options are kept. The
  settings modal's floating "back to top" button moved to the right edge so it
  no longer covers the fields while creating an agent.
- **Theme cards redesigned.** The three theme colours stay, now as a 46px
  header strip across the card, with the name, source and a light/dark indicator
  below. That indicator uses real ProIcons (`dark-theme` / `light-theme`) and
  the active card shows an accent check — no more generic text badge.
- **Fields have no border or focus outline.** Inputs, selects and textareas in
  both the Agent editor and Permissions use the theme's `--radius-sm`, a plain
  surface and no outline on focus. The LSP server search uses that same radius
  as Tools/Skills, and the experimental width slider was modernised (thin
  track, accented thumb with hover scale, tabular value chip). It is now a
  bidirectional spring: dragging left OR right adds to the current width and
  the thumb returns to centre on release without resetting the saved value.
  Experimental itself became a flat, searchable LSP-style list.
- **"Applies to" mode selectors are selection rows** with a real check box
  instead of decorative pills, matching the LSP-style lists around them.
- **Every settings section header uses the same shared style** and the nav
  icons are 18px; the About/Extensions/Legal/Highlight/Tools/Agents/Permissions
  sections all follow the same zone-separator language.

### Shortcuts
- **Quick tab switching with `Ctrl+Tab` / `Ctrl+Shift+Tab`.** Registered as
  regular commands (`tabs.next`, `tabs.previous`) through `commandRegistry`, so
  the combos are reassignable in Settings → Shortcuts and present in the three
  keymap presets. The commands cycle the tabs of the active strip with
  wrap-around; the definitions and the neighbour math are pure data, with no
  hardcoded handler in any component. Shortcuts are now resolved in the
  **capture phase** and mark the keyboard event as consumed; Innerta checks
  that flag and never delivers a consumed key to the engine, so `Ctrl+Tab`
  changes tabs without inserting a tab/indent in the buffer. Commands can
  declare `preventDefault` for exactly this.

### Icons (icon themes)
- **Problems, Bookmarks and the workspace switcher now follow the active icon
  theme.** These panels kept their header glyphs frozen when an extension
  theme was selected. They now re-render on `subscribeToProductIcons`, and
  semantic aliases (`file`, `folder`, `alert`, `close`, `info`, `plus`, …) map
  app ids to the names icon themes actually use (`symbol-file`, `warning`,
  `new-file`, …), so their icons change together with the rest of the chrome.
- **The boot splash logo uses the active theme's accent.** The centred logo was
  an `<img>` with the orange fill hardcoded in the SVG, so it stayed orange with
  every theme. It is now a `mask-image` silhouette painted with `--color-accent`
  (injected before first paint by `applyStartupTheme`), with the default accent
  as fallback.

### Editor tabs
- **A new file from the Welcome page is selected in the native explorer.**
  File creation publishes a reveal request that the explorer consumes when it
  is mounted, so the new row is selected (and its ancestors expanded) instead
  of only opening a tab in the editor. The native tree is re-opened from disk
  before selecting — `g.roots` is filled at `explorer_open` and otherwise never
  sees files created later — while preserving the folders already expanded.
- **Renaming a file renames its open tab in place.** The tab id, path and label
  change together with the editor's open-file list and the live editor session,
  without recreating the tab or saving the content to a second file with the
  old name. The active file keeps focus.
- **Deleted files show a deleted tab.** The tab stays open but its name is
  drawn in red, italic and crossed out with a red line through the middle.

### Browser (native)
- **The Browser panel is now functional.** It uses a `WebContentsView` per tab
  (a full Chromium renderer, not an iframe or `<webview>`), attached to the main
  window and bound to the panel's viewport rect through IPC. The panel has its
  own `tabsStore` strip, a toolbar (back/forward/reload-stop/address bar), and
  keeps its tabs while hidden. New tabs requested with `target=_blank` inside
  the guest are routed back to the panel. Because native views paint above the
  DOM, a MutationObserver counts open dialogs/menus and hides the view while
  any Scrakk overlay is on top.
- **New tabs open a modular browser welcome page.** The main serves an internal
  page through a privileged `local:` scheme; its real URL is `local:welcome`
  but the address bar hides it and the tab reads "Home". The protocol handler
  sends a bare `text/html` MIME type (a charset in it makes Chromium render the
  page as a `<pre>` of source code). It is a conventional browser new-tab page:
  the real Scrakk SVG logo (the one used in Settings → About) painted with the
  theme accent and a wide centred address/search field (no hardcoded shortcut
  tiles). The renderer pushes the active theme tokens over IPC so the page
  uses the same colours and radii.
- **Favicons arrive through a dedicated IPC channel.** The main sends the URL
  the moment `page-favicon-updated` fires, so the tab gets the real site icon
  instead of the fallback browser glyph even if the general state update is
  delayed.
- **Favicons are applied to the tabs as soon as they arrive.** The icon lives
  in the tab spec (a new `icon` store event repaints the strip), and empty
  `data:,` favicons are discarded so a real site icon or the browser glyph is
  always shown.
- **Browser tabs show the site's favicon.** The main forwards
  `page-favicon-updated` to the renderer and the strip paints the reported
  https/data icon, falling back to the browser glyph until one arrives.
- **URL bar commands are modular.** `/welcome`, `/search`
  and `/newtab` ship as individual command modules (`definition.ts` +
  `executor.ts` + `index.ts`) auto-discovered by a registry that mirrors the
  tools system; typing `/` in the address bar shows the matches.
- **Browser-like address parsing is shared by both processes.** Explicit
  schemes are preserved, `localhost`/IPs use http, only real domains get an
  https prefix, and everything else (including local tab ids) runs a web
  search or stays local. Chromium's canonical `local://welcome/` is
  mapped back to the hidden `local:welcome`, so no tab ever shows a bogus
  `https://local:welcome`.
- **Browser tabs survive closing and reopening the panel.** The views stay
  loaded in the main process and the previously focused tab is restored. They
  are only released after 50 minutes without the panel being opened.
- **The AI can open pages with `open_web`.** It creates a real tab in the
  native browser panel (even when the panel is hidden); `focus: false` opens it
  in the background instead of focusing it. The companion `list_browser_tabs`
  tool now hides the internal welcome/blank tabs,
  so the model only sees pages it can actually use.
- **The AI can read web pages with `view_web`.** The orphan tool is now
  registered and delegates to the main process, where `webforai` converts the
  fetched HTML into agent-ready Markdown (main content plus useful links) with
  title/author/date metadata. Pages that need JavaScript to render return a
  clear error instead of empty Markdown. `web_fetch` uses the same backend.
- **The AI can list real browser tabs.** The previously orphan `list_browser_tabs`
  tool is registered and now reads the native view state, returning each tab's
  title, URL, internal id and which one is active. The chat card shows the
  actual list instead of a generic notice.

### Explorer (native)
- **Closing a file tab deselects that file in the native explorer.** The WASM
  core had no host→core selection signal (only "clear everything"), so it now
  exports `explorer_deselect_path()`, which removes just that path and keeps
  the shift-anchor coherent. `ExplorerPanel` subscribes to `tabsStore` close
  events (`file:<path>` ids) and forwards the signal, leaving unrelated
  multi-selected rows intact.
- **The file list now scrolls horizontally for long names.** The canvas is
  sized to the real content width (measured from every row's name, indent and
  badge) instead of the panel width, and the native viewport uses that same
  width, so hit-testing and inline rename keep working while scrolled. The
  scrollbar is a slim custom bar directly under the panel header (the native
  bottom one is hidden), and appears only when a name is wider than the panel.
- **New file / New folder now use the native inline rename input.** Both the
  panel header buttons and the context menu actions create the item with a
  temporary unique name, refresh the native WASM tree and start the same
  `beginRename` the F2/rename action uses, so you type the name in the row
  itself instead of getting an `untitled.txt` tab. The header buttons use the
  native selection as the destination: a selected folder creates inside it, a
  selected file creates beside it. "New file" inside a folder expands that
  folder in the native core so the new row is visible. Refreshing the tree no
  longer collapses the folders you had open: expanded state, selection and
  scroll are captured before the native reopen and restored after it (the core
  resets its state on `explorer_open`). Renaming still performs the real
  `moveFile` on commit; cancelling (Escape or a blank name) deletes the
  temporary item instead of leaving it behind.

### Chrome (experimental)
- **One toggle for the whole chrome.** Settings → Experimental has a new
  **Compact mode**: it removes the inset and the floating-card look from the
  layout and leaves a single 1px divider between panels, like VS Code. It
  applies to panels, titlebar, statusbar and activity bars at the same time.
  The default separated-panel layout is untouched — the mode only publishes a
  `data-compact-chrome` attribute on `<html>`, and scoped CSS overrides do the
  rest — so switching it off restores exactly the previous look. The window's
  rounded corners stay, and dividers use the theme's `--chrome-border` token.
  Resize handles keep a 4px grab area while drawing only the 1px line. The
  dividers are drawn by the handles alone: panel, split-leaf and split-pane
  borders are all suppressed in this mode so the line never looks doubled or
  thicker than 1px.
- **"Extra borders" sub-option.** Only available with Compact mode on, it draws
  a visible border on the side of each activity bar facing the panels, plus the
  titlebar and statusbar edges. It shares one token with the panel headers
  (`--panel-header-border`, derived from the theme's `--color-border`), so the
  divider, the extra borders and the header lines are exactly the same color,
  and it is fully localised.
