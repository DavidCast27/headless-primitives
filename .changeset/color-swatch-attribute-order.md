---
"@headless-primitives/color-picker": patch
---

`hp-color-swatch selectable` writes `data-hp-component` before its `tabindex`. On its own,
this changes nothing that a page can see. Together with the `hp-toolbar` patch of this
release, which reads that order, the swatch no longer takes the tab stop from the first
item of a toolbar. With an earlier `hp-toolbar`, the swatch behaves as before.
