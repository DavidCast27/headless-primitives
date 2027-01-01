# @headless-primitives/context-menu

## 1.4.0

### Minor Changes

- 4785e82: `hp-context-menu` now closes through the order that all the open layers of a page share. Its elements, attributes, events and methods are the same.

  **What you may have to change**
  - **`toggle()` leaves the menu closed in the click whose press closed it.** A button outside that calls it now opens the menu with one click and closes it with the next. Before, that click always opened it again. If you had code of your own for that case, remove it. `openMenu()` and `open = true` still open it in that click, so a page that keeps its own state and sets `open` still finds the menu open again: use `toggle()`.
  - **A click outside with no press before it closes the menu**: `element.click()`, or the click of a screen reader. Before, only a press did. The focus goes back to where it was before the menu opened, if it was in the menu. A test that clicks outside that way and expects an open menu has to change.
  - **The Escape that closes the menu now reaches your page, already cancelled.** Before, with the focus in the menu, the menu stopped it. If a `keydown` handler of yours, around the menu, on `document` or on `window`, closes something with Escape, make it ignore a key with `event.defaultPrevented`. The menu closes when the key reaches `window`, so these handlers still find it open.
  - **`stopPropagation()` on that key, above the menu, now keeps the menu open.** This includes a handler of a React app mounted on `document`. Do not stop the key, or call `close()` there.
  - **Setting `disabled` closes the open menu**, and emits `hp-close` once. Before, the menu stayed open and its items still worked.
  - **With the focus outside `<hp-context-menu>`, your page does not get the Escape that closes the menu.** Before, it got it. With the focus in the trigger area, it still does.

  **Fixed**
  - One Escape closes only what opened last. With an `hp-popover` that opened after the menu, or a menu inside the menu, the first key closes that one and the next one the menu.
  - An Escape that an element inside has cancelled does not close the menu.
  - A menu opened in a `pointerdown` handler of your page stays open. Before, the focus that the press takes to the button closed it.
  - A menu that closes also closes the layers that are open inside it. Before, an inner menu stayed open, and it was there again the next time.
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

- fb71b57: `hp-context-menu` inside a scroll container no longer closes when the keyboard moves through its items, or as soon as it opens. The panel now stays in the visible part of the container, and focus on an item scrolls only the panel. Update both packages.

  **Position**
  - The panel opens on the other side of the pointer when it does not fit in the container, and not only when it does not fit in the window. An ancestor counts when its `overflow` is not `visible`, or when it has `contain: paint` or `content-visibility: auto`.
  - When it fits on neither side, it moves away from the pointer as far as it needs. Before, it went out of view. This also applies to a menu opened from code, which could open outside the container.
  - The panel no longer goes under the scrollbars of the window.
  - None of this applies inside an ancestor that has a `clip-path`, or that is scaled, zoomed, rotated or skewed. The menu behaves as before there. An ancestor that is only translated in 2D is fine.

  **Size**
  - The panel is as wide as its content needs, up to the visible width. Before, its automatic width depended on its position, so near an edge the labels wrapped in a panel as narrow as its `min-width`, and in a narrow window the panel could move in every frame. Set a `max-width` if your labels can be long. A fixed `width` of yours applies as before; `stretch` and `fit-content` now count the whole window as the available room.
  - A panel that is larger than the visible part has an inline `max-height` or `max-width` while it is open. It needs `overflow-y: auto` to reach every item, which `base.css` has. If you wrote your own styles for the panel, add it.
  - While it is open, the panel also has an inline `margin-right` and `right`. Your own inline values come back when it closes, after its exit animation, except an inline `margin` written with `var()` or `!important`.

  **Closing**
  - `scroll-padding`, `scroll-margin` and `scroll-behavior: smooth` on the container no longer make the menu close on focus, also when the focused item is removed and another one takes over. Those of the panel and its items still leave room for a sticky label or footer.
  - A scroll by the user or from a script, and a resize of the window, still close it.
  - It also closes, as before, when the panel cannot show the focused item: for example, without `overflow-y: auto`.
  - A context menu nested in the content of another one no longer closes both when it opens where the outer panel clips it.

  `MenuController` has a new option, `keepVisible`, that turns this on, and a new method, `focusItem()`. It is off by default: `hp-dropdown-menu` and `hp-menubar` place their panels as before.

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

- e4301ce: `hp-context-menu` now uses `MenuController`, the menu engine that `hp-menubar` uses. Elements, attributes, properties, methods and event names are the same. These changes are visible:

  **Focus and highlight**
  - The highlighted item has real focus, and `aria-activedescendant` is no longer set. `hp-context-menu-content` only has focus when no item can have it, or after a press on a label.
  - Items keep `tabindex="-1"` while the menu is open. Before, one of them had `0`.
  - The item under the pointer is highlighted, except while a text field in the panel has focus. No item is highlighted while focus is on a field, a button or a label outside the items.
  - `data-highlighted` is removed before `hp-select` is emitted, and not after.
  - After the highlighted item is disabled, ArrowDown goes to the first item and not to the next one.

  **Keyboard**
  - Typing moves to the next item whose text starts with the typed characters.
  - In a text field inside the panel, all keys work as in any field, except Escape and Tab and, in a single-line one, ArrowUp and ArrowDown without Shift. Before, Space, Home, End, ArrowLeft and ArrowRight did not reach the field, and Enter selected the highlighted item; now Enter selects nothing there.
  - Space and Enter press a button inside the panel. Before, they selected the highlighted item.
  - The menu ignores the keys of an input method that is composing text, so Escape cancels the composition and does not close the menu.
  - ArrowLeft and ArrowRight no longer move through the items. Keys pressed with Control, Alt or Meta are left to the browser.
  - The `keydown` of a key that the menu uses no longer bubbles out of `hp-context-menu-content`. Tab still does.

  **Closing**
  - A press outside closes the menu on `pointerdown` instead of `click`, and a `click()` from code outside no longer closes it.
  - After a press on an empty part of the page, focus stays on the page. After any press outside, the element that had focus before the menu opened gets it for a moment, with its `focus` and `blur` events.
  - A button outside whose `click` calls `toggle()` now opens the menu; before, it opened and closed at once. It cannot close it: the press closes the menu and the click opens it again.
  - The menu closes when focus moves to an element outside it, and when another context menu is opened from code. One that is nested in its content is the exception, and Escape closes only the inner one.

  **Selecting**
  - `item.click()` only selects while the menu is open.
  - An item that its own `click` listener disables is not selected by that click.

  **Events**
  - `hp-highlight` is emitted when the pointer highlights an item, and once when the menu opens. Before, a right click emitted it twice, and `openMenu("last")` also emitted it for the first item.
  - Setting `open` to `true` on an open menu no longer moves the highlight to the first item.
  - A listener of `hp-open` or `hp-highlight` that closes the menu while it opens now always gets `hp-open` and then `hp-close`.

  **Position**
  - The panel opens towards the other side of the pointer when it does not fit in the viewport and fits there. With `dir="rtl"` it opens to the left.
  - The panel is at the exact pointer position also when the root has a border.
  - The menu no longer closes as soon as it opens near an edge of the viewport where the panel fits on the other side of the pointer. It still does when the first item ends up out of view.

  **Fixed**
  - With a context menu nested in the trigger of another one, the outer menu opened the panel of the nested one.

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

- 0c79b18: Give focus back to the element that had it before the right click when `hp-context-menu` closes. Before, a right click on an area that is not focusable left focus on the page after the menu closed, and inside `hp-dialog` a second Escape did not close the dialog.
  - When a click outside the menu lands on a focusable element, focus stays on that element.
  - Focus goes back before `hp-select` and `hp-close` are emitted. A listener that moves focus keeps it, and a dialog opened from a listener gives focus back to the element that had it before the menu.
  - Giving focus back does not scroll the page.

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
