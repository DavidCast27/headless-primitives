---
"@headless-primitives/color-picker": patch
---

`hp-color-swatch selectable` writes `data-hp-component` before its `tabindex`. Inside
`hp-toolbar`, the swatch no longer takes the tab stop from the first item.
