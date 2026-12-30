# @headless-primitives/stepper

## 1.1.4

### Patch Changes

- Publish the current build. The previous version was published by mistake with the build of the version before it, so it had none of the changes that its changelog lists. This version has them.
- Updated dependencies
  - @headless-primitives/utils@1.3.1

## 1.1.3

### Patch Changes

- b8ebd82: Restore the default state when a property is cleared the way React and Vue do it. React assigns `null` or `undefined`. Vue assigns `""` to a text property and `0` to a number property, and then removes the attribute.
  - `hp-toolbar`: clearing `label` (`null`, `undefined`, `""` or removing the attribute) leaves the toolbar as if `label` had never been set. Before, the previous label stayed. The name is then the `aria-label` that the author wrote, also when `label` had replaced it; without one it is the name that `aria-labelledby` gives, and without that it is `aria-label="Toolbar"`. An `aria-label` that the author writes or removes while `label` has a value is the one that counts when `label` is cleared. Until then it shows as the author left it, and the toolbar writes `label` over it the next time `label` or `orientation` is assigned. An `aria-label` with the same text as `label` is not taken as the author's: it is what a copy of a toolbar made with `cloneNode()` or `innerHTML` brings. The toolbar now writes `aria-label` when it connects, not before.
  - `hp-stepper`: clearing `value` (`null`, `undefined`, `""`, removing the attribute, or any value that is not a finite number) makes the first step the active one, and `hp-change` reports `value: 0`. Before, no step was active and the event carried the assigned value. A step given as text, such as `value="1"` in JSX or in a Vue template, now selects that step. Clearing `linear` no longer writes `aria-disabled="undefined"` on the steps. `steps` and the `index` of `hp-stepper-item` go back to 0.
  - `hp-carousel`: `orientation` goes back to `horizontal` with `null`, `undefined`, `""` or any value other than `vertical`. Before, the property kept the value and the arrow keys of the vertical carousel stayed in use. `interval` goes back to `5000` with `null`, `undefined`, `""`, `0`, `Infinity` or any value that is not a finite number above 0. Before, autoplay ran with no pause between slides. A number given as text, such as `interval="3000"` in JSX, is now a number. A new `interval` now applies to the autoplay that is running, which restarts its timer; this includes an `interval` attribute written after `autoplay` in the markup, which was ignored before. After either property is cleared, the host keeps the attribute with the default value, `orientation="horizontal"` or `interval="5000"`, where a carousel that never had the property has no attribute.
  - `hp-breadcrumb`: an empty `label`, or an empty `aria-label` attribute, brings back `aria-label="Breadcrumb"`. Before, the navigation landmark was left with an empty name. `href` in `hp-breadcrumb-link` reads `""` right after it is cleared with `null` or `undefined`, and the `href` attribute is removed as before. With Vue, an `href` binding that becomes `null` or `undefined` now removes the attribute too; before, it left `href=""`. The `href` attribute is now written when the property is assigned, not on the next update. A link that never had an `href` no longer gets `href=""`: it has no attribute, so `hp-breadcrumb-link:not([href])` matches it.

- Updated dependencies [7b84c32]
- Updated dependencies [65d8c34]
- Updated dependencies [65d8c34]
- Updated dependencies [b859c96]
- Updated dependencies [5fece64]
  - @headless-primitives/utils@1.3.0

## 1.1.2

### Patch Changes

- Updated dependencies [f4a2ba4]
- Updated dependencies [32e9c2c]
- Updated dependencies [3fb69e9]
- Updated dependencies [953fad1]
- Updated dependencies [ace471e]
- Updated dependencies [1f2b8ce]
- Updated dependencies [ac0af5f]
- Updated dependencies [c5f16bd]
- Updated dependencies [e94a555]
- Updated dependencies [f685abd]
- Updated dependencies [8d75d95]
- Updated dependencies [c7eb402]
- Updated dependencies [b51da60]
- Updated dependencies [bd4d96c]
  - @headless-primitives/utils@1.2.1

## 1.1.1

### Patch Changes

- e7718bf: Mark the package as having side effects, so that bundlers keep a bare import such as `import "@headless-primitives/<component>"`, which registers the custom element.

  Server-side rendering: because the import is now kept, it also runs in server bundles, where the bundled browser build of Lit throws `ReferenceError: HTMLElement is not defined`. Load the components only on the client, for example with a dynamic `import()` that the server build skips.

- e7718bf: Use explicit `.js` extensions in the published declarations, so that they resolve with `moduleResolution` `node16` and `nodenext`.
- e7718bf: Remove the `./styles.css` export. It pointed to a file that never existed; use `@headless-primitives/styles/tabs.css` and `@headless-primitives/styles/stepper.css` instead.
- b52ffcc: Stop writing `null`, `undefined` or `NaN` into ARIA and data attributes when a property receives `null` or `undefined`, which is how React clears a property. Removing the attribute of these properties now has the same result.
  - `label` in `hp-carousel` and `hp-breadcrumb` goes back to its default name ("Carousel", "Breadcrumb").
  - `orientation` goes back to its default: `horizontal` in `hp-toolbar` and `hp-stepper`, `vertical` in `hp-scroll-area` and `hp-scroll-area-scrollbar`. An empty string does the same.
  - `min`, `max` and `step` in `hp-slider`, and `min` and `max` in `hp-progress`, go back to their defaults (0, 100 and 1). `max = null` in `hp-slider` used to mean 0.
  - `value` in `hp-slider` goes back to 0, kept inside the range. `value = undefined` in `hp-progress` makes it indeterminate, like `null`.
  - `label` and `valueSuffix` in `hp-slider` are cleared.

- 3d562f2: Fix properties set from JavaScript, which is how React 19 and Vue pass them. In 39 elements, `value`, `checked`, `disabled` and other properties were hidden by class fields, so assigning them updated and reflected nothing. The most visible case was `hp-tabs`, which selected no tab in React 19 or Vue.

  Properties and attributes changed after the element is on the page now take effect too:
  - `value`, `disabled`, `required` and `orientation` in `hp-radio-group`;
  - `disabled`, `name` and `placeholder` in `hp-select`, and `disabled` and `placeholder` in `hp-combobox`;
  - `disabled` in `hp-accordion`, `hp-dropdown-menu` and the items of every menu and list;
  - `selected` in a single-select `hp-tree`, and `src` and `alt` in `hp-avatar-image`.

  Default values are not written as attributes, so existing markup renders the same. What can change for existing code:
  - `<hp-checkbox disabled>` no longer toggles on click or `Space`, and its `disabled` and `required` properties match the attributes.
  - `<hp-combobox-input disabled>` now disables the input.
  - `hp-radio-group`, `hp-toggle-group` and `hp-accordion` enable their items again when they stop being disabled. An item that you disabled, by property or attribute and at any time, stays disabled. Meanwhile, `item.disabled` is `true` if the item or its group is disabled, and setting it to `false` takes effect when the group is enabled. The exception is a grouped `hp-toggle` with a `disabled` attribute that you wrote: remove the attribute, because the property does not. With `hp-toggle-group`, all this needs the `@headless-primitives/toggle` of this release: an older one installed separately forgets that it was disabled while its group was.
  - A disabled `hp-accordion` now also disables the items of the accordions nested in it.
  - `hp-toggle-group` keeps a `value` assigned before it is connected.
  - The triggers of select, dropdown menu, popover, tooltip and navigation menu enter and leave the tab sequence when `disabled` changes. These and the triggers of dialog, alert dialog, drawer, collapsible and accordion get back the `tabindex` they had, instead of always `0`. In `hp-toolbar` they come back with `-1`, because the toolbar chooses the tab stop.
  - The triggers of select and dropdown menu have `aria-disabled="true"` when they are disabled on their own, so `hp-toolbar` skips them.
  - With nothing checked, the tab stop of `hp-radio-group` is the first enabled radio instead of the first one.
  - `aria-required` in `hp-toggle-group` follows `required`.
  - Selecting another item right after a `hp-tree` is connected no longer leaves two items selected.
  - In the properties fixed here, removing a reflected attribute restores the default value instead of `null`, and assigning `null` or `undefined` to a text property clears it instead of showing that word.

- Updated dependencies [5b12248]
- Updated dependencies [e7718bf]
- Updated dependencies [e7718bf]
- Updated dependencies [a0d4812]
- Updated dependencies [802af16]
- Updated dependencies [1499857]
- Updated dependencies [344f350]
- Updated dependencies [a6026ba]
- Updated dependencies [333b572]
- Updated dependencies [8b50838]
- Updated dependencies [3d562f2]
- Updated dependencies [596589b]
- Updated dependencies [333b572]
- Updated dependencies [f049030]
- Updated dependencies [e7718bf]
- Updated dependencies [3a3d739]
- Updated dependencies [a0d4812]
- Updated dependencies [ea36d9c]
- Updated dependencies [e7718bf]
- Updated dependencies [cbc17cd]
- Updated dependencies [e7ffa34]
- Updated dependencies [73c44ac]
- Updated dependencies [cbc17cd]
- Updated dependencies [f739636]
- Updated dependencies [ca1a256]
- Updated dependencies [33bc28f]
- Updated dependencies [f1f3390]
- Updated dependencies [20ec77a]
  - @headless-primitives/utils@1.2.0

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

### Patch Changes

- Updated dependencies
  - @headless-primitives/utils@1.1.0

## 1.0.0

### Major Changes

- initial release of headless primitives

### Patch Changes

- Updated dependencies
  - @headless-primitives/utils@1.0.0
