# @headless-primitives/carousel

## 1.3.0

### Minor Changes

- 50efdad: `autoplay` now waits while the user is on the carousel and respects reduced motion. Before, the slide kept changing with the pointer or the focus on it, and a focused link in a slide lost the focus when its slide was hidden.

  If your page already uses `autoplay`, this changes without any change in your code:
  - The rotation is held while the pointer or the focus is on the carousel, also after a click on one of its controls. It goes on, with a full interval, when both leave.
  - With `prefers-reduced-motion: reduce`, `autoplay` does not start the rotation. A call to `start()` still does.
  - `stop()` and `start()` say whether the rotation is wanted. A stopped carousel stays stopped when the pointer leaves, and a call to `start()` while the rotation is held takes effect when the hold ends.
  - What was last asked for also survives a move in the page, or a removal and a new insertion. Before, `autoplay` started again after `stop()`, and a carousel started with `start()` and without `autoplay` stopped. Now the first stays stopped and the second keeps running: call `stop()` if you do not want that.
  - Without `loop`, the rotation ends on the last slide. It goes on if the user goes back, if `loop` is turned on or if slides are added.
  - `aria-live` on `hp-carousel-content` is `off` while the slides change on their own, and `polite` the rest of the time.

  The page still needs a visible control to pause the rotation. The docs page has an example with a button that calls `stop()` and `start()`. Place it outside `hp-carousel`: inside, its own focus would hold the rotation.

### Patch Changes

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

## 1.2.0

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

- ef074d7: Fix the state of the dots, nested carousels and reconnection in `hp-carousel`.
  - A dot is active when its `index` equals `activeIndex`. Before, the active dot was the one at that position among the dots, so a single dot, dots in another order or fewer dots than slides were marked wrong. A dot also follows its `index` when it changes.
  - A carousel inside a slide of another carousel keeps its own slides, dots and keys. Before, the outer carousel counted the slides of the nested one, wrote `data-state` on them and pressed its dots, and an arrow key pressed in the nested carousel moved both.
  - After the carousel or one of its parts is moved or removed and added again, as a framework does when it reorders nodes, a click or a key press moves one slide and emits `hp-change` once. Before, every connection added the listeners again.
  - A slide or dot that is added or moved gets the state that matches `activeIndex` on the next frame, and a part that is moved keeps its state until then. Before, it was reset to inactive and stayed so until the next change of slide.

- afe6c20: Make `goTo()` and `activeIndex` of `hp-carousel` accept only the index of a slide. A string, `null`, `true`, a fraction or a number out of range used to be stored as it came: no slide was active, no dot was pressed, `hp-change` reported the bad value and `next()` stopped working.

  A numeric string such as `"1"`, as read from `dataset` or from an input, is now converted to a number. Any other value that is not an integer between `0` and the last slide is ignored: nothing changes and no event is emitted.

  An index assigned to `activeIndex` before the slides exist is still kept and shown when they arrive, as frameworks need. If it names none of the slides that arrive, the carousel goes back to the first slide and emits `hp-change` with `0`.

  `hp-change` is no longer emitted when the index does not change, for example `goTo(0)` on the first slide, or `next()` with `loop` on a carousel of one slide.

  A value assigned to `activeIndex` before the element is defined is now applied when it is. It used to stay on the element as it came, and the carousel stopped following `next()` and `previous()`.

- 334437b: Stop the six carousel elements (`hp-carousel`, `hp-carousel-content`, `hp-carousel-item`, `hp-carousel-previous`, `hp-carousel-next` and `hp-carousel-dot`) from adding a `<slot>` element to their own children after their first update. The elements render in the light DOM, where that `<slot>` projected nothing.

  Inside the shadow root of your own component, the added `<slot>` was a real slot: the first one took the children of your host, which showed inside the first slide instead of in your own `<slot>`.

  `:last-child`, `:only-child`, `:empty` and `lastElementChild` now give the same result before and after the first update: the last slide is the last child of `hp-carousel-content`, and a dot without content matches `:empty`.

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

- f9f6067: Keep the automatic `aria-label` of `hp-carousel-dot` ("Go to slide N") in step with `index` when it changes after mount, as a property or as an attribute. A numeric string assigned as a property, as Vue and React do, is read as a number. An `aria-label` written by the author is no longer replaced, not even when the dot connects, and the automatic label returns when the author removes theirs.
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
