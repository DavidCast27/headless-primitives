# @headless-primitives/dropdown-menu

## 1.4.0

### Minor Changes

- 4785e82: `hp-dropdown-menu` now closes through the order that all the open layers of a page share. Its elements, attributes, events and methods are the same.

  **What you may have to change**
  - **`toggle()` leaves the menu closed in the click whose press closed it.** A button outside that calls it now opens the menu with one click and closes it with the next. Before, that click always opened it again. If you had code of your own for that case, remove it. `openMenu()` and `open = true` still open it in that click, so a page that keeps its own state and sets `open` still finds the menu open again: use `toggle()`.
  - **A click outside with no press before it closes the menu**: `element.click()`, or the click of a screen reader. Before, only a press did. The focus goes to the trigger if it was in the menu. A test that clicks outside that way and expects an open menu has to change.
  - **The Escape that closes the menu now reaches your page, already cancelled.** Before, with the focus in the menu, the menu stopped it. If a `keydown` handler of yours, around the menu, on `document` or on `window`, closes something with Escape, make it ignore a key with `event.defaultPrevented`. The menu closes when the key reaches `window`, so these handlers still find it open.
  - **`stopPropagation()` on that key, above the menu, now keeps the menu open.** This includes a handler of a React app mounted on `document`. Do not stop the key, or call `close()` there.
  - **When a handler of `hp-select` moves the focus or opens a dialog, `hp-close` now comes after all the handlers of `hp-select`.** Before, it came in the middle, before the later ones.
  - **Setting `disabled` closes the open menu**, and emits `hp-close` once. Before, the menu stayed open and its items still worked.
  - **With the focus in an element outside, Escape closes the menu and leaves the focus there.** Before, it went to the trigger. With the focus outside `<hp-dropdown-menu>`, your page does not get that key.

  **Fixed**
  - One Escape closes only what opened last. With an `hp-popover` that opened after the menu, or a menu inside the menu, the first key closes that one and the next one the menu.
  - An Escape that an element inside has cancelled does not close the menu.
  - A menu opened in a `pointerdown` handler of your page stays open. Before, the focus that the press takes to the button closed it.
  - A menu that closes also closes the layers that are open inside it.
  - `Tab` with Option, which Safari uses to reach every control, closes the menu.
  - When your page opens a modal of its own and sets `inert` on the rest, the Escape is for that modal.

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

- 7b84c32: `hp-dropdown-menu` now runs on `MenuController`, the menu engine of `hp-menubar`. Elements, attributes, properties, methods and event names are the same. What changes:

  **Focus**
  - The items get real focus. `aria-activedescendant` is no longer set on the trigger, and no item is a tab stop.
  - The item under the pointer is highlighted and focused, and emits `hp-highlight`, except while the user is in a text field of the menu.
  - `openMenu("last")` and ArrowUp emit `hp-highlight` only for the last item. Before, they also emitted it for the first one.
  - `open = true` on an open menu no longer goes back to the first item.
  - A menu with `open` in the markup does not take focus or highlight an item when the page loads.
  - Focus is on the trigger when `hp-select` and `hp-close` are emitted, and stays where a handler moves it. Before, the trigger took it back.

  **Keyboard**
  - Typing the start of an item moves to it.
  - ArrowLeft and ArrowRight no longer move between items.
  - The keys now work after `openMenu()` from code and after a press on a label. If the content is rendered later, they work only when focus is still on the trigger by then.
  - When the focused item becomes disabled, ArrowDown goes to the first item and ArrowUp to the last.
  - The keys that open the menu, and Escape in an open menu, no longer reach listeners around the menu. Escape in a nested menu closes only that one.
  - A text field inside the menu keeps the keys that edit it. Enter no longer selects the highlighted item there, and Space can be typed. ArrowDown and ArrowUp still move from a single-line field to the items, but not with Shift or while an input method composes text.

  **Closing**
  - A press outside closes the menu on `pointerdown` instead of `click`, and focus does not go back to the trigger.
  - The menu also closes when focus moves out of it.
  - A button outside that calls `toggle()` on click now opens the menu. Before, the same click closed it at once. A second click closes it and opens it again, also when the handler stops the propagation of the click, which used to close it. Use the trigger, or `openMenu()`.
  - The scroll that brings an item into view no longer closes the menu, except in a page with `scroll-behavior: smooth`.

  **Items**
  - A click from code on an item of a closed menu does nothing. Before, it emitted `hp-select`.
  - An item whose own `click` listener sets `aria-disabled="true"` is no longer selected by that click.

  **Position**
  - The panel is 4px from the trigger instead of 6px. It moves to the other side when it does not fit, and is aligned to the right edge of the trigger in right-to-left pages.

### Patch Changes

- Updated dependencies [7b84c32]
- Updated dependencies [65d8c34]
- Updated dependencies [65d8c34]
- Updated dependencies [b859c96]
- Updated dependencies [5fece64]
  - @headless-primitives/utils@1.3.0

## 1.1.2

### Patch Changes

- f4a2ba4: Make the trigger of `hp-popover`, `hp-select`, `hp-dropdown-menu` and `hp-context-menu` work when it connects after the root. With the element definitions loaded before the markup, for example from a `<script>` in `<head>`, or with the root appended to the document before its children, the trigger never opened the component, by pointer or by keyboard, and the keys of the content did nothing. The trigger and the content now report to the root when they connect and when they leave it: one that replaces the first is followed, and one that moves to another root stops acting on the root it left.

  `hp-popover-content` is no longer shown as plain content in those cases, nor before its definition loads: `base.css` hides it until it is defined, as it does for `hp-hover-card-content`. A page that loads `base.css` and never loads the popover therefore never shows that content. A popover with content and no `hp-popover-trigger` now has its content hidden until `open()` or `toggle()` is called. A trigger or a content that arrives while the popover is open takes the open state.

- ac0af5f: Mark the highlighted item of `hp-select`, `hp-combobox`, `hp-dropdown-menu` and `hp-context-menu` with `data-highlighted`, and make it visible. Before, the item that the arrow keys reach was only named by `aria-activedescendant` on the trigger, the input or the content: it had no attribute and no focus, so it looked like every other item and no selector could style it.
  - The attribute is on the item that `aria-activedescendant` names while the list or the menu is open, and on no item while it is closed. It moves with the highlight, and leaves an item that is removed (in `hp-combobox`, at its next update: a key that filters, an open or a close).
  - `base.css` draws the focus ring on `hp-select-item[data-highlighted]` and `hp-combobox-option[data-highlighted]`, and adds it to the background that `hp-dropdown-menu-item[data-highlighted]` and `hp-context-menu-item[data-highlighted]` already had. Those two rules never matched before, because nothing set the attribute.

- 4a47707: Make the keyboard work in an open `hp-dropdown-menu` and `hp-context-menu`. Before, the arrow keys, Home, End, Enter and Space did nothing in a browser once the menu was open, and Tab did not close it, because the menu listened for them on an element that did not have focus.
  - `hp-dropdown-menu`: focus stays on the trigger, as before, and the trigger now passes the keys to the open menu. Enter or Space on the trigger of an open menu chooses the highlighted item instead of opening the menu again.
  - `hp-context-menu`: `hp-context-menu-content` gets `tabindex="-1"` and takes focus while the menu is open, however it was opened. When the menu closes, focus goes back to the element that had it before, also when the menu is closed with `toggle()` or `open = false`.
  - Tab closes the menu and moves to the next element of the page. The items leave the tab order when the menu closes.
  - Enter or Space held down acts once: the press that opens the menu does not choose an item as well, and the press that chooses an item does not open the menu again. Held arrow keys keep moving the highlight.
  - `hp-dropdown-menu`: the keys that the open menu handles on its trigger, except Escape, no longer reach listeners around the menu. Inside `hp-toolbar`, the arrow keys, Home and End therefore move the highlight of the open menu and not the focus of the toolbar. With the menu closed, the toolbar works as before.
  - `hp-context-menu` finds the focused element inside a shadow root, so focus also goes to the content and back there.

- f766e25: Keep `hp-popover`, `hp-select`, `hp-dropdown-menu`, `hp-context-menu` and `hp-combobox` open on a click inside them when they are used in a shadow root. Before, every click inside the open panel counted as a click outside and closed it: a field in a popover could not be used, a click on `hp-combobox-input` opened the list and closed it at once, and a right-click inside an open context menu closed it. A click outside still closes them, both elsewhere in the same shadow root and in the page.

  The components now read where the click happened from the path of the event, so a click on content that is slotted into the panel, or on an element that its own click handler removes from the panel, also counts as a click inside.

  A closed shadow root (`attachShadow({ mode: "closed" })`) around the component still hides the path from the page, and a click inside the panel closes it there as before.

- 044594d: The items of `hp-select` and `hp-dropdown-menu` leave the tab order when the panel closes. Before, the first enabled item kept `tabindex="0"`, so a Tab pressed while the closed panel was still fading out moved focus to that item instead of the next control of the page, and focus was lost when the panel was hidden. The first enabled item gets `tabindex="0"` again when the panel opens.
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
- dc6727e: Make items added after the component is on the page work like the first ones in `hp-select`, `hp-dropdown-menu` and `hp-context-menu`, for example options rendered by React or Vue once a request returns. Before, a click on such an item did nothing.
  - A late item can be chosen by click and with the keyboard, and gets its `role` and ARIA state as soon as it arrives, also while the list is open.
  - `hp-select-value` shows the label of the selected item when that item arrives after the value was set, and `select()` finds late items.
  - A removed item is forgotten: it loses its click listener and can no longer be reached with the keyboard.
  - When the highlighted item leaves an open list, the highlight goes to the item with the same value if the list was rendered again, and otherwise to where it is when the list opens. Items that arrive in an open list with no highlight get one too. A change of the list that moves the highlight is reported with one `hp-highlight`, at most once per task, so a handler that renders the list again in response cannot block the page.
  - A click inside a nested component of the same kind no longer selects an item in the outer one.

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
