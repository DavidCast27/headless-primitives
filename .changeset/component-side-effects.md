---
"@headless-primitives/accordion": patch
"@headless-primitives/alert-dialog": patch
"@headless-primitives/avatar": patch
"@headless-primitives/badge": patch
"@headless-primitives/breadcrumb": patch
"@headless-primitives/button": patch
"@headless-primitives/carousel": patch
"@headless-primitives/checkbox": patch
"@headless-primitives/collapsible": patch
"@headless-primitives/combobox": patch
"@headless-primitives/context-menu": patch
"@headless-primitives/dialog": patch
"@headless-primitives/drawer": patch
"@headless-primitives/dropdown-menu": patch
"@headless-primitives/field": patch
"@headless-primitives/fieldset": patch
"@headless-primitives/label": patch
"@headless-primitives/navigation-menu": patch
"@headless-primitives/pin-input": patch
"@headless-primitives/popover": patch
"@headless-primitives/progress": patch
"@headless-primitives/radio-group": patch
"@headless-primitives/scroll-area": patch
"@headless-primitives/select": patch
"@headless-primitives/separator": patch
"@headless-primitives/slider": patch
"@headless-primitives/stepper": patch
"@headless-primitives/switch": patch
"@headless-primitives/tabs": patch
"@headless-primitives/toast": patch
"@headless-primitives/toggle-group": patch
"@headless-primitives/toolbar": patch
"@headless-primitives/tooltip": patch
"@headless-primitives/tree": patch
---

Mark the package as having side effects, so that bundlers keep a bare import such as `import "@headless-primitives/<component>"`, which registers the custom element.

Server-side rendering: because the import is now kept, it also runs in server bundles, where the bundled browser build of Lit throws `ReferenceError: HTMLElement is not defined`. Load the components only on the client, for example with a dynamic `import()` that the server build skips.
