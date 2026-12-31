# @headless-primitives/styles

## 1.2.3

### Patch Changes

- 09057d1: `hp-scroll-area`: `base.css` now makes the viewport scroll. Before, an area with a fixed height did not scroll without other CSS. The viewport gets `overflow: auto`. A root that contains only its own parts gets `display: grid`, which fits the viewport to the `height` or `max-height` of the root.

  What changes on screen:
  - **With `base.css` only**, content that is taller or wider than the area no longer spills out of it. The area scrolls with the native scrollbar. `base.css` does not hide that scrollbar, because the custom thumb has no color there.
  - **With `max-height` on the root**, the area now scrolls, also with the styles package. Before, the content was cut off or spilled out.
  - **With `min-height` on the root**, or with `height` and no styles package, a viewport with short content now fills the root. Before, it was as tall as its content.
  - **With `overflow: auto` on the root as a workaround**, the viewport scrolls instead of the root. Read `scrollTop` from the viewport.
  - **An unstyled vertical scrollbar** still takes 20px, but now at the bottom of an area with a fixed height, and not right after the content or outside the area.
  - **If you rely on `overflow: visible`** on the viewport, set it with a class or a later rule. From an `@layer`, such as the utilities of Tailwind v4, any `overflow` on the viewport now needs `!important`.
  - **If you center the viewport** with `max-width` and `margin: 0 auto`, add `width: 100%`. Without it, the viewport shrinks to its content. The styles package already sets it.
  - **If the root has text directly inside**, outside any element, the text takes a grid row of its own and can push a short viewport down. Wrap it in an element. A `::before` or `::after` of the root that is not absolutely positioned does the same.

  A root with other elements of yours, such as a header, keeps its layout. There, `base.css` alone does not size the viewport: give it a height, such as `height: calc(100% - 40px)`.

  `@headless-primitives/styles` still sets the `overflow` of the viewport, so it also works with an older `base.css`. It is now `auto` and not `scroll`, which looks the same because the native scrollbar is hidden.

## 1.2.2

### Patch Changes

- 0a38c97: `hp-accordion`: with `single-panel`, the trigger of the open panel now has `aria-disabled="true"`, because the user cannot collapse that panel. This is what the WAI-ARIA Accordion pattern asks for. The trigger works as before: it takes focus, and a click on it does nothing. An `aria-disabled` that you wrote on the trigger before its panel opened is kept.
  - That trigger also has `data-hp-locked`. If your CSS styles disabled triggers with `[aria-disabled="true"]`, use `[disabled]` or add `:not([data-hp-locked])`, so that the open trigger does not look disabled.
  - An `aria-disabled="true"` that you write while the panel is open cannot be told apart from the one of the component, and is removed when the panel closes. To disable a trigger, use `disabled`.
  - When `singlePanel` changes as a property, the triggers now update at once, and the `single-panel` attribute still follows in the next Lit update. `null`, `undefined` and `""` now read back as `false`.
  - `hp-toolbar` and its styles still treat that trigger as an enabled item. If you use an accordion inside a toolbar, update both packages, and `@headless-primitives/styles` if you use it.
  - Testing tools that wait for an element to be enabled, such as `click()` of Playwright, treat that trigger as disabled.

- 7313906: `verifyAriaContract`: `aria-controls` of an `hp-tab` and `aria-labelledby` of an `hp-tab-panel` are now required only when the element has a partner, that is, a panel or a tab with the same `value` in the same `hp-tabs`. `hp-tabs` no longer writes those attributes on an element that has no partner, so the check reported a tab without a panel as invalid.

## 1.2.1

### Patch Changes

- a51a28a: Fix focus and style edge cases of `hp-menubar`.
  - A dialog opened while focus was on an item, for example with `Space` on a checkbox or radio item, returns focus to the trigger of the menu when it closes. This works with `hp-dialog`, with a native `<dialog>` and with any code that calls `focus()` on the item: `focus()` on an item of a closed menu now focuses the trigger of that menu.
  - Setting `value` while focus is on the trigger of the menu that closes moves focus to the trigger of the menu that opens. This also covers an `hp-select` handler that sets `value`.
  - An `hp-select` handler that replaces the trigger no longer loses focus: focus returns to the item when the handler keeps the menu open, and the menu closes onto the new trigger otherwise.
  - In an iframe without focus, removing the focused item no longer takes focus from the parent page.
  - `menubar.css`: checkbox and radio items inside up to two wrappers, such as `<div role="group">`, no longer overlap their mark.

- 8954b73: Give the thumb of `hp-scroll-area` the size that the component computes. In `scroll-area.css` the thumb had `flex: 1`, so it filled the whole track whatever the amount of content, and minimum sizes of 20px that made it wider than the scrollbar. It is now as long as the visible share of the content, it fits between the 2px of padding on the two sides of the scrollbar, and it stays inside the scrollbar at every scroll position.

  The scrollbar keeps its 2px of padding on its sides only, so the thumb reaches both ends of the scrollbar.

- 64a5611: Fix sixteen `animation` and `transition` declarations that the browser dropped because they had two easing functions: a `--hp-transition*` token, which already contains one, followed by another. With the styles package loaded, the dialog and drawer backdrops, the popover and the toast lost the enter and exit animations of `base.css`, and the step indicator of the stepper had no transition unless `--hp-stepper-indicator-pop` was set to a duration.

  The animations of `dialog.css`, `drawer.css`, `popover.css`, `toast.css` and `tooltip.css` now take their duration from `--hp-duration-fast`, `--hp-duration` and `--hp-duration-slow`, as `base.css` does.

  The `scale` transition of `hp-stepper-item::before` defaults to `var(--hp-duration-slow) ease-out`, and `--hp-stepper-indicator-pop` now replaces that whole value, so it accepts `300ms` and `300ms ease-in` alike. If you set it to a duration only, the easing is now `ease` and no longer `ease-out`: add `ease-out` to the token to keep it.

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
