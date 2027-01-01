# @headless-primitives/utils

## 1.5.0

### Minor Changes

- a6cddcd: `hp-fieldset` now decides which native controls and elements with an ARIA role such as `<div role="checkbox">` are disabled as a native `<fieldset>` does:
  - A fieldset that starts with `disabled`, for example while its data loads, enables its controls again. Before, they stayed disabled. The same happened after `disabled = true` was assigned twice, or after the fieldset was moved while disabled.
  - With nested fieldsets, a control that you disabled stays disabled. Before, it could end up enabled, and the form sent it.
  - A control that is added while the fieldset is disabled is disabled too, and one that is moved out is enabled.
  - If you change `disabled` or `aria-disabled` on a control while the fieldset is disabled, the change has effect when the fieldset is enabled. Before, it was lost.

  **You may notice a change in the legend.** As in HTML, the controls in the first legend of a disabled `hp-fieldset` now stay enabled, and the form sends them. This is for an `hp-fieldset-legend` or a `<legend>` that is a direct child of the fieldset, and it includes `hp-checkbox`, `hp-switch` and `hp-radio-group`. If you want a control to be disabled with the group, put it outside the legend. `hp-fieldset-legend` now has `aria-disabled="false"`, so that screen readers do not announce those controls as disabled. In `@headless-primitives/styles`, the legend of a disabled fieldset takes mouse clicks. If your own CSS sets `pointer-events: none` on the disabled fieldset, set it back to `auto` on the legend.

  **If your page keeps a control enabled** with its own `MutationObserver`, do not do it inside a disabled `hp-fieldset`: the fieldset disables the control again each time, and the page stops responding.

  **Update the packages together.** With an older version of the others, the text input of a disabled `hp-color-picker` can still end up enabled, and an `hp-checkbox`, `hp-switch` or `hp-radio-group` in an `hp-fieldset-legend` stays disabled and is not sent.

  The controls that a fieldset disables have a `data-hp-fieldset-disabled` attribute until it is enabled. It replaces `data-hp-was-disabled`. Both are internal.

  In `@headless-primitives/color-picker`, the text input of a disabled `hp-color-picker` stays disabled when an `hp-fieldset` around it is enabled.

  `@headless-primitives/utils` has a new function, `isInDisabledFieldset(element)`, which tells whether a disabled `hp-fieldset` around the element disables it, with the rule of the first legend. It also finds a subclass of `HeadlessFieldset` under another tag, so `hp-checkbox`, `hp-switch` and `hp-radio-group` now follow one. The selectors that it uses are exported as `FIELDSET_SELECTOR` and `FIELDSET_LEGEND_SELECTOR`.

- 4785e82: `MenuController` now closes through `Layer`, so its menus share one order with all the open layers of the page. Each panel is a layer, and a submenu is a layer inside the one of its menu.

  **What you may have to change, if you use `MenuController`**
  - The Escape that closes a panel now goes on, cancelled, and the panel closes when the key reaches `window`. Before, the panel stopped the key. A handler of yours above the menu that closes something with Escape has to look at `event.defaultPrevented`. One that calls `stopPropagation()` keeps the panel open.
  - When something in `onActivate` moves the focus out of the menu, the menu closes after `onActivate` returns. Before, it closed in the middle.
  - A click with no press before it, such as `element.click()` or the click of a screen reader, closes the menu if it is outside.

  **New**
  - Option `root`: the element of your component. The menu closes when it gets the attribute `disabled`.
  - Option `scroll`: with `"close"`, the menu closes when its trigger moves with a scroll, and when the window is resized. The default is `"ignore"`, as before.
  - `isClosedByPress` is `true` while the press that closed the menu has not finished. Read it in a method that toggles the menu, and do nothing if it is `true`: otherwise a button outside that calls it opens the menu again.

  **Fixed**
  - One Escape closes only the panel that opened last, wherever the focus is. An Escape that an element inside has cancelled closes nothing.
  - A menu that closes also closes the layers of other components that are open inside it.
  - `Tab` with Alt (Option in Safari, where it reaches every control) closes the menu, as `Tab` does.

- c1d7db4: New class `Layer`, for a component that opens something over the page. It decides when that closes: with Escape, a press outside, the focus leaving, a scroll or a resize. The component gives it its elements and an `onClose(reason)`, where it writes its state and emits its event.

  ```ts
  import { Layer } from "@headless-primitives/utils";

  const layer = new Layer({
    root: this,
    content: () => this.querySelector("my-panel-content"),
    trigger: () => this.querySelector("my-panel-trigger"),
    onClose: (reason) => this.hide(reason),
  });

  layer.open(); // when the content is visible
  layer.close(); // before you hide it
  ```

  All the open layers of the page share one order, also when two packages bring different versions of `@headless-primitives/utils`:
  - One Escape closes only the layer on top, wherever the focus is. With the focus in the layer, the key goes on, cancelled, up to `window`, and the layer closes there. To keep the layer open, an element inside it can cancel the key. A handler above it has to call `stopPropagation()`, because there the key is already cancelled.
  - A layer whose content is inside an element with `inert` leaves the Escape to your page, and so does a layer that has one of those open inside. When your page opens a modal of its own and sets `inert` on the rest, the key is for that modal. A layer with `modal: true` leaves it also without `inert`, while the focus is in another element with `aria-modal="true"`.
  - A press outside closes it after the click handlers of your page. The press that opens a layer does not close it, and neither does a drag that starts or ends inside.
  - It works the same in a closed shadow root: a press inside the layer does not close it, and a field in it can use the Escape first.
  - A layer that closes also closes the ones inside it, and gives the focus back if it would be lost.

  With `pressEvent: "pointerdown"`, as in a menu, a press outside closes the layer when it starts. `layer.isClosedByPress` is then `true` until the click of that press is over. Read it in a method that toggles, and do nothing if it is `true`: otherwise a button of the page that calls the method opens the layer again with every click.

  Call `layer.disconnect()` and `layer.reconnect()` from `disconnectedCallback` and `connectedCallback`: an open layer that is moved stays open.

  `FocusTrap` no longer takes the Tab key while its container is not rendered.

  This class changes nothing in your page by itself. A component of the library that closes through it says so in its own changelog.

- 80acbc1: Two new functions about the focus:
  - `canTakeFocus(element, within?)`: whether nothing stops the element from taking the focus, such as `disabled`, a disabled `<fieldset>`, `inert` or styles that do not render it, as with `hidden`. With `within`, what is around that element does not count.
  - `hasFocusRing(element)`: whether the browser shows a focus ring for the element, as it does for the keyboard and not for a mouse click on a button. It also looks inside shadow roots.

- dbdf3c2: New function `isComposing(event)`: whether an input method uses the key of a `keydown`, for example the Enter that confirms a text in Japanese. It also knows the last key of a composition in Safari, which has `isComposing: false`.
- bca8b28: `Layer` has `hasModalInside`: whether a modal is open inside the layer. It is `true` for a layer with `modal: true`, and for an element of your page with `aria-modal="true"` and `data-state="open"`. Read it before you close a layer because the pointer left it: what opens over a modal takes the pointer too.

  `closeOverlaysIn()` and `dismissOverlayOnTopIn()` are deprecated, and the next major version removes them. Nothing changes in them until then, because the published versions of `hp-dialog`, `hp-alert-dialog` and `hp-drawer` import them. In a component of your own, use `Layer`: it closes what it has inside, and decides which layer a press closes.

### Patch Changes

- 8e6532a: In `base.css`, the opening animation of `hp-popover-content` leaves nothing applied when it ends. Before, a `transform` stayed on the open popover, so the backdrop of an `hp-dialog`, `hp-alert-dialog` or `hp-drawer` inside it was only as big as the popover. The page around it could be clicked, and that click closed the popover with the modal still open. Now the backdrop covers the window, and the modal is centred in the window and not in the popover.

  **Check your CSS if it sets `transform` or `opacity` on `hp-popover-content`.** The animation used to override both for as long as the popover was open, except with `prefers-reduced-motion: reduce`. Now they apply:
  - A popover moves if it has a `transform` of yours. Remove it if you do not want that.
  - **A popover can become invisible.** If a rule of yours that wins over `base.css` sets `opacity: 0` in every state, the open popover was visible before and now it is not. Set `opacity: 1` for `[data-state="open"]`, or remove the rule.
  - If you redefine `@keyframes hp-overlay-in` or `hp-overlay-in-up`, or set only `animation-name`, and rely on the last frame to place the open popover, it loses that position. Put it in the style of the panel.

  `hp-hover-card-content` already applied its own `transform` and `opacity`, but jumped to them when its animation ended. Now it does not.

  If you use `@headless-primitives/styles`, update it too: its older version puts the `transform` back.

- c6ee990: Add `toBoolean()`, `toNumber()` and `oneOf()`, which turn any value that a framework assigns to a property into one that the component can store. They are internal: the components share them, and they can change in any version.
- c333145: `base.css`: where an open `hp-tooltip-content` covers its trigger, the pointer goes through it, so that a click gets to the trigger.
- 878a820: Installing the package no longer installs `uuid`. The published files already contain the code that they use from it, so nothing loaded the installed copy. The ids do not change, and they still work on pages without HTTPS.

## 1.4.0

### Minor Changes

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

- 581bd5b: Add `FormAssociatedElement`, the base class of the components that send a value with a form. It extends `HeadlessElement` and uses `ElementInternals`, so a component adds no `<input type="hidden">` to the page.
  - `setFormValue(value, state)` sets what the form sends under the `name` of the element. `null` sends nothing.
  - `form` returns the form of the element.
  - `internals` gives a subclass the `ElementInternals` of the element. A subclass must use it and not call `attachInternals()`, which throws the second time.
  - `isInDisabledFieldset` is on inside a disabled `<fieldset>` or `hp-fieldset`, and `formDisabledCallback()` runs when that can have changed.

  In a browser without `ElementInternals` (Safari before 16.4), the component works and sends nothing.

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

- ffba736: The elements no longer get an empty comment node at the end of their content. `HeadlessElement` let Lit render into the element, and Lit added that node to mark the place of a template that these components do not have.
  - With the development build of Lit, an element whose content was replaced failed every later update with `This ChildPart has no parentNode`. React and Vue replace the content that way when they write a text child. The published packages carried the production build of Lit, which does not check this.
  - A class that extends `HeadlessElement` and defines `render()` still renders its template.

- 57c4b5a: Every package now loads with `require()`, and TypeScript finds its types there.
  - 25 packages had no `require` entry in `exports`, so `require("@headless-primitives/select")` failed with `ERR_PACKAGE_PATH_NOT_EXPORTED`. All of them now have one, as `@headless-primitives/dialog` already did. This matters for bundlers and test runners that load packages with `require`. A runtime that does not read the `module-sync` condition gets `dist/index.umd.cjs`, which needs a DOM. Node 22.12 or later, and Node 20 from 20.19, gets the ES module and needs none.
  - CommonJS code in TypeScript now gets types. Each package publishes CommonJS declarations (`dist/*.d.cts`) for the `require` condition. Before, `require` was typed as `any`, and in `stepper`, `tabs` and `utils` it did not compile with `moduleResolution: "node16"`.
  - **CommonJS projects that use `moduleResolution` `node16` or `nodenext` on TypeScript older than 5.3 stop compiling.** This is a project that TypeScript compiles to CommonJS with one of those two settings, whether its code says `require` or `import`. The new declarations use an import attribute that those versions cannot parse, so they report `error TS1005` in `utils/dist/headless-element.d.cts`, and `skipLibCheck` does not hide it. Update TypeScript to 5.3 or later. CommonJS projects with the classic `moduleResolution: "node"` keep compiling.
  - ES module projects are not affected, on any TypeScript version: `import` resolves the same files as before.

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

## 1.3.1

### Patch Changes

- Publish the current build. The previous version was published by mistake with the build of the version before it, so it had none of the changes that its changelog lists. This version has them.

## 1.3.0

### Minor Changes

- 65d8c34: `MenuController`: add the `returnFocus` option, for a menu that opens away from its trigger, such as a context menu. It returns the element that gets focus when the menu closes with `restoreFocus`, or with Escape or Tab.
  - That element has focus before `onOpenChange(false)` runs, and getting it does not scroll the page.
  - When it is `null`, or cannot take focus, focus leaves the closed panel.
  - Without the option, focus goes back to the trigger as before.

### Patch Changes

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

- 65d8c34: `MenuController`: a click inside a menu that is nested in an item, but not on one of the items of that menu, no longer activates the item around it. The item around it also loses `data-highlighted` when focus goes to the nested panel itself.
- b859c96: Controls inside a menu of `hp-menubar`, or of any `MenuController`, now get the keys they need. Before, the menu took them, so nothing could be typed in a filter and Space did not press a button.
  - In a text `input`, a `textarea`, a `select` or a `contenteditable` element, the menu keeps only Escape and Tab. From an `input` with a single line of text, ArrowUp and ArrowDown without Shift still move to the items, but in a number, date, time or range `input`, or one with a `list`, they change the value. ArrowLeft and ArrowRight in such a field no longer change the menu.
  - Space and Enter press a button that is not an item, Space toggles a checkbox, a radio or a switch, and Enter follows a link. Inside an item, these keys no longer activate the item directly.
  - While one of those fields has focus, moving the pointer over the items does not take it away, and does not close the submenu that has the field. No item is highlighted on hover during that time.
  - The menu ignores the keys of an input method that is composing text, and does not let them reach the elements around it. So Escape cancels the composition without closing the menu or a dialog that contains it.

- 5fece64: `hp-menubar`: a click on an item now selects it also when a `click` listener on that item calls `stopPropagation()`, replaces the child that was clicked or removes the item. Before, the menu stayed open and no `hp-select` was emitted. The same applies to checkbox and radio items, and to a click on a submenu trigger. A listener on the item that calls `stopImmediatePropagation()` still keeps it from being selected.
  - When a `click` listener or an `hp-change` handler removed the item, `hp-select` is emitted on the item and also on its panel, so that listeners on the menubar get it once. `detail.item` is the item.
  - When a `click` listener removed a checkbox item, its `hp-change` is emitted only on that item. When it removed a radio item, the group does not change.
  - An item is now activated right after its own `click` listeners. A listener inside the item, such as one on a button, can still prevent that with `stopPropagation()`. A listener on an element between the item and its panel no longer can. The same applies to `MenuController`.

## 1.2.1

### Patch Changes

- f4a2ba4: Make the trigger of `hp-popover`, `hp-select`, `hp-dropdown-menu` and `hp-context-menu` work when it connects after the root. With the element definitions loaded before the markup, for example from a `<script>` in `<head>`, or with the root appended to the document before its children, the trigger never opened the component, by pointer or by keyboard, and the keys of the content did nothing. The trigger and the content now report to the root when they connect and when they leave it: one that replaces the first is followed, and one that moves to another root stops acting on the root it left.

  `hp-popover-content` is no longer shown as plain content in those cases, nor before its definition loads: `base.css` hides it until it is defined, as it does for `hp-hover-card-content`. A page that loads `base.css` and never loads the popover therefore never shows that content. A popover with content and no `hp-popover-trigger` now has its content hidden until `open()` or `toggle()` is called. A trigger or a content that arrives while the popover is open takes the open state.

- 32e9c2c: Keep the `tabindex` that the page sets on `hp-checkbox` and `hp-switch`. Before, both replaced it with `0` when they were connected and every time their state changed: on a click, and on a write to `checked`, `required` or `disabled`. For example, `tabindex="-1"` did not take them out of the tab sequence. Without a `tabindex`, both still get `tabindex="0"`.

  While disabled they still have no `tabindex`. When they are enabled again they get back the one they had, instead of always `0`.

  Inside `hp-toolbar`, both keep the `tabindex` that the toolbar wrote, so a change of their state no longer adds a second tab stop. One that is enabled inside the toolbar comes back with `-1`, because the toolbar chooses the tab stop, and gets back its own value when it leaves. For this, the internal `syncTriggerTabindex()` of `@headless-primitives/utils` now treats `role="checkbox"` and `role="switch"` like `role="button"` and `role="combobox"`.

  With `hp-switch` inside `hp-toolbar`, this needs the `@headless-primitives/toolbar` of this release, which makes the switch a toolbar item: with an older one, a switch that is enabled inside the toolbar gets `-1` and neither Tab nor the arrow keys reach it.

  What can change for existing code: a `tabindex` that the page removes from an enabled checkbox or switch is written again the next time the element is connected or enabled, not on its next change of state.

- 3fb69e9: The closed panels of select, combobox, dropdown-menu, context-menu and popover no longer make the page or a scroll container scroll. `base.css` hid `hp-select-content`, `hp-combobox-content`, `hp-dropdown-menu-content` and `hp-context-menu-content` with `visibility: hidden`, which keeps their box in the layout; `hp-popover-content` had the same effect inside a transformed ancestor, such as an open dialog. They now get `display: none` when the closing fade ends, so exit animations still run.

  If you style these panels: keep a `display` of your own to the open state, and give a `transition` of your own that applies to the closed panel `display` with `allow-discrete`, or the panel disappears before its exit animation. A panel that your CSS already hid with `display: none` now fades out before it closes. In browsers that do not transition `display` with `transition-behavior: allow-discrete` the panels close without the fade.

  `hp-tooltip-content` and `hp-hover-card-content` are not changed: a closed tooltip can still add scroll, and a closed hover card can inside a transformed ancestor.

- 953fad1: A closed `hp-tooltip-content` no longer makes the page or a scroll container scroll, and neither does a closed `hp-hover-card-content` inside a transformed ancestor, such as an open dialog. `base.css` hid them with `visibility: hidden`, which keeps their box in the scrollable area. A new animation, `hp-collapse`, now scales the closed box to 0 when the exit ends. The position of the panels and their opening and closing animations do not change.

  `hp-tooltip-content` has the attribute `data-hp-unopened` until it is shown for the first time, so that `base.css` does not wait for an exit animation when the page loads.

  If you style these two panels:
  - An `animation` of your own that wins over `base.css` in the closed state, `none` included, replaces the collapse, and the closed panel adds scroll as before. Add `hp-collapse 1ms <duration of your exit> forwards` at the end of its list.
  - `hp-collapse` fires `animationend`, which bubbles, when the page loads and after each close. If you listen for `animationend` on the panel or an ancestor, check `event.animationName`.
  - A `scale` of your own on the open panel applies at once: a `transition` no longer animates it from the closed state. Use `@keyframes` or `transform`.

- ace471e: Leave `hidden="until-found"` to the browser on the parts of `hp-command`, so that find in page can reveal them. `base.css` gave `display: none` to `hp-command-input`, `-list`, `-group`, `-item`, `-separator`, `-empty` and `-loading` with that value, and the palette also hid a group whose items had it.

  A group now keeps its box, and its heading, while one of its items that match the search has `hidden="until-found"`. Those items are still skipped by the keyboard until the browser reveals them. A plain `hidden` and the search filter hide as before.

- 1f2b8ce: A click on plain text in an open dialog, alert dialog or drawer no longer moves the focus to `<body>`. Before, `Escape` stopped closing the dialog or drawer after that click, and the next `Tab` went to a dialog underneath or skipped the first control of a nested one.
  - `FocusTrap` sets `tabindex="-1"` on its container while it is active, unless the container already has a `tabindex`, and removes it when it is deactivated. The click focuses the content, so `Escape` closes the dialog or drawer on top and `Tab` and `Shift+Tab` go to its first and last tab stop. `Tab` does not stop on the content.
  - With the focus outside every open dialog, alert dialog and drawer, only the one on top handles `Tab`: the one that opened last or, when others are nested in it, the innermost of them. Before, the one that opened first took the focus, and with a nested one the same key press moved the focus twice.

  What this changes for existing code:
  - The content element has `tabindex="-1"` while it is open and can be `document.activeElement`.
  - `base.css` draws no focus ring on that element while its `tabindex` is `-1`, also when the `tabindex="-1"` is yours. Without that, the ring of `[data-hp-component]:focus-visible` would appear around the whole dialog when Shift, an arrow key or a character key is pressed after a click on its text. To show it, add a `:focus-visible` rule for the content after `base.css` with a class or attribute selector, for example `[data-hp-component="dialog-content"]:focus-visible { outline: 2px solid; }`. A rule with only the tag name does not win, as it does not win over `[data-hp-component]:focus-visible` either.

- ac0af5f: Mark the highlighted item of `hp-select`, `hp-combobox`, `hp-dropdown-menu` and `hp-context-menu` with `data-highlighted`, and make it visible. Before, the item that the arrow keys reach was only named by `aria-activedescendant` on the trigger, the input or the content: it had no attribute and no focus, so it looked like every other item and no selector could style it.
  - The attribute is on the item that `aria-activedescendant` names while the list or the menu is open, and on no item while it is closed. It moves with the highlight, and leaves an item that is removed (in `hp-combobox`, at its next update: a key that filters, an open or a close).
  - `base.css` draws the focus ring on `hp-select-item[data-highlighted]` and `hp-combobox-option[data-highlighted]`, and adds it to the background that `hp-dropdown-menu-item[data-highlighted]` and `hp-context-menu-item[data-highlighted]` already had. Those two rules never matched before, because nothing set the attribute.

- c5f16bd: Give `<body>` back its inline `overflow` when an `hp-dialog`, `hp-alert-dialog` or `hp-drawer` closes. Before, closing one removed the value that the page had set, for example `<body style="overflow: clip">` or `<body style="overflow-y: scroll">`. With several of them open, nested or not, the value given back is the one from before the first one opened, in any closing order. The same value is given back when an open one is removed from the DOM.

  An overflow that the page writes on `<body>` while one of them is open is kept when it closes. If the page writes only `overflow-x` or `overflow-y`, the other axis gets back the value it had. An overflow that comes from a stylesheet is not copied to the `style` attribute.

- e94a555: Keep the focus in the outer dialog when a nested dialog, alert dialog or drawer closes and the element that opened it cannot take the focus back. Before, when that element was disabled, hidden or removed while the nested one was open, the focus went to `<body>`: `Escape` did not close the outer dialog or drawer until `Tab` brought the focus back in.

  When `FocusTrap` is deactivated and no open trap or modal gets the focus, the focus now moves into the trap that is on top of the ones still active: to its first tab stop, to its first focusable element out of the Tab order when no tab stop takes focus, or to its container when nothing in it does. The page does not scroll to that element. This also covers a dialog that is opened from an outer one and is beside it in the document.

  A trigger whose `disabled` property was set just before the nested dialog closes does not get the focus back either: it would take it and lose it once the attribute is set.

  The element that opened the nested dialog still gets the focus back when it can take it, and the focus stays in a third dialog that is open on top when the one under it closes. A dialog that closes with no other dialog, alert dialog or drawer open is unchanged: if its trigger cannot take the focus back, the focus goes to `<body>`.

- f685abd: A click outside two nested `hp-dialog` or `hp-drawer` now closes the one on top. Before, it closed the outer one and left the inner one open and visible, with its focus trap, on a page that scrolled again. With an `hp-alert-dialog` on top the click closes nothing, as an alert dialog does not close on a click outside.

  When an `hp-dialog`, `hp-alert-dialog` or `hp-drawer` closes, in any way, the dialogs, alert dialogs and drawers open in its content close first. Each one emits its own `hp-close` or `hp-hide`, and focus goes back to the element that opened the outer one. These events bubble: on `outer.close()` with an inner dialog open, a listener on the outer dialog now gets two `hp-close`, the one of the inner dialog and then its own (before: one), and a listener on the inner dialog gets one (before: none). A listener that must react only to its own dialog should check `event.target`.

  Each of the three now finds its own trigger, content and backdrop when another one of the same kind is nested in its content, whatever their order in the markup. Before, with the backdrop written after the content, opening the outer one opened the backdrop of the nested one, and a click outside closed nothing.

- 8d75d95: The closed content of `hp-dialog`, `hp-alert-dialog`, `hp-drawer`, `hp-popover` and `hp-tooltip` no longer stays visible and able to take focus for one transition after the components are set up. When the content had been rendered before it got its state, which happens when the page is shown before the definitions load, the closed state ran the closing transition: the content faded out for 150 ms (100 ms in the tooltip), a Tab in that time landed on a control inside it, and with the styles package the backdrop dimmed the page for as long.

  `base.css` now gives `display: none` to the content and the backdrop of the dialog, the alert dialog and the drawer, and to the content of the popover and the tooltip, while they have no `data-state`. That content is no longer shown as plain content before its component is set up, and a page that loads `base.css` without the component never shows it.

  If you give one of these elements a `display` of your own, keep it to the open state or use a selector that does not win over `hp-dialog-content:not([data-state])`, such as a single class.

- c7eb402: When an `hp-dialog`, `hp-alert-dialog` or `hp-drawer` closes, in any way, the panels open in its content now close first: `hp-popover`, `hp-select`, `hp-combobox`, `hp-dropdown-menu`, `hp-context-menu` and `hp-navigation-menu`. Before, one closed with `close()` or `hide()`, or with the keyboard on its close button, left them open, and they were visible the next time it opened.

  Each panel emits its own `hp-close` before the one of the dialog (`hp-hide` for a drawer). The event bubbles, so a listener on the dialog also gets it: one that must react only to its own dialog should check `event.target`.

  This matters most for a listener that opens the dialog again. Without that check it now runs in the middle of the close, for the event of a panel: the dialog emits an extra `hp-open` and two `hp-close`, and with `{ once: true }` it ends closed, where before it ended open.

  After a click outside or on the close button with a select or a dropdown menu open, focus now goes back to the element that opened the dialog. Before, it was lost.

  A dialog, alert dialog or drawer that closes no longer gives focus back to an element of its own hidden content. This happened when it was opened again while it was still closing, and an `hp-combobox` there opened its list.

- b51da60: `hp-scroll-area` ends a thumb drag that is released over an `<iframe>`. Before, the release was lost: `data-dragging` stayed and the viewport kept following the mouse with no button pressed. The thumb now captures the pointer during a drag, and the drag also ends if the pointer is cancelled or that capture is lost.

  The thumb is dragged with pointer events, so it also works with touch and pen. `base.css` gives `hp-scroll-area-thumb` `touch-action: none`, so that a touch on it drags the thumb instead of panning the page. Each drag also left a `mousemove` listener on `document` until the scrollbar was removed; the listeners are now removed when the drag ends.

  `HeadlessScrollAreaScrollbar.startThumbDrag()` takes the id of the pointer as an optional third argument, and ignores a call during a drag.

- bd4d96c: Keep the page locked while an `hp-dialog`, `hp-alert-dialog` or `hp-drawer` is open inside a shadow root. Before, closing another one unlocked the page although the first one was still open, because open ones were looked up from the document, which does not see into shadow roots. The open ones are now counted, so the page stays locked until the last one closes or is removed, with open and closed shadow roots.

  An open one that is not on the page does not keep it locked: one inside another that is closed, also when it gets there through a slot, and one that the browser no longer renders because the slot it was in was removed.

## 1.2.0

### Minor Changes

- 5b12248: Add `hp-aspect-ratio` to the block display rule in `base.css`. Custom elements are inline by default, and `aspect-ratio` has no effect on inline boxes. Direct `img`, `video` and `iframe` children fill the box, unless they have the `hidden` attribute. A single class can override their size. Tailwind CSS v4 utilities need the `!` modifier, such as `w-1/2!`, because they live in a cascade layer.
- a6026ba: Apply the `.hp-visually-hidden` rule in `base.css` to the new `<hp-visually-hidden>` element as well.
- 333b572: **Breaking for consumers that only load `base.css`:** the panels of `hp-select`, `hp-combobox`, `hp-dropdown-menu`, `hp-context-menu` and `hp-navigation-menu` no longer have a default background, text color, border or radius. All of them except `hp-navigation-menu`, which had none, also lose their shadow. They are transparent until you style them. `base.css` keeps their position, layout and visibility.

  To get the previous look back, do one of the following:
  - Load `@headless-primitives/styles/index.css`, or `theme.css` plus the file of each component (`select.css`, `combobox.css`, `dropdown-menu.css`, `context-menu.css`, `navigation-menu.css`). If you already use `@headless-primitives/styles`, update it together with this package: older versions relied on `base.css` for these properties.
  - Add the removed rules to your own CSS:

    ```css
    hp-select-content,
    hp-combobox-content,
    hp-dropdown-menu-content,
    hp-context-menu-content {
      background-color: var(--hp-surface, Canvas);
      color: var(--hp-text, CanvasText);
      border: 1px solid var(--hp-border, color-mix(in srgb, currentColor 25%, transparent));
      border-radius: var(--hp-radius, 0.5rem);
      box-shadow: var(--hp-shadow-lg, 0 8px 32px rgb(0 0 0 / 0.12), 0 2px 8px rgb(0 0 0 / 0.08));
    }

    hp-navigation-menu-content {
      background-color: var(--hp-surface, Canvas);
      color: var(--hp-text, CanvasText);
      border: 1px solid var(--hp-border, color-mix(in srgb, currentColor 20%, transparent));
      border-radius: var(--hp-radius, 0.375rem);
    }
    ```

  The `.hp-badge` class, used only by the documentation site, is also gone from `base.css`.

  `base.css` also adds the `hp-floating-in` and `hp-floating-out` keyframes, which `@headless-primitives/styles` uses to animate these panels.

- 3a3d739: Add the structural styles of `hp-callout` to `base.css`: display for its parts, and hidden callouts and dismiss buttons while `data-state="closed"`.
- a0d4812: Add structural styles for the color picker elements to `base.css`, including the visually hidden native range inputs.
- ea36d9c: Add the structural styles of `hp-command` to `base.css`: block layout, a scrollable list, filtered and hidden parts that stay hidden and a visually hidden status region.
- cbc17cd: Add the structural styles of `hp-hover-card-content` to `base.css`: a width that does not depend on its position, open and close animations, a `::before` that covers the gap to the trigger, and hidden content until the element is defined.
- e7ffa34: Add `MenuController`, a shared engine for menu panels (item focus, keyboard, typeahead, submenus, position and dismissal), and `Typeahead`. Add the structural styles of `hp-menubar` to `base.css`: the bar layout, panel positioning, and closed panels removed from layout.
- 73c44ac: Add the structural styles of `hp-meter` to `base.css`: block display for its parts, and a fill width that follows `--hp-meter-percentage`.
- cbc17cd: The `anchor` of `positionOverlay()` can now be any `OverlayAnchor`, an object with `getBoundingClientRect()` and `getClientRects()`, and not only an element. For example, one line of a link that wraps.
- ca1a256: Add `positionOverlay()`, which places a `fixed` or `absolute` overlay below its anchor, flips it above when only that side has room, and keeps it horizontally inside the viewport. It works under transformed and scaled ancestors, but not rotated or skewed ones. `hp-popover` now uses it.
- 33bc28f: Add the structural styles of `hp-resizable` to `base.css`: flex layout from `--hp-resizable-size`, clipped panels, hidden content in panels of size 0, resize cursors, and no text selection while dragging.
- f1f3390: Add the structural styles of `hp-skeleton` to `base.css`: block display, and hidden content while `data-state="loading"`. Until the element is defined, its content is hidden too, unless it has `loading="false"`.
- 20ec77a: Add the structural styles of `hp-tag-group` to `base.css`: layout of its parts, and hidden dismiss buttons while `data-state="closed"`.

### Patch Changes

- e7718bf: Mark CSS files as having side effects, so that bundlers keep their imports.
- e7718bf: Use explicit `.js` extensions in the published declarations, so that they resolve with `moduleResolution` `node16` and `nodenext`.
- a0d4812: `FocusTrap` skips hidden inputs. Focusing one does nothing, so `Tab` stopped advancing in a dialog or drawer that contained one, such as the one `hp-select` creates when it has a `name`.
- 802af16: `FocusTrap` no longer stops on elements with a negative `tabindex`. Before, `Tab` and `Shift+Tab` in a dialog, alert dialog or drawer stopped on every native control with `tabindex="-1"`, so a group with a roving tabindex, such as `hp-color-area`, took several stops instead of one.
  - The trap reads the tab stops on every `Tab`, so it follows a tab stop that moves while it is open. From a control with `tabindex="-1"` that was clicked or focused from code, `Tab` continues from its place in the document.
  - `Tab` skips elements that cannot take focus, such as hidden, inert or disabled ones. Before, it stayed on the element before them, so the controls after a closed nested dialog could not be reached.
  - Only the innermost open dialog handles `Tab`. Before, `Tab` could get stuck in a dialog nested in another one, and two dialogs open side by side overflowed the call stack.
  - The trap works inside a shadow root. Before, `Tab` stayed on the first control of a dialog placed in one, and closing it did not return the focus to its trigger.

  What this changes for existing code:
  - An active trap sets `data-hp-focus-trap` on its container. The attribute is internal: do not rely on it in styles or scripts.
  - A trap leaves the focus alone while it is inside another element with `aria-modal="true"` that is not around its container.
  - A container whose only controls have a negative `tabindex` still gets the focus on the first of them, but `Tab` no longer moves between them.

- 1499857: Make the `hidden` attribute hide every `hp-*` element. `base.css` gives most components an explicit `display`, which overrode the browser's `[hidden] { display: none }`, so 123 of the 148 elements stayed visible.

  A shared rule in `base.css` now sets `display: none !important` on any `hp-*` element that has `hidden`. It works before the component is defined and without JavaScript, and it also wins over a `display` set in your own CSS, unless your declaration uses `!important` too and has a selector of equal or higher specificity, is inside a layer or is an inline style.

  `hidden="until-found"` is left to the browser. This changes the 12 color picker, resizable and tag group elements, whose own `[hidden]` rules are gone: with `hidden="until-found"` they are no longer `display: none`, so the box stays (an `hp-tag` keeps its border, for example), and a browser without `until-found` support, which used to hide them, now shows them.

- 344f350: Make the `hidden` attribute hide the `hp-command` and `hp-hover-card` elements too. Their 11 tags were missing from the shared `[hidden]` rule of `base.css`, so a `display` set in your own CSS kept them visible: the hover card and the `hp-command` root always, and the parts of the palette until they were defined.

  The `hp-command` elements no longer have their own `[hidden]` rule. With `hidden="until-found"`, `hp-command` is left to the browser like every other element; the parts of a palette that has loaded stay `display: none`, because the palette skips them.

- 8b50838: Fix the closing transition of the `hp-select`, `hp-combobox`, `hp-dropdown-menu` and `hp-context-menu` panels in `base.css`. It was invalid when `theme.css` from `@headless-primitives/styles` was loaded, so the panels disappeared at once.

  These panels now take their duration from `--hp-duration` instead of `--hp-transition`. If you set `--hp-transition` to a plain duration to change their speed, set `--hp-duration` instead. Their transition is also turned off under `prefers-reduced-motion: reduce`.

  The panels now become visible as soon as they open, while the opacity still fades in. With `base.css` alone, an item could not take focus from an `hp-open` handler because the panel was still hidden at that moment.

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

- 596589b: `base.css` now shows the pressed state (`data-state="on"`) of a standalone `hp-toggle`. Toggles inside `hp-toggle-group` look as before.
- 333b572: Hide `hp-tree-group` in `base.css` until the elements are upgraded, so that a tree does not flash fully expanded while the page loads. Items with the `expanded` attribute show their group from the start.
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

- e7718bf: Publish `base.css`, so that `@headless-primitives/utils/base.css` can be imported.
- e7718bf: Stop publishing the declaration file of the unit tests.
- f739636: Give `hp-popover-content` a width in `base.css` that does not depend on its position: `max-content`, up to `100vw - 16px`. Before, text near the right edge wrapped again after the popover was placed, and could cover the trigger.

  It also gets `box-sizing: border-box`. Without a `border-box` reset in your page, the padding and border of the content are now part of its `width`, `min-width` and `max-width`. For example, the 200px minimum of `@headless-primitives/styles` was 234px in total.

  If you set `width` or `max-width` on `hp-popover-content` from a CSS `@layer`, as Tailwind v4 utilities do, this rule now wins because `base.css` is unlayered. Mark yours as `!important` (`w-80!` in Tailwind v4).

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
