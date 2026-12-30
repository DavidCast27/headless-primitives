---
"@headless-primitives/accordion": patch
"@headless-primitives/alert-dialog": patch
"@headless-primitives/aspect-ratio": patch
"@headless-primitives/avatar": patch
"@headless-primitives/badge": patch
"@headless-primitives/breadcrumb": patch
"@headless-primitives/button": patch
"@headless-primitives/callout": patch
"@headless-primitives/carousel": patch
"@headless-primitives/checkbox": patch
"@headless-primitives/collapsible": patch
"@headless-primitives/color-picker": patch
"@headless-primitives/combobox": patch
"@headless-primitives/command": patch
"@headless-primitives/context-menu": patch
"@headless-primitives/dialog": patch
"@headless-primitives/drawer": patch
"@headless-primitives/dropdown-menu": patch
"@headless-primitives/field": patch
"@headless-primitives/fieldset": patch
"@headless-primitives/hover-card": patch
"@headless-primitives/label": patch
"@headless-primitives/menubar": patch
"@headless-primitives/meter": patch
"@headless-primitives/navigation-menu": patch
"@headless-primitives/pin-input": patch
"@headless-primitives/popover": patch
"@headless-primitives/progress": patch
"@headless-primitives/radio-group": patch
"@headless-primitives/resizable": patch
"@headless-primitives/scroll-area": patch
"@headless-primitives/select": patch
"@headless-primitives/separator": patch
"@headless-primitives/skeleton": patch
"@headless-primitives/slider": patch
"@headless-primitives/stepper": patch
"@headless-primitives/switch": patch
"@headless-primitives/tabs": patch
"@headless-primitives/tag-group": patch
"@headless-primitives/toast": patch
"@headless-primitives/toggle": patch
"@headless-primitives/toggle-group": patch
"@headless-primitives/toolbar": patch
"@headless-primitives/tooltip": patch
"@headless-primitives/tree": patch
"@headless-primitives/utils": patch
"@headless-primitives/visually-hidden": patch
---

Every package can now be imported in Node without a DOM. Before, the import failed with `ReferenceError: HTMLElement is not defined`, so a module that used a package could not load on the server of a framework that renders there. Only importing is supported on the server: the components do not render there, and the elements are registered when the browser loads the package.

- `dist/index.js` no longer contains `lit` or the other `@headless-primitives/*` packages: it imports them. They were already in `dependencies`, so you install nothing new, and a bundler resolves them like any other import. An app now gets one copy of Lit and of `utils`, where each package brought its own: the 47 files go from 1,953 kB to 415 kB in total, before minification.
- That file no longer loads alone in a `<script type="module">` tag, because a browser cannot resolve those imports. Without a bundler, use an import map or load `dist/index.umd.cjs`, which still contains everything.
- `dist/index.umd.cjs` is about 7 kB smaller in most packages. It had part of Lit twice.
- Outside a production build, bundlers and test runners now select the development build of Lit, which logs `Lit is in dev mode` once. Before, the packages always carried the production build.
- `require()` of a package also works in Node without a DOM, from Node 22.12. There it loads `dist/index.js`, through the `module-sync` condition of `exports`, and returns the same classes as `import`. Runtimes that cannot `require` an ES module still get `dist/index.umd.cjs`, which needs a DOM.
