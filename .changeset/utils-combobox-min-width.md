---
"@headless-primitives/utils": patch
---

`base.css` gives `hp-combobox-content` a `min-width: 100%`, as it does for `hp-select-content`. The component no longer writes it in the `style` of the list.
