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
"@headless-primitives/toggle-group": patch
"@headless-primitives/toggle": patch
"@headless-primitives/toolbar": patch
"@headless-primitives/tooltip": patch
"@headless-primitives/tree": patch
"@headless-primitives/utils": patch
"@headless-primitives/visually-hidden": patch
---

Every package now loads with `require()`, and TypeScript finds its types there.

- 25 packages had no `require` entry in `exports`, so `require("@headless-primitives/select")` failed with `ERR_PACKAGE_PATH_NOT_EXPORTED`. All of them now have one, as `@headless-primitives/dialog` already did. This matters for bundlers and test runners that load packages with `require`. A runtime that does not read the `module-sync` condition gets `dist/index.umd.cjs`, which needs a DOM. Node 22.12 or later, and Node 20 from 20.19, gets the ES module and needs none.
- CommonJS code in TypeScript now gets types. Each package publishes CommonJS declarations (`dist/*.d.cts`) for the `require` condition. Before, `require` was typed as `any`, and in `stepper`, `tabs` and `utils` it did not compile with `moduleResolution: "node16"`.
- **CommonJS projects that use `moduleResolution` `node16` or `nodenext` on TypeScript older than 5.3 stop compiling.** This is a project that TypeScript compiles to CommonJS with one of those two settings, whether its code says `require` or `import`. The new declarations use an import attribute that those versions cannot parse, so they report `error TS1005` in `utils/dist/headless-element.d.cts`, and `skipLibCheck` does not hide it. Update TypeScript to 5.3 or later. CommonJS projects with the classic `moduleResolution: "node"` keep compiling.
- ES module projects are not affected, on any TypeScript version: `import` resolves the same files as before.
