---
"@headless-primitives/accordion": minor
"@headless-primitives/alert-dialog": minor
"@headless-primitives/aspect-ratio": minor
"@headless-primitives/avatar": minor
"@headless-primitives/badge": minor
"@headless-primitives/breadcrumb": minor
"@headless-primitives/button": minor
"@headless-primitives/callout": minor
"@headless-primitives/carousel": minor
"@headless-primitives/checkbox": minor
"@headless-primitives/collapsible": minor
"@headless-primitives/color-picker": minor
"@headless-primitives/combobox": minor
"@headless-primitives/command": minor
"@headless-primitives/context-menu": minor
"@headless-primitives/dialog": minor
"@headless-primitives/drawer": minor
"@headless-primitives/dropdown-menu": minor
"@headless-primitives/field": minor
"@headless-primitives/fieldset": minor
"@headless-primitives/hover-card": minor
"@headless-primitives/label": minor
"@headless-primitives/menubar": minor
"@headless-primitives/meter": minor
"@headless-primitives/navigation-menu": minor
"@headless-primitives/pin-input": minor
"@headless-primitives/popover": minor
"@headless-primitives/progress": minor
"@headless-primitives/radio-group": minor
"@headless-primitives/resizable": minor
"@headless-primitives/scroll-area": minor
"@headless-primitives/select": minor
"@headless-primitives/separator": minor
"@headless-primitives/skeleton": minor
"@headless-primitives/slider": minor
"@headless-primitives/stepper": minor
"@headless-primitives/switch": minor
"@headless-primitives/tabs": minor
"@headless-primitives/tag-group": minor
"@headless-primitives/toast": minor
"@headless-primitives/toggle": minor
"@headless-primitives/toggle-group": minor
"@headless-primitives/toolbar": minor
"@headless-primitives/tooltip": minor
"@headless-primitives/tree": minor
"@headless-primitives/utils": minor
"@headless-primitives/visually-hidden": minor
---

**The ES module of each package no longer runs on its own in a browser, and Lit now comes from your install.** `dist/index.js` imports `lit` and the other `@headless-primitives/*` packages instead of containing them. That is why this is a minor release.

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
