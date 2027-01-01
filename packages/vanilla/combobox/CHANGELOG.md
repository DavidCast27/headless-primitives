# @headless-primitives/combobox

## 1.3.0

### Minor Changes

- dbdf3c2: `hp-combobox` now closes through the order that all the open layers of a page share. Its elements, attributes, events and methods are the same, but the list opens and closes at other moments. Look at these first.

  **What you may have to change**
  - **`Tab` can choose an option.** `Tab` and `Shift+Tab` close the list. If the user reached the highlighted option with the arrows, `Home` or `End`, they also select it and emit `hp-change`, as `hp-select` does. An option that the list highlights by itself, when it opens or while the user types, is not selected. If a listener of `hp-change` or `hp-close` moves the focus to another control, it stays there: that one `Tab` is cancelled and does not reach the elements around the combobox or `document`.
  - **The list closes when the focus leaves the combobox**, also when your code moves it. A list that you open from code while the focus is somewhere else stays open.
  - **`stopPropagation()` on a click outside no longer keeps it open.** Call `openCombobox()` in that click: on an open list it means "stay open".
  - **A click outside closes it one task later**, after all the handlers of that click. A test that checks the state after `click()` has to wait: `await new Promise((resolve) => setTimeout(resolve))`.
  - **An Escape with the focus inside closes it at the end of the event, on `window`.** Listeners of `keydown` on `document` or `window` now find it open. One that calls `stopPropagation()` on `document` keeps it open.
  - **An Escape that something else used no longer closes it.** With the focus outside the combobox, an Escape that closes the list does not reach your page.
  - **A simulated click with a `detail` above 0 and no `pointerdown` before it closes nothing.** Use `element.click()`, or send the `pointerdown` too.
  - **In a `<label>` that contains the combobox, the click that chooses an option is cancelled** (`preventDefault()`). If not, the label would open the list again. A click on a link, a button or a field inside the option is not cancelled.

  **What opens it**
  - A click on the input opens the list also when the input already has the focus, for example after choosing an option or pressing `Escape`. A click with the list open leaves it open.
  - The list no longer opens when the user comes back from another window or tab.
  - It no longer opens when a menu or a modal closes and gives the focus back to the input. `Tab` from one of them to the input opens it, as before.
  - `openCombobox()`, `toggle()` and `open = true` work from the click of a button outside: that click no longer closes the list. If the combobox is the first control of an `hp-dialog`, the list that opens with the dialog stays open.

  **Fixed**
  - One Escape closes only the list, and not the `hp-dialog` or `hp-drawer` around it, wherever the focus is.
  - The keys of an input method, for example in Japanese, are left alone: the Enter that confirms a text no longer selects an option, and the Escape that cancels it no longer closes the list.
  - `disabled` on `hp-combobox` or `hp-combobox-input` closes an open list, and a click on an option never changes the value of a disabled combobox. `select()` still does.
  - A press on the trigger of an `hp-popover` closes the list. A drag that starts outside and ends in the combobox does not.
  - `aria-activedescendant` is removed when the list closes.
  - When the list closes and gives the focus back to the input, the page does not scroll to it.
  - After a press on the text of the list, Escape puts the focus in the input. Before, no element had it.
  - A press on a disabled option leaves the focus in the input. Before, no element had it, or the `hp-dialog` around it did, and the next `Tab` left the list open.
  - A combobox that is removed while it is open no longer computes its position in every frame. One that is moved stays open, as before.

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

- 6cb933c: `hp-select` and `hp-combobox` no longer close as soon as they open near the edge of the viewport or of a scroll container. Before, the scroll that brings the highlighted option into view also reached the page, and the component took it for a scroll by the user.
  - The list stays open when opening it, or moving through its options with the keyboard, scrolls the page or a container of the trigger. In `hp-select`, ArrowDown no longer closes the list and opens it again on each press.
  - In `hp-combobox`, the list also stays open when its filter makes it shorter while the user types and the page scrolls back. When the app removes the options itself and the page scrolls back, the list still closes.
  - A scroll of the page or of a container of the trigger still closes the list, except during the two frames (about 33 ms at 60 Hz) after the highlight moves or, in `hp-combobox`, after the text changes. While an arrow key is held down, one notch of the wheel may therefore not close the list; the first scroll after the key is released, once those two frames are over, does. A `scrollBy()` in the same task as a highlight is ignored too.
  - A resize of the window closes the list at once, as before.
  - The scroll to the highlighted option is now instant, also in a page with `scroll-behavior: smooth`.
  - The list is in its final position before that scroll, so the first option is fully visible when the list opens near the bottom edge.
  - `hp-combobox`: a click outside no longer closes the list when its press began inside the combobox. A press on the input near an edge opens the list, which can scroll the page and move the input from under the pointer before the button is released. This also applies when the pointer is dragged out on purpose, for example to select the text of the input: the list stays open, and the next click outside closes it. When that same click closes a popover around the combobox, the list closes too. So it does in a panel of the app that the click hides at once or marks with `data-state="closed"`, but not in one that fades out without that attribute. A click from the keyboard or from code outside still closes it.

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

- 2d20b21: `hp-combobox`: `close()` no longer opens the list again. Before, with focus anywhere but in the input, it closed the list and moved focus to the input, and the input opened the list again: the events were `hp-close` and then `hp-open`. With focus outside the input, the same happened with Escape, and when the page was scrolled or the window resized.
  - `close()` now returns focus to the input only when focus is inside the combobox: in the input, or in another control that you placed inside it, such as a clear button. When focus is anywhere else on the page it stays there, so a call from code does not take focus from another control.
  - `select(value)` no longer moves focus to the input when focus is outside the combobox. Before, it always did. To keep the old result, focus the input first: `combobox.querySelector("input").focus()` and then `select(value)`. A list that was closed opens on that focus and closes on the selection, so `hp-open` and `hp-close` are emitted.
  - A click on an option still returns focus to the input.
  - When the component returns focus to the input, it does so before `hp-change` and `hp-close`. If a listener of `hp-close` moves focus, it stays where the listener left it. If a listener of `hp-change` moves focus, it stays there only when that is outside the combobox: the list closes after `hp-change`, and that returns focus to the input from any other control inside the combobox. Before, the component took focus back in every case.
  - `close()` on a list that is already closed no longer opens it.
  - The input still opens the list when it takes focus, with the mouse or with the keyboard.

- Updated dependencies [7b84c32]
- Updated dependencies [65d8c34]
- Updated dependencies [65d8c34]
- Updated dependencies [b859c96]
- Updated dependencies [5fece64]
  - @headless-primitives/utils@1.3.0

## 1.1.2

### Patch Changes

- ac0af5f: Mark the highlighted item of `hp-select`, `hp-combobox`, `hp-dropdown-menu` and `hp-context-menu` with `data-highlighted`, and make it visible. Before, the item that the arrow keys reach was only named by `aria-activedescendant` on the trigger, the input or the content: it had no attribute and no focus, so it looked like every other item and no selector could style it.
  - The attribute is on the item that `aria-activedescendant` names while the list or the menu is open, and on no item while it is closed. It moves with the highlight, and leaves an item that is removed (in `hp-combobox`, at its next update: a key that filters, an open or a close).
  - `base.css` draws the focus ring on `hp-select-item[data-highlighted]` and `hp-combobox-option[data-highlighted]`, and adds it to the background that `hp-dropdown-menu-item[data-highlighted]` and `hp-context-menu-item[data-highlighted]` already had. Those two rules never matched before, because nothing set the attribute.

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
