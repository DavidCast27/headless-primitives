# @headless-primitives/hover-card

## 1.3.0

### Minor Changes

- 80acbc1: `hp-hover-card` now closes through the order that all the open layers of a page share, and the keyboard can open it with any trigger. The elements, attributes, delays, events and `detail` are the same, but it closes in more cases. Look at these first.

  **What you may have to change**
  - **`open = false` also closes what is open inside the card**, such as an `hp-popover`, `hp-select` or `hp-dialog`, and each one emits its own event. Before, it stayed open and hidden, and it was there again the next time. If you closed it first, you do not need to. An overlay of your own, marked with `data-hp-overlay-content`, is not closed.
  - **When something around the card closes, such as an `hp-popover`, the card closes too** and emits `hp-open-change`. Before, it stayed open and hidden.
  - **An Escape with the focus inside the card goes on to the elements around it**, already cancelled, and the card closes when the key gets to `window`. Before, the key stopped at the card. If a listener of yours closes something else with Escape, check `event.defaultPrevented`. One that calls `stopPropagation()` keeps the card open.
  - **A click outside with no `pointerdown` before it closes the card**, such as `element.click()` or the click of assistive technology. So does `Enter` or `Space` on a button elsewhere, also while the pointer holds the card open. A simulated click with a `detail` above 0 and no `pointerdown` closes nothing.
  - **A click inside `<hp-hover-card>` but outside its trigger and its content closes the card.** Before, everything inside the element counted as the card.
  - With an overlay of your own open in the card, and the card inside an `hp-popover`, one Escape closes the popover and the card. Cancel the key in your overlay to use it there.
  - A `disabled` attribute set on an open `<hp-hover-card>`, which has no such property, closes it.

  **Fixed**
  - The trigger is a tab stop when the keyboard reaches nothing in it: its controls are hidden, not rendered, inside `inert`, disabled by a `<fieldset>`, or have `tabindex="-1"`. Before, the focus skipped the trigger and the keyboard could not open the card. An item of a toolbar, or of another group that moves with the arrow keys, still counts as a control.
  - When the card closes with the focus in it, the focus goes to the first control of the trigger that takes it. Before, it was lost if the first one was hidden.
  - A keyboard focus on a control in the shadow root of another element opens the card and holds it open. In a closed shadow root the browser does not say how the focus got there, so a mouse click on that control holds the card open too.
  - One Escape closes only what opened last. With an `hp-popover` that opened later beside the card, the popover closes first.
  - The Escape that cancels a text in composition no longer closes the card in Safari.
  - A drag that starts outside and ends on the card no longer closes it.
  - An open card inside an element with `inert` leaves the Escape to your page: when your page opens a modal of its own and sets `inert` on the rest, the key is for that modal.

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

- Updated dependencies [7b84c32]
- Updated dependencies [65d8c34]
- Updated dependencies [65d8c34]
- Updated dependencies [b859c96]
- Updated dependencies [5fece64]
  - @headless-primitives/utils@1.3.0

## 1.1.1

### Patch Changes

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

- cbc17cd: **New:** `@headless-primitives/hover-card`, a non-modal preview that opens while the pointer or the keyboard focus rests on a trigger. It ships `hp-hover-card`, `hp-hover-card-trigger` and `hp-hover-card-content`, with `open`, `default-open`, `open-delay`, `close-delay` and `align`, and emits `hp-open-change` with `{ open }`. Escape and an outside click close it. It does not open on touch, so keep essential content out of it.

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
