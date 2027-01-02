---
"@headless-primitives/utils": patch
---

`base.css` gives `hp-combobox-content` a `min-width: 100%`, as it does for `hp-select-content`. The component no longer writes it in the `style` of the list. It also has `box-sizing: border-box`, so a list with a border or padding is as wide as the field, and a `width` or `max-height` of the page includes them.
