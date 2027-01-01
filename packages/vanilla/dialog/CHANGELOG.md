# @headless-primitives/dialog

## 1.4.0

### Minor Changes

- f3e31ff: `hp-dialog` now closes through the order that all the open layers of a page share. Its elements, attributes, events and methods are the same, but it closes at another moment and in more cases. Look at these first.

  **What you may have to change**
  - **A click on the backdrop closes it one task later**, after all the handlers of that click.
    - A test that checks the state after `click()` has to wait: `await new Promise((resolve) => setTimeout(resolve))`.
    - `stopPropagation()` and `stopImmediatePropagation()` in that click no longer keep it open.
    - If a handler of that click moves the focus, the dialog still gives it back to what had it before opening. Move it in `hp-close`.
    - A simulated click with a `detail` above 0 and no `pointerdown` before it closes nothing. Use `element.click()`.
  - **An Escape with the focus inside closes it at the end of the event, on `window`.** Listeners of `keydown` on `document` or `window` now find it open. One that calls `stopPropagation()` on the content, on an element around it or on `document` keeps it open. This includes the handlers of a React app. A simulated key has to bubble.
  - **With the focus outside it, an Escape that closes it does not reach your page.** If your page opens a modal of its own over it, set `inert` on the rest. Without `inert`, the key is for your modal only while it has the focus and `aria-modal="true"`.
  - `disabled` on `<hp-dialog>`, which has no such property, now closes it. Put it on the trigger.

  **Fixed**
  - Escape closes it wherever the focus is. Before, with no backdrop, a click on an empty part of the page stopped the key from working.
  - The Escape that cancels a text in composition, for example in Japanese, no longer closes it.
  - With an `hp-popover` beside it that opened later, the first Escape closes only the popover.
  - With an inert popover open inside it, for example in a form that you make inert while it saves, Escape closes neither.
  - A backdrop that is replaced while it is open works.
  - Removed while it is open and added again after the modal around it has closed, it closes too. Before, it came back open.
  - An open one that was removed with another modal open in its `<slot>` no longer leaves the page locked, or the Tab key without effect.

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

## 1.2.4

### Patch Changes

- Publish the current build. The previous version was published by mistake with the build of the version before it, so it had none of the changes that its changelog lists. This version has them.
- Updated dependencies
  - @headless-primitives/utils@1.3.1

## 1.2.3

### Patch Changes

- Updated dependencies [7b84c32]
- Updated dependencies [65d8c34]
- Updated dependencies [65d8c34]
- Updated dependencies [b859c96]
- Updated dependencies [5fece64]
  - @headless-primitives/utils@1.3.0

## 1.2.2

### Patch Changes

- abc7257: Emit `hp-close` once when an `hp-dialog` is closed with `hp-dialog-close`, and `hp-hide` once when an `hp-drawer` is closed with `hp-drawer-close`. The close button emitted an event of its own with the same name, which bubbled to the listeners of the root after the one that the root emits, so a listener on the dialog or the drawer ran twice per close.

  `hp-dialog-close` and `hp-drawer-close` no longer emit `hp-close` or `hp-hide`. Listen for the event on `hp-dialog` or `hp-drawer`, where it now arrives once whatever closes it, or for `click` and `keydown` on the button to react to the button alone. The button closes on the same clicks and key presses as before.

  An `hp-close` that your own code dispatches on `hp-dialog-close` no longer closes the dialog. To close from code, call `close()` on `hp-dialog` and `hide()` on `hp-drawer` instead of dispatching `hp-close` or `hp-hide` on the close button.

- 1f2b8ce: A click on plain text in an open dialog, alert dialog or drawer no longer moves the focus to `<body>`. Before, `Escape` stopped closing the dialog or drawer after that click, and the next `Tab` went to a dialog underneath or skipped the first control of a nested one.
  - `FocusTrap` sets `tabindex="-1"` on its container while it is active, unless the container already has a `tabindex`, and removes it when it is deactivated. The click focuses the content, so `Escape` closes the dialog or drawer on top and `Tab` and `Shift+Tab` go to its first and last tab stop. `Tab` does not stop on the content.
  - With the focus outside every open dialog, alert dialog and drawer, only the one on top handles `Tab`: the one that opened last or, when others are nested in it, the innermost of them. Before, the one that opened first took the focus, and with a nested one the same key press moved the focus twice.

  What this changes for existing code:
  - The content element has `tabindex="-1"` while it is open and can be `document.activeElement`.
  - `base.css` draws no focus ring on that element while its `tabindex` is `-1`, also when the `tabindex="-1"` is yours. Without that, the ring of `[data-hp-component]:focus-visible` would appear around the whole dialog when Shift, an arrow key or a character key is pressed after a click on its text. To show it, add a `:focus-visible` rule for the content after `base.css` with a class or attribute selector, for example `[data-hp-component="dialog-content"]:focus-visible { outline: 2px solid; }`. A rule with only the tag name does not win, as it does not win over `[data-hp-component]:focus-visible` either.

- c5f16bd: Give `<body>` back its inline `overflow` when an `hp-dialog`, `hp-alert-dialog` or `hp-drawer` closes. Before, closing one removed the value that the page had set, for example `<body style="overflow: clip">` or `<body style="overflow-y: scroll">`. With several of them open, nested or not, the value given back is the one from before the first one opened, in any closing order. The same value is given back when an open one is removed from the DOM.

  An overflow that the page writes on `<body>` while one of them is open is kept when it closes. If the page writes only `overflow-x` or `overflow-y`, the other axis gets back the value it had. An overflow that comes from a stylesheet is not copied to the `style` attribute.

- e94a555: Keep the focus in the outer dialog when a nested dialog, alert dialog or drawer closes and the element that opened it cannot take the focus back. Before, when that element was disabled, hidden or removed while the nested one was open, the focus went to `<body>`: `Escape` did not close the outer dialog or drawer until `Tab` brought the focus back in.

  When `FocusTrap` is deactivated and no open trap or modal gets the focus, the focus now moves into the trap that is on top of the ones still active: to its first tab stop, to its first focusable element out of the Tab order when no tab stop takes focus, or to its container when nothing in it does. The page does not scroll to that element. This also covers a dialog that is opened from an outer one and is beside it in the document.

  A trigger whose `disabled` property was set just before the nested dialog closes does not get the focus back either: it would take it and lose it once the attribute is set.

  The element that opened the nested dialog still gets the focus back when it can take it, and the focus stays in a third dialog that is open on top when the one under it closes. A dialog that closes with no other dialog, alert dialog or drawer open is unchanged: if its trigger cannot take the focus back, the focus goes to `<body>`.

- d7378ce: Close one layer at a time when an `hp-drawer` is nested with another component. An `hp-drawer` no longer closes on an Escape that a component in its content already used, such as an open `hp-select`, `hp-dropdown-menu`, `hp-dialog` or another `hp-drawer`. Escape with an `hp-alert-dialog` open in the drawer closes nothing. This holds for any Escape that is already cancelled, so an input of yours that calls `preventDefault()` on Escape now keeps the drawer open, as it already did in `hp-dialog`.

  An `hp-hide` event now closes only the drawer it belongs to: the one it is dispatched on, or the closest one around the element that dispatches it. Before, the `hp-hide` of a nested drawer also closed the outer one.

  The page stays locked while any `hp-drawer`, `hp-dialog` or `hp-alert-dialog` is open. Before, closing a drawer unlocked the page behind another open one, and so did closing a dialog or an alert dialog while a drawer was open.

- f685abd: A click outside two nested `hp-dialog` or `hp-drawer` now closes the one on top. Before, it closed the outer one and left the inner one open and visible, with its focus trap, on a page that scrolled again. With an `hp-alert-dialog` on top the click closes nothing, as an alert dialog does not close on a click outside.

  When an `hp-dialog`, `hp-alert-dialog` or `hp-drawer` closes, in any way, the dialogs, alert dialogs and drawers open in its content close first. Each one emits its own `hp-close` or `hp-hide`, and focus goes back to the element that opened the outer one. These events bubble: on `outer.close()` with an inner dialog open, a listener on the outer dialog now gets two `hp-close`, the one of the inner dialog and then its own (before: one), and a listener on the inner dialog gets one (before: none). A listener that must react only to its own dialog should check `event.target`.

  Each of the three now finds its own trigger, content and backdrop when another one of the same kind is nested in its content, whatever their order in the markup. Before, with the backdrop written after the content, opening the outer one opened the backdrop of the nested one, and a click outside closed nothing.

- 1f2d06b: Release the focus trap and the scroll lock when an open `hp-dialog`, `hp-alert-dialog` or `hp-drawer` is removed from the DOM. Before, Tab stopped working on the rest of the page and the page could not be scrolled, which is what happened when a framework unmounted an open dialog. The page stays locked while another dialog, alert dialog or drawer is open, and focus goes back to the element that had it before the removed one opened, if it is still in the document.

  An open element that is moved in the DOM now stays open, with its focus trap and its scroll lock. Before, its content was marked closed while the page stayed locked and Tab stopped working.

  A removed element keeps its open state and emits no close event: if it is inserted again, it is open, with its focus trap and its scroll lock.

- b4fc832: Keep the trigger of `hp-dialog`, `hp-alert-dialog` and `hp-drawer` working after the element is moved in the DOM or copied with `cloneNode(true)`, and the backdrop of `hp-dialog` and `hp-drawer` closing them. Before, the trigger and the backdrop did nothing after a move, which is what reordering a keyed list or sending the element to a portal does, and they never worked in a copy.

  A copy is now a component of its own. It starts closed, also when the original was open, and its generated ids are new, so `aria-controls`, `aria-labelledby` and `aria-describedby` point into the copy and no id is repeated in the document. An id set by the consumer is copied as it is.

  The trigger now follows the element it is in: one added after the root or in place of the first one opens it, one taken out stops opening it, and one moved to another root opens that one.

  `hp-dialog-trigger`, `hp-alert-dialog-trigger` and `hp-drawer-trigger` no longer get the `data-hp-setup` attribute, which was an internal mark and is not needed any more.

- c7eb402: When an `hp-dialog`, `hp-alert-dialog` or `hp-drawer` closes, in any way, the panels open in its content now close first: `hp-popover`, `hp-select`, `hp-combobox`, `hp-dropdown-menu`, `hp-context-menu` and `hp-navigation-menu`. Before, one closed with `close()` or `hide()`, or with the keyboard on its close button, left them open, and they were visible the next time it opened.

  Each panel emits its own `hp-close` before the one of the dialog (`hp-hide` for a drawer). The event bubbles, so a listener on the dialog also gets it: one that must react only to its own dialog should check `event.target`.

  This matters most for a listener that opens the dialog again. Without that check it now runs in the middle of the close, for the event of a panel: the dialog emits an extra `hp-open` and two `hp-close`, and with `{ once: true }` it ends closed, where before it ended open.

  After a click outside or on the close button with a select or a dropdown menu open, focus now goes back to the element that opened the dialog. Before, it was lost.

  A dialog, alert dialog or drawer that closes no longer gives focus back to an element of its own hidden content. This happened when it was opened again while it was still closing, and an `hp-combobox` there opened its list.

- bd4d96c: Keep the page locked while an `hp-dialog`, `hp-alert-dialog` or `hp-drawer` is open inside a shadow root. Before, closing another one unlocked the page although the first one was still open, because open ones were looked up from the document, which does not see into shadow roots. The open ones are now counted, so the page stays locked until the last one closes or is removed, with open and closed shadow roots.

  An open one that is not on the page does not keep it locked: one inside another that is closed, also when it gets there through a slot, and one that the browser no longer renders because the slot it was in was removed.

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

## 1.2.1

### Patch Changes

- e7718bf: Mark the package as having side effects, so that bundlers keep a bare import such as `import "@headless-primitives/<component>"`, which registers the custom element.

  Server-side rendering: because the import is now kept, it also runs in server bundles, where the bundled browser build of Lit throws `ReferenceError: HTMLElement is not defined`. Load the components only on the client, for example with a dynamic `import()` that the server build skips.

- 1a73da7: `hp-dialog` and `hp-alert-dialog` stay open when a component nested in their content closes, such as an `hp-select` or another dialog. Its `hp-close` event bubbled up and closed them too.

  They now close only on a request from their own close, cancel or action button, or on an `hp-close`, `hp-cancel` or `hp-action` event dispatched on the dialog element itself. Three cases that closed them before no longer do: an `hp-close` event that page code dispatches from an element inside the dialog (dispatch it on the dialog element, or call `close()`), a button inside a closed shadow root, and an `hp-dialog-close` placed directly in an `hp-alert-dialog`.

  `hp-dialog` also ignores an `Escape` key press that a nested component used and cancelled. `Escape` closes an open `hp-select` or a nested dialog first, and the dialog on the next press. A component that handles `Escape` on `document`, such as `hp-popover`, is the exception: one press still closes it together with the dialog.

  Closing an `hp-dialog` or `hp-alert-dialog` keeps the page locked against scrolling while another one is still open. Closing a nested one unlocked it while the outer one was still open. An `hp-drawer` is not part of this: closing one inside an open dialog still unlocks the page.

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

- 802af16: `FocusTrap` no longer stops on elements with a negative `tabindex`. Before, `Tab` and `Shift+Tab` in a dialog, alert dialog or drawer stopped on every native control with `tabindex="-1"`, so a group with a roving tabindex, such as `hp-color-area`, took several stops instead of one.
  - The trap reads the tab stops on every `Tab`, so it follows a tab stop that moves while it is open. From a control with `tabindex="-1"` that was clicked or focused from code, `Tab` continues from its place in the document.
  - `Tab` skips elements that cannot take focus, such as hidden, inert or disabled ones. Before, it stayed on the element before them, so the controls after a closed nested dialog could not be reached.
  - Only the innermost open dialog handles `Tab`. Before, `Tab` could get stuck in a dialog nested in another one, and two dialogs open side by side overflowed the call stack.
  - The trap works inside a shadow root. Before, `Tab` stayed on the first control of a dialog placed in one, and closing it did not return the focus to its trigger.

  What this changes for existing code:
  - An active trap sets `data-hp-focus-trap` on its container. The attribute is internal: do not rely on it in styles or scripts.
  - A trap leaves the focus alone while it is inside another element with `aria-modal="true"` that is not around its container.
  - A container whose only controls have a negative `tabindex` still gets the focus on the first of them, but `Tab` no longer moves between them.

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

## 1.2.0

### Minor Changes

- 214c5ea: **New:** `@headless-primitives/alert-dialog` is now a standalone package implementing the W3C Alert Dialog pattern (https://www.w3.org/WAI/ARIA/apg/patterns/alertdialog/). It ships 8 custom elements (`hp-alert-dialog`, `hp-alert-dialog-trigger`, `hp-alert-dialog-content`, `hp-alert-dialog-backdrop`, `hp-alert-dialog-title`, `hp-alert-dialog-description`, `hp-alert-dialog-cancel`, `hp-alert-dialog-action`) with `role="alertdialog"` applied automatically, ESC and backdrop click blocked by default, and initial focus on cancel (W3C APG). New events: `hp-cancel` and `hp-action`.

  **BREAKING (`@headless-primitives/dialog`):** the `data-alert` attribute is removed. Migrate to `<hp-alert-dialog>` from the new package — the consumer no longer needs to declare `role="alertdialog"`, `aria-modal`, `aria-labelledby` or `aria-describedby` manually; the component applies and links them. See ADR 0013.

  > Note: while the project is pre-stable, breaking changes ship as minor bumps.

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
