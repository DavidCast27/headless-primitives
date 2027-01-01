# @headless-primitives/slider

## 1.3.1

### Patch Changes

- 974143c: `hp-slider` keeps one set of parts when it is moved, or removed and added again. Before, each time added another rail, thumb and header, and screen readers found one more slider. It also keeps its value and its other properties: before, it went back to the ones of its attributes.

  A copy made with `cloneNode(true)` or `innerHTML` has one set of parts too, and it works. It starts with the value of its attributes, and its label has an id of its own. Before, the first thumb of a copy did nothing. A copy of a slider in a disabled `hp-fieldset` is not announced as disabled when you put it outside.

  An `aria-labelledby` that you write on the thumb of a slider without `label` is no longer removed when `show-value` changes.

- Updated dependencies [a6cddcd]
- Updated dependencies [4785e82]
- Updated dependencies [8e6532a]
- Updated dependencies [c6ee990]
- Updated dependencies [c1d7db4]
- Updated dependencies [c333145]
- Updated dependencies [80acbc1]
- Updated dependencies [dbdf3c2]
- Updated dependencies [bca8b28]
- Updated dependencies [878a820]
  - @headless-primitives/utils@1.5.0

## 1.3.0

### Minor Changes

- ffba736: **The ES module of each package no longer runs on its own in a browser, and Lit now comes from your install.** `dist/index.js` imports `lit` and the other `@headless-primitives/*` packages instead of containing them. That is why this is a minor release.
  - With a bundler, such as Vite, esbuild or Next, you change nothing. It resolves those imports from `node_modules`: they were already in `dependencies`, so you install nothing new.
  - Without a bundler, `<script type="module" src=".../dist/index.js">` now fails with `Failed to resolve module specifier "@headless-primitives/utils"`. Add an import map, or load `dist/index.umd.cjs` from a `<script>` tag: that file still contains everything.
    - The import map needs an entry for each package you load, for `@headless-primitives/utils`, and for `lit` and `lit/`. If it points to the files as npm publishes them, it also needs the packages that Lit imports: `lit-html`, `lit-html/`, `lit-element/`, `@lit/reactive-element` and `@lit/reactive-element/`.
    - On a CDN, check how it serves `.cjs` files. At the time of this release, jsDelivr sends them as `application/node` with `X-Content-Type-Options: nosniff`, which Chromium refuses to run as a script, and unpkg sends them as `text/javascript`.
  - The version and the build of Lit are now the ones that your app resolves. The version is any that satisfies `^3.3.2`, shared with the rest of your app. Outside a production build, bundlers and test runners select the development build of Lit, which logs `Lit is in dev mode` once. Before, each package carried its own production build.

  Every package can now be imported in Node without a DOM. Before, the import failed with `ReferenceError: HTMLElement is not defined`, so a module that used a package could not load on the server of a framework that renders there. Only importing is supported on the server: the components do not render there, and the elements are registered when the browser loads the package. "Server" means Node: edge and worker runtimes are not covered.
  - An app can now have one copy of Lit and of `utils`, where each package brought its own: the 47 files go from 1,953 kB to 415 kB in total, before minification. For `utils` this holds while all the `@headless-primitives/*` packages of the app come from the same release. Each package depends on one exact version of `utils`, so packages from different releases can bring different copies.
  - `dist/index.umd.cjs` is about 7 kB smaller in most packages. It had part of Lit twice.
  - `require()` of a package also works in Node without a DOM, in Node 22.12 or later and in Node 20 from 20.19. There it loads `dist/index.js`, through the `module-sync` condition of `exports`, and returns the same classes as `import`. Node 22.12, and 23.0 to 23.4, print an `ExperimentalWarning` when they do; 23.5 does not. The other versions (20.18 and earlier, 21, and 22.0 to 22.11) and the runtimes that cannot `require` an ES module still get `dist/index.umd.cjs`, which needs a DOM.
  - If React hydrates `<hp-*>` markup that the server rendered, as in Next, import the packages inside `useEffect`. The effect covers the hydration of its own component, not of boundaries that stream in later: for those, see the server rendering section of the quick start guide. A static import registers the elements before the hydration, and in development React then reports that the attributes they add do not match the HTML of the server.

### Patch Changes

- 57c4b5a: Every package now loads with `require()`, and TypeScript finds its types there.
  - 25 packages had no `require` entry in `exports`, so `require("@headless-primitives/select")` failed with `ERR_PACKAGE_PATH_NOT_EXPORTED`. All of them now have one, as `@headless-primitives/dialog` already did. This matters for bundlers and test runners that load packages with `require`. A runtime that does not read the `module-sync` condition gets `dist/index.umd.cjs`, which needs a DOM. Node 22.12 or later, and Node 20 from 20.19, gets the ES module and needs none.
  - CommonJS code in TypeScript now gets types. Each package publishes CommonJS declarations (`dist/*.d.cts`) for the `require` condition. Before, `require` was typed as `any`, and in `stepper`, `tabs` and `utils` it did not compile with `moduleResolution: "node16"`.
  - **CommonJS projects that use `moduleResolution` `node16` or `nodenext` on TypeScript older than 5.3 stop compiling.** This is a project that TypeScript compiles to CommonJS with one of those two settings, whether its code says `require` or `import`. The new declarations use an import attribute that those versions cannot parse, so they report `error TS1005` in `utils/dist/headless-element.d.cts`, and `skipLibCheck` does not hide it. Update TypeScript to 5.3 or later. CommonJS projects with the classic `moduleResolution: "node"` keep compiling.
  - ES module projects are not affected, on any TypeScript version: `import` resolves the same files as before.

- Updated dependencies [fb71b57]
- Updated dependencies [581bd5b]
- Updated dependencies [ffba736]
- Updated dependencies [ffba736]
- Updated dependencies [57c4b5a]
- Updated dependencies [09057d1]
  - @headless-primitives/utils@1.4.0

## 1.2.1

### Patch Changes

- Publish the current build. The previous version was published by mistake with the build of the version before it, so it had none of the changes that its changelog lists. This version has them.
- Updated dependencies
  - @headless-primitives/utils@1.3.1

## 1.2.0

### Minor Changes

- b8ebd82: Restore the default state when a number property is cleared the way React and Vue do it. React assigns `null` or `undefined`. Vue assigns `0` and then removes the attribute. For a property whose default is not 0, only that removal tells the `0` of Vue from a real one, so some attributes now follow their property. This changes what the attributes do.

  `hp-progress`
  - `value` is indeterminate with `""`, `NaN` or text that is not a number, and `min` and `max` go back to 0 and 100. Before, `aria-valuenow=""`, `aria-valuemax=""` or `"NaN"` were written. Numbers given as text, such as `value="30"` in JSX, are now numbers.
  - With Vue, a `value` or `max` binding that becomes `null` or `undefined` now restores the default. Before, it left the bar determinate at 0, or with `aria-valuemax="0"`.
  - The `value` and `max` attributes now follow their properties. Assigning the property writes the attribute: `progress.value = 30` writes `value="30"`. Clearing the property removes the attribute, also one that the author wrote in the markup.
  - Removing the `value` or `max` attribute now resets a value that was assigned only from code. After `progress.value = 30`, `progress.removeAttribute("value")` leaves the bar indeterminate; before, there was no attribute to remove and the value stayed at 30. In the same way, `progress.max = 80` and then `progress.removeAttribute("max")` gives 100, where it gave 80.
  - An infinite `value` is the end of the range: `Infinity` is a complete bar with `aria-valuenow` equal to `max`, and `-Infinity` an empty one with `aria-valuenow` equal to `min`. Before, `aria-valuenow="Infinity"` was written. The property still reads `Infinity`, and the `value` attribute is `value="Infinity"`. An infinite `min` or `max` is the default, 0 or 100; before, it was written to `aria-valuemin` or `aria-valuemax`.

  `hp-slider`
  - `value`, `min`, `max` and `step` go back to their defaults (0, 0, 100 and 1) with `""`, `NaN` or text that is not a number. Before, `aria-valuemax="0"` or `"NaN"` were written. A `step` that is not above 0 is now 1; before, it was 0.001.
  - With Vue, a `max` binding that becomes `null` or `undefined` now restores 100. Before, it left `max` and the value at 0.
  - The `max` attribute now follows its property. Assigning the property writes the attribute: `slider.max = 80` writes `max="80"`. Clearing the property removes the attribute, also one that the author wrote in the markup.
  - Removing the `max` attribute now resets a `max` that was assigned only from code. After `slider.max = 80`, `slider.removeAttribute("max")` gives 100; before, there was no attribute to remove and `max` stayed at 80.
  - `value` now remembers the value that was assigned. It is still kept inside the range, but a range that leaves the value out no longer loses it: the value comes back when the range holds it again. So `value` can be assigned before `max`, the order in which a framework assigns them when they are written that way. Before, `value = 80` and then `max = 60` and `max = 100` gave 60; now it gives 80. A value that the user chooses with the pointer or the keyboard takes the place of the remembered one, so the value that `hp-change` reports is the one that stays.
  - An infinite `value` is the end of the range, as before: `Infinity` is `max` and `-Infinity` is `min`. Like any value that was assigned it is remembered, so it stays at the end of a range that changes. An infinite `min`, `max` or `step` is the default (0, 100 or 1); before, it was written to `aria-valuemin` or `aria-valuemax`, or used as the step.

### Patch Changes

- Updated dependencies [7b84c32]
- Updated dependencies [65d8c34]
- Updated dependencies [65d8c34]
- Updated dependencies [b859c96]
- Updated dependencies [5fece64]
  - @headless-primitives/utils@1.3.0

## 1.1.2

### Patch Changes

- d51941f: Keep an `hp-slider` drag on the pointer that started it, and end the drag when the slider is disabled.
  - The moves, releases and cancels of any other pointer are ignored. Before, a second finger anywhere on the page, or a touch during a mouse drag, moved the value, and lifting it ended the drag with `hp-change`.
  - Another pointer that presses the slider during a drag is ignored too: it does not move the value or take the drag over.
  - Setting `disabled` during a drag, as a property or as an attribute, ends the drag: the pointer capture is released and the `document` listeners are removed. This also holds when a listener of the slider's own `hp-input` disables it, on the press or on a move. Before, the release emitted `hp-change` from the disabled slider, and enabling the slider before the release resumed the drag with no new press.
  - The value the drag reached is committed with one `hp-change`, emitted when `disabled` is set and not on the later release. The slider emits it before it applies the change: in the listener `slider.disabled` is still `false` and `aria-disabled` is not set yet. When the slider is disabled through the attribute, `hasAttribute("disabled")` is already `true` in that listener.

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

- e7718bf: Publish the TypeScript declarations that `types` points to. They were missing from the package. The declarations are for ES modules; CommonJS consumers keep getting `any`.
- 97018eb: `hp-slider` ends a drag that is released over an `<iframe>`. Before, the release was lost: `hp-change` was not emitted and the slider kept following the mouse with no button pressed. The thumb now captures the pointer during a drag, and the drag also ends if that capture is lost.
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
