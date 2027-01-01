# @headless-primitives/menubar

## 1.3.0

### Minor Changes

- 4785e82: `hp-menubar` now closes through the order that all the open layers of a page share. Its elements, attributes and events are the same.

  **What you may have to change**
  - **The Escape that closes a menu now reaches your page, already cancelled.** Before, the menubar stopped it. If a `keydown` handler of yours, around the menubar, on `document` or on `window`, closes something with Escape, make it ignore a key with `event.defaultPrevented`. The menu closes when the key reaches `window`, so these handlers still find it open.
  - **`stopPropagation()` on that key, above the menu, now keeps the menu open.** This includes a handler of a React app mounted on `document`. Do not stop the key, or set `value = ""` there.
  - **When a handler of `hp-select` moves the focus or opens a dialog, `hp-value-change` now comes after all the handlers of `hp-select`.** Before, it came in the middle, before the later ones.
  - **Setting `disabled` closes the open menu** and emits `hp-value-change` with an empty `value`. Before, the menu stayed open and its items still worked. Setting `value` on a disabled menubar still opens a menu.
  - **A click outside with no press before it closes the menu**: `element.click()`, or the click of a screen reader. Before, only a press did. The focus goes to the trigger if it was in the menu.

  **Fixed**
  - A menu opened with `value` from code closes with Escape, wherever the focus is. Before, it did only with the focus in the menubar. With the focus outside `<hp-menubar>`, your page does not get that key, and the focus stays where it is. With the focus on no element, it goes to the trigger.
  - With a submenu opened by the pointer and the focus still on the item that opens it, one Escape closes only the submenu. Before, it closed the whole menu.
  - One Escape closes only what opened last: with a popover open beside the menu, one key does not close both.
  - An Escape that an element inside the menu has cancelled does not close it.
  - A handler of `hp-select` that focuses a field and removes it, as a copy to the clipboard does, no longer loses the focus: it goes to the trigger.
  - When your page opens a modal of its own and sets `inert` on the rest, the Escape is for that modal.
  - `Tab` with Option, which Safari uses to reach every control, closes the menu.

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

## 1.1.3

### Patch Changes

- Publish the current build. The previous version was published by mistake with the build of the version before it, so it had none of the changes that its changelog lists. This version has them.
- Updated dependencies
  - @headless-primitives/utils@1.3.1

## 1.1.2

### Patch Changes

- b859c96: Controls inside a menu of `hp-menubar`, or of any `MenuController`, now get the keys they need. Before, the menu took them, so nothing could be typed in a filter and Space did not press a button.
  - In a text `input`, a `textarea`, a `select` or a `contenteditable` element, the menu keeps only Escape and Tab. From an `input` with a single line of text, ArrowUp and ArrowDown without Shift still move to the items, but in a number, date, time or range `input`, or one with a `list`, they change the value. ArrowLeft and ArrowRight in such a field no longer change the menu.
  - Space and Enter press a button that is not an item, Space toggles a checkbox, a radio or a switch, and Enter follows a link. Inside an item, these keys no longer activate the item directly.
  - While one of those fields has focus, moving the pointer over the items does not take it away, and does not close the submenu that has the field. No item is highlighted on hover during that time.
  - The menu ignores the keys of an input method that is composing text, and does not let them reach the elements around it. So Escape cancels the composition without closing the menu or a dialog that contains it.

- 5fece64: `hp-menubar`: a click on an item now selects it also when a `click` listener on that item calls `stopPropagation()`, replaces the child that was clicked or removes the item. Before, the menu stayed open and no `hp-select` was emitted. The same applies to checkbox and radio items, and to a click on a submenu trigger. A listener on the item that calls `stopImmediatePropagation()` still keeps it from being selected.
  - When a `click` listener or an `hp-change` handler removed the item, `hp-select` is emitted on the item and also on its panel, so that listeners on the menubar get it once. `detail.item` is the item.
  - When a `click` listener removed a checkbox item, its `hp-change` is emitted only on that item. When it removed a radio item, the group does not change.
  - An item is now activated right after its own `click` listeners. A listener inside the item, such as one on a button, can still prevent that with `stopPropagation()`. A listener on an element between the item and its panel no longer can. The same applies to `MenuController`.

- Updated dependencies [7b84c32]
- Updated dependencies [65d8c34]
- Updated dependencies [65d8c34]
- Updated dependencies [b859c96]
- Updated dependencies [5fece64]
  - @headless-primitives/utils@1.3.0

## 1.1.1

### Patch Changes

- a51a28a: Fix focus and style edge cases of `hp-menubar`.
  - A dialog opened while focus was on an item, for example with `Space` on a checkbox or radio item, returns focus to the trigger of the menu when it closes. This works with `hp-dialog`, with a native `<dialog>` and with any code that calls `focus()` on the item: `focus()` on an item of a closed menu now focuses the trigger of that menu.
  - Setting `value` while focus is on the trigger of the menu that closes moves focus to the trigger of the menu that opens. This also covers an `hp-select` handler that sets `value`.
  - An `hp-select` handler that replaces the trigger no longer loses focus: focus returns to the item when the handler keeps the menu open, and the menu closes onto the new trigger otherwise.
  - In an iframe without focus, removing the focused item no longer takes focus from the parent page.
  - `menubar.css`: checkbox and radio items inside up to two wrappers, such as `<div role="group">`, no longer overlap their mark.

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

## 1.1.0

### Minor Changes

- e7ffa34: **New:** `@headless-primitives/menubar` adds `<hp-menubar>` and its parts, a headless desktop-style menu bar following the WAI-ARIA menubar pattern. Menus support nested submenus, checkbox and radio items, typeahead, RTL and automatic panel placement. Focus moves to the real triggers and items. It emits `hp-value-change`, `hp-select` and `hp-change`.

### Patch Changes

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
