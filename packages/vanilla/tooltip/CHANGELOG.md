# @headless-primitives/tooltip

## 1.3.0

### Minor Changes

- c333145: Only the focus of the keyboard shows `hp-tooltip`, the pointer can move onto its text, and it closes through the order that all the open layers of a page share. The elements, attributes, delays, methods and events are the same. Look at these first.

  **What you may have to change**
  - **A click or a tap on a button no longer shows the tooltip at once.** It shows by hover, after `show-delay`. The focus shows it only when it matches `:focus-visible`, as in `hp-hover-card`: a dialog that closes with the mouse and gives the focus back leaves the tooltip closed. With a native `<dialog>`, Safari matches it also after the mouse, so there the tooltip shows. Browsers match it on a text field and on a native `<select>` after a click too, so there nothing changes. In a test, `element.focus()` shows it, and a `focus` event that you send to an element without the focus does not.
  - **The tooltip stays while the pointer is on its text**, until the pointer leaves it (WCAG 1.4.13). Take `pointer-events: none` out of your CSS for the content, and cover the space between the two, if there is one, with a `::before` of the content.
  - **The tooltip can take a click meant for what it is over.** In a vertical list of buttons, the tooltip of the lower one can stay under a pointer that moves up to the next button, and the click goes to its text. Place it at the side there. Over its own trigger, the click gets to the trigger. Inside a `<label>`, a click on the text does not activate the control.
  - **One Escape closes the tooltip and what opened after it**, such as the menu of the button that it describes. Before, the first Escape closed only the tooltip. A dialog, a drawer or a popover around the tooltip still needs another one.
  - **When something around the tooltip closes, such as an `hp-popover`, the tooltip closes at once** and emits `hp-close`. Before, it waited for the pointer or the focus to leave.
  - A `disabled` attribute set on a visible `<hp-tooltip>`, which has no such property, closes it. The one of `<hp-tooltip-trigger>` works as before.

  **Fixed**
  - It no longer closes and opens again and again while the pointer moves over a trigger that the tooltip covers, and a click there gets to the trigger. This needs the `base.css` of this release.
  - Moved, or removed and added again, while it is visible, it comes back closed and the first hover, focus or `show()` shows it. Before, the first one did nothing, and an `hp-close` came later. As before, the move itself emits nothing.
  - Content that arrives or is replaced while the tooltip is visible is visible too. Content that is replaced under the pointer stays open if the new one is under it too, also in Safari, which reports that only when the pointer moves.
  - Another window that takes the focus and gives it back neither hides nor shows it.
  - The Escape that cancels a text in composition no longer closes it in Safari.
  - Inside an element with `inert`, it closes with Escape and leaves the key to your page: when your page opens a modal of its own and sets `inert` on the rest, the key is for that modal.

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

- e829fff: `hp-tooltip`: a control inside `hp-tooltip-trigger`, such as a button or a link, is now the element that the tooltip describes, and the only tab stop.
  - `hp-tooltip-trigger` no longer gets `tabindex="0"` while it wraps a control that the keyboard reaches, so Tab stops once, on that control. Before, it stopped on the trigger and then on the button. A trigger without such a control gets `tabindex="0"` as before. That includes a trigger around a control that is disabled (also by a `<fieldset disabled>`), has `hidden` or `inert`, is not rendered, or has `tabindex="-1"` and is not an item of a composite widget such as `hp-toolbar`. A `tabindex` that you write on the trigger, or remove from it, is kept. A control inside a shadow root is not seen: write `tabindex="-1"` on the trigger for a single tab stop.
  - `aria-describedby` moves from the trigger to the control: it is now set on every control that the trigger wraps. It is set on the trigger when the trigger wraps no control or is a tab stop itself. Before, it was always set on the trigger, so the button with focus had no description. Elements inside a menu, a listbox, a dialog or a popover nested in the trigger do not get it. The id of the content is added to the value that the attribute already has, and only that id is removed when the tooltip hides or leaves the document. Before, the attribute was overwritten and then removed.

  What to check in your code:
  - CSS or tests that read `aria-describedby` on `hp-tooltip-trigger` must read it on the control inside the trigger.
  - `hp-tooltip-trigger:focus-visible` no longer matches when the trigger wraps a control, because focus no longer stops on the trigger. Style the control, or use `hp-tooltip-trigger:focus-within`.
  - An `hp-dialog` whose first focusable element was such a trigger now puts its initial focus on the control inside it. The same holds for any container that moves focus to its first focusable element.

- Updated dependencies [7b84c32]
- Updated dependencies [65d8c34]
- Updated dependencies [65d8c34]
- Updated dependencies [b859c96]
- Updated dependencies [5fece64]
  - @headless-primitives/utils@1.3.0

## 1.1.2

### Patch Changes

- 953fad1: A closed `hp-tooltip-content` no longer makes the page or a scroll container scroll, and neither does a closed `hp-hover-card-content` inside a transformed ancestor, such as an open dialog. `base.css` hid them with `visibility: hidden`, which keeps their box in the scrollable area. A new animation, `hp-collapse`, now scales the closed box to 0 when the exit ends. The position of the panels and their opening and closing animations do not change.

  `hp-tooltip-content` has the attribute `data-hp-unopened` until it is shown for the first time, so that `base.css` does not wait for an exit animation when the page loads.

  If you style these two panels:
  - An `animation` of your own that wins over `base.css` in the closed state, `none` included, replaces the collapse, and the closed panel adds scroll as before. Add `hp-collapse 1ms <duration of your exit> forwards` at the end of its list.
  - `hp-collapse` fires `animationend`, which bubbles, when the page loads and after each close. If you listen for `animationend` on the panel or an ancestor, check `event.animationName`.
  - A `scale` of your own on the open panel applies at once: a `transition` no longer animates it from the closed state. Use `@keyframes` or `transform`.

- 8cc4d9d: `Escape` now closes a visible `hp-tooltip`, whether it was shown by hover or by focus. Focus does not move. Before, the key did nothing to the tooltip, so there was no way to dismiss it without moving the pointer or the focus.

  While a tooltip is visible it uses the key: the `keydown` event is cancelled and does not reach other listeners. Inside an `hp-dialog`, `hp-drawer` or `hp-popover`, the first `Escape` closes only the tooltip and the next one closes the container. The same goes for a tooltip around the trigger of an `hp-dropdown-menu`, `hp-popover` or `hp-select`: if the tooltip is still visible with the menu open, because the pointer has not moved since the click, the first `Escape` closes the tooltip and the second one closes the menu. Before, one press closed the menu. A `keydown` listener of the page sees the `Escape` that closes a tooltip only if it listens in the capture phase on `window` or `document`.

  If the trigger is no longer rendered when the key is pressed, for example because its container was closed while the tooltip was open, the tooltip is reset and the key is left to the page.

- dd66eec: `hp-tooltip` now shows when an element inside `hp-tooltip-trigger` gets focus, such as the native button that the trigger wraps, and hides when focus leaves the trigger. Before, only focus on the trigger itself counted: the tooltip closed when focus moved on to the button, and with `tabindex="-1"` on the trigger it never showed from the keyboard.

  Focus that moves between the trigger and the elements inside it changes nothing: an open tooltip stays open, with no `hp-close` and `hp-open`, and one that was hidden meanwhile stays hidden until focus leaves the trigger and comes back. Any focus that enters the trigger counts, as it already did for the trigger itself: by `Tab`, by `focus()` or by a click that focuses the button. A disabled trigger still does not show the tooltip.

  The trigger is still a tab stop of its own, and `aria-describedby` is still set on the trigger, not on the element inside it.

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

- be6ca2f: A trigger that is disabled on its own no longer opens or toggles its component. Before, `hp-dialog`, `hp-alert-dialog`, `hp-drawer`, `hp-popover`, `hp-select`, `hp-dropdown-menu` and `hp-collapsible` still opened from a click on their disabled trigger, and from Enter or Space on a native button inside it: the root listened for the click and checked, at most, its own `disabled`.

  While a trigger has `disabled`, as an attribute or as a property:
  - A click on it or on an element inside it, Enter, Space, and the arrow keys of the select and dropdown menu triggers do nothing. The trigger does not cancel or stop these events, so a `<label>`, a form or a listener of the page still gets them.
  - `hp-tooltip` is not shown when the pointer enters its trigger or the trigger gets focus. Before, a disabled trigger still showed its tooltip. `hp-navigation-menu` does not open from a hover that started before its trigger was disabled.
  - `hp-popover-trigger` and `hp-tooltip-trigger` have `aria-disabled="true"`. They had no `aria-disabled` before. `hp-select-trigger` and `hp-dropdown-menu-trigger` write it themselves, so they have it before their root is ready and `hp-toolbar` no longer takes them as items.
  - `hp-select-trigger`, `hp-dropdown-menu-trigger`, `hp-popover-trigger`, `hp-tooltip-trigger` and `hp-navigation-menu-trigger` with `disabled` and `tabindex` in the markup leave the tab sequence, and get that `tabindex` back when they are enabled. Before, they kept it and stayed focusable.

  `hp-collapsible-trigger` keeps its own `disabled`. Before, `hp-collapsible` wrote its own state over it, so a trigger disabled on its own was enabled again the next time the collapsible updated. Now the trigger is disabled while it or its collapsible is, and enabling one of them leaves the other as it was. With `disabled` on both the collapsible and its trigger, enabling only the collapsible used to enable the trigger, and now it does not: if you set `disabled` on both, enable both.

  `hp-collapsible` applies its `disabled` to each of its triggers, and no longer to the trigger of a collapsible nested in its content. Before, it reached only the first trigger inside it, so it could enable the trigger of a disabled nested collapsible.

  What stays as before:
  - The public methods and the `open` property still open a component whose trigger is disabled. Only the root's own `disabled` limits them, as before.
  - A component that is open stays open when its trigger is disabled. It can still be closed in every other way.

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
- f049030: Keep the `tabindex` that the page sets on `hp-dialog-trigger`, `hp-alert-dialog-trigger`, `hp-drawer-trigger`, `hp-collapsible-trigger` and `hp-accordion-trigger`. Before, each of them replaced it with `0` every time it was connected. For example, `tabindex="-1"` on a trigger that wraps a native button did not remove the second tab stop. A trigger without `tabindex` still gets `tabindex="0"`.

  Inside `hp-toolbar`:
  - One of these five triggers that is moved within the toolbar keeps the `tabindex` that the toolbar wrote, so the move no longer adds a second tab stop. A trigger that is removed and inserted again later still adds one until an item gets focus, as before.
  - A trigger that leaves a toolbar gets back the `tabindex` it would have outside: the one of the page, or `0` if there was none. This now also holds for a trigger that was enabled inside the toolbar. `hp-navigation-menu-trigger`, and the select, dropdown menu, popover and tooltip triggers when they had `role="button"` or `role="combobox"`, kept the `-1` that they got there.

  With `hp-toolbar`, all this needs the `@headless-primitives/toolbar` of this release: with an older one, a trigger that leaves the toolbar can keep `-1`.

  What stays as before:
  - A trigger taken out of an `hp-toolbar` that is itself no longer in the document, and a copy made with `cloneNode`, keep the `-1`, as every other toolbar item does.
  - A trigger gets `0` in place of the `tabindex` of the page when it leaves as the tab stop of the toolbar, and when it leaves while it is disabled. So does one of the five triggers above that has `disabled`, `role` and `tabindex` in the markup, when it is defined before `hp-toolbar` or inserted into a toolbar that is already there.
  - A trigger whose `tabindex` was removed gets `0` the next time it is connected.

  `@headless-primitives/utils` adds the internal `takeTabindexOutsideToolbar()`, which `hp-toolbar` uses to read that value. The other trigger packages change only because they bundle `syncTriggerTabindex()`.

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
