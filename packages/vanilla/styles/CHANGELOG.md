# @headless-primitives/styles

## 1.2.0

### Minor Changes

- 333b572: Take over the look of the `hp-select`, `hp-combobox`, `hp-dropdown-menu`, `hp-context-menu` and `hp-navigation-menu` panels, which `base.css` no longer provides: background, text color, border, radius and shadow. `select.css` and `combobox.css`, empty until now, also round the corners of the options.

  Those panels, `hp-accordion-content`, `hp-collapsible-content` and `hp-tab-panel` now animate when they open, except with `prefers-reduced-motion: reduce`. The panel animations keep any `transform` you set on the panel. `theme.css` adds the `--hp-duration-fast`, `--hp-duration`, `--hp-duration-slow`, `--hp-ease` and `--hp-ease-out` tokens.

  `tree.css` no longer sets `display` on `hp-tree-group`, because `base.css` controls it.

- a0d4812: Add the optional `color-picker.css` stylesheet with gradients, focus ring, disabled state and forced-colors support.
- ea36d9c: Add the optional `command.css` stylesheet with active, disabled and forced-colors styles. The list height is set with `--hp-command-list-max-height`.
- cbc17cd: Add the optional `hover-card.css` stylesheet.
- e7ffa34: Add `menubar.css`: bar, panels and items, highlighted, open and disabled states, checkbox and radio marks, submenu arrow, separators inside panels, forced-colors and reduced-motion styles.
- 33bc28f: Add `resizable.css`: handle line and hit area (`--hp-resizable-handle-size`, `--hp-resizable-handle-hit-area`), hover, dragging, focus, disabled and forced-colors styles.
- 20ec77a: Add the optional `tag-group.css` stylesheet.
- 596589b: `toggle-group.css` now styles only the `hp-toggle` elements inside an `hp-toggle-group`, with the same specificity as before. Grouped toggles look the same; a standalone `hp-toggle` no longer receives segmented-group styles.

### Patch Changes

- e7718bf: Mark CSS files as having side effects, so that bundlers keep their imports.

## 1.1.0

### Minor Changes

- Audit pass: P0/P1 fixes, ADR 0011 pattern normalization, WAI-ARIA APG improvements, AbortSignal cleanup, and shared overlay-position utility.

  All packages bump in lockstep so consumers can pin a single version across the suite.

  ### `utils` — new public APIs
  - `HeadlessElement.signal`: per-connect AbortSignal, auto-aborted on `disconnectedCallback`. Use as `addEventListener(..., { signal: this.signal })` for leak-free cleanup.
  - `getScrollParents(el)` and `startPositionLoop(compute, signal)`: shared overlay positioning helpers (extracted from `popover`, `dropdown-menu`, `context-menu`, `select`).

  ### Bug fixes (P0/P1)
  - `popover`: removed inconsistent modal semantics (`aria-modal` + FocusTrap); trigger now exposes `aria-haspopup="dialog"`. Document/scroll listeners migrated to per-open `AbortController`.
  - `select`: no more duplicate `hp-open`/`hp-close` events on re-sync.
  - `switch`: `aria-disabled="false"` is now removed (was always written).
  - `toggle-group`, `context-menu`: keyboard activation no longer dispatches a synthetic `new CustomEvent`; click-outside no longer closes the menu when clicking the trigger.
  - `scroll-area`: drag listeners no longer leak; double-rAF replaces a brittle `setTimeout(50)`.
  - `checkbox`: indeterminate / `checked` attribute now syncs from authored HTML.
  - `pin-input`: per-input listeners cleaned up on disconnect.
  - `radio-group`, `accordion`: `slotchange` and `hp-trigger-click` listeners now have proper cleanup.
  - `avatar`: removed inline `style.opacity` from fallback; `_img.onload/onerror` migrated to `addEventListener` with signal.

  ### Pattern normalization (ADR 0011)

  `button`, `collapsible`, `breadcrumb`, `accordion-item`, `tabs`, `toggle`, `tab`: ARIA/state sync now uses the canonical getter/setter + `_sync()` pattern (synchronous in setter when connected, plus `requestAnimationFrame` re-sync in `connectedCallback`). No more `updated()` / `willUpdate()` for ARIA sync — works correctly in happy-dom and VitePress.

  ### VitePress timing

  `label`, `separator`, `tooltip`: `connectedCallback` now uses synchronous + double-rAF sync, fixing missed initial render in VitePress.

  ### Accessibility (WAI-ARIA APG)
  - **`tabs`**: tabs and panels now have auto-generated IDs; `aria-controls` (tab → panel) and `aria-labelledby` (panel → tab) are wired automatically.
  - **`tree-item`**: `aria-level`, `aria-setsize`, `aria-posinset` computed from DOM hierarchy.
  - **`toggle-group[type=single]`**: now `role="radiogroup"` with items as `role="radio"` + `aria-checked` (was `group` + `aria-pressed`). `type="multiple"` keeps `group` + `aria-pressed`. **⚠️ Visible change**: consumers that styled or queried by `[role=group]` on a single-select group will need to update selectors.
  - **`stepper`**: active item gets `aria-current="step"`.
  - **`dialog`, `drawer`, `popover`**: new `*-title` and `*-description` parts; if present, content automatically gets `aria-labelledby` / `aria-describedby`.

  ### Refactor

  `popover`, `dropdown-menu`, `context-menu`, `select`: migrated to the shared `overlay-position` utility and per-open `AbortController` for global listener cleanup. ~120 lines of duplication removed.

## 1.0.0

### Major Changes

- initial release of headless primitives
