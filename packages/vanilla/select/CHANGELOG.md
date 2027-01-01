# @headless-primitives/select

## 1.3.0

### Minor Changes

- 5799fcf: `hp-select` now closes through the order that all the open layers of a page share. Its elements, attributes, events and methods are the same, but it closes at another moment and in more cases. Look at these first.

  **What you may have to change**
  - **`stopPropagation()` on a click outside no longer keeps the list open.** Call `openSelect()` in that click: on an open list it means "stay open", and the highlight goes back to where the list opens.
  - **A click outside closes it one task later**, after all the handlers of that click.
    - A test that checks the state after `click()` has to wait: `await new Promise((resolve) => setTimeout(resolve))`.
    - Listeners of `click` on `window`, or added to `document` while the list is open, now find it open. Use `hp-close` to know that it closed.
    - If the handler of that click removes the select from the page, it still closes and emits `hp-close`, one task later. Before, it emitted nothing.
    - A handler outside that calls `toggle()` after a wait, such as a `fetch`, opens it again, as before. Read the state before the wait, and call `openSelect()` or `close()` after it.
  - **The list closes when the focus goes from the select to an element outside**, also when code moves it.
    - Before, only `Tab` on the trigger or the list closed it.
    - If a listener of `hp-change` or `hp-close` moves the focus to another field, the focus stays there, also when the key is `Tab`. Before, it came back to the trigger. That one `Tab` is cancelled and does not reach the elements around the select or `document`, so that nothing moves the focus further.
  - **An Escape with the focus inside closes it at the end of the event, on `window`.** Listeners of `keydown` on `document` or `window` now find it open. One that calls `stopPropagation()` on `document` keeps it open. This includes the handlers of a React app mounted on `document`.
  - **In a `<label>` that contains the select, the click that chooses an item is cancelled** (`preventDefault()`). If not, the label would click a `<button>` in the trigger and open the list again. A click on a link, a button or a field inside the item is not cancelled.
  - **A simulated click with a `detail` above 0 and no `pointerdown` before it does not close it from outside.** Use `element.click()`, or send the `pointerdown` too.

  **Where the focus goes**
  - It goes to the trigger before `hp-change` and `hp-close`, and not after them. It never scrolls the page.
  - A scroll, a resize and an Escape no longer take the focus from an element outside the select, when code opened the list. `close()` and choosing an item still take it to the trigger.
  - `close()` does nothing on a closed list. Before, it moved the focus to the trigger. The same for `select(value)`, which still changes the value.
  - With a `<button>` inside the trigger, the focus stays on that button. Before, it went to the `hp-select-trigger` around it.

  **Fixed**
  - Setting `disabled` on the select, or on its trigger, closes an open list, and a click or a key on an item never changes the value of a disabled select. `select(value)` from code still does.
  - `openSelect()`, `toggle()` and `open = true` work from the click of a button outside: that click no longer closes the list.
  - `aria-activedescendant` leaves the trigger when the list closes, whatever closes it.
  - One Escape closes only the list, and not the `hp-dropdown-menu`, `hp-context-menu` or `hp-navigation-menu` around it. If an element in the select has cancelled the key, the list stays open. A `Tab` that your page has cancelled no longer chooses an item or closes the list. With the focus outside the select, an Escape that closes the list does not reach your page.
  - A list that is open but hidden by something around it ignores Escape.
  - When your page opens a modal of its own and sets `inert` on the rest, the first Escape is for that modal, and the list under it stays open.
  - A press on the trigger of another select, popover or dropdown menu closes the list.
  - A drag that starts inside and ends outside, or the other way round, no longer closes it.
  - In a select inside an item of another one, the keys work only on the inner one. Before, `Enter` on the inner trigger opened the inner list and also chose an item of the outer one. If the outer one closes, the inner one closes first.
  - If a listener of `hp-open` closes the list, `hp-close` is emitted.

### Patch Changes

- 70778ce: A click outside an open `hp-select` no longer takes the focus back to its trigger. When you click a text field, the list closes and you can type in the field at once. That click no longer scrolls the page to the trigger either. After a click on an empty part of the page, no element has the focus, as with the other panels. Only a focus that is still on a control inside the list goes to the trigger.

  `Escape`, `close()` and choosing an item leave the focus on the trigger, as before.

  If the select is inside an `hp-popover`, update the popover too. With an older one, a click on text of the popover closes the list, and the next `Escape` closes the popover but leaves the focus on no element. Before, it went to the trigger of the popover, and with the new popover it still does.

- 32444f8: `hp-select` no longer takes the options of another `hp-select` inside one of its items as its own. Before, when the outer select opened, the option selected in the inner one lost its `aria-selected="true"`, the arrow keys of the outer list stopped on the inner options, and one of them could become the value of the outer select.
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

- de53a05: `hp-select`: Tab and Shift+Tab now leave an open list, and the options are no longer tab stops.
  - Tab and Shift+Tab close the list, and focus goes to the control after the select, or before it. Before, Tab moved focus to the first option and the list stayed open, and Shift+Tab moved focus away from a list that stayed open. Inside `hp-dialog`, focus stays in the dialog. Option+Tab on macOS does the same as Tab.
  - They select the highlighted option, as Enter does, only when the arrow keys, Home or End took the highlight there since the list opened. Then `hp-change` is emitted when the value changes, and `hp-close` after it. Otherwise the list closes and the value stays: opening a list and leaving it with Tab selects nothing.
  - Tab also closes the list of a select that was disabled while the list was open, and selects nothing.
  - No option has `tabindex="0"` while the list is open. Before, the first enabled option had it.
  - While the list is open, a press on an option, or on a part of the select that is not a control, such as a disabled option, a label or the padding of the list, leaves focus on the trigger. Before, focus went to the option or to the page, and Tab went on from there with the list open. The click still selects the option.
  - To keep focus there, the select cancels the `mousedown` of that press: `defaultPrevented` is true for the listeners of the page, and the text of the open list cannot be selected with the mouse. The press on the trigger, on a link, a button or a field inside the select, and on an element with `draggable="true"` or inside one, is not cancelled: these take focus and start a drag as before.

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

- f766e25: Keep `hp-popover`, `hp-select`, `hp-dropdown-menu`, `hp-context-menu` and `hp-combobox` open on a click inside them when they are used in a shadow root. Before, every click inside the open panel counted as a click outside and closed it: a field in a popover could not be used, a click on `hp-combobox-input` opened the list and closed it at once, and a right-click inside an open context menu closed it. A click outside still closes them, both elsewhere in the same shadow root and in the page.

  The components now read where the click happened from the path of the event, so a click on content that is slotted into the panel, or on an element that its own click handler removes from the panel, also counts as a click inside.

  A closed shadow root (`attachShadow({ mode: "closed" })`) around the component still hides the path from the page, and a click inside the panel closes it there as before.

- 4311139: Make the keyboard work in `hp-select` while focus is on the trigger, which is where it stays when the list opens. With the list open, `ArrowDown` and `ArrowUp` now move the highlight one option at a time, `Home` and `End` go to the first and the last option, and `Enter` or `Space` select the highlighted option, close the list and emit `hp-change`. Before, the arrows only reached the first or the last option, `Enter` put the highlight back on the first one, and nothing could be selected without pressing `Tab` first. `aria-activedescendant` on the trigger follows the highlight, and disabled options are skipped. `Enter` or `Space` held down on the trigger acts once: it does not select after it opened the list, and does not open the list again after it selected.
- 7339236: Make `hp-select-value` follow the label of the selected `hp-select-item` when that label changes, for example when the page switches language or a framework renders the option text again. Before, the trigger kept the old text until the list was opened. A change of the text nodes or of the child elements of the selected item now reaches `hp-select-value` with the list open or closed, without an `hp-change`. A change in an item that is not selected changes nothing, and the placeholder is shown while no item is selected or the selected item has no text.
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
