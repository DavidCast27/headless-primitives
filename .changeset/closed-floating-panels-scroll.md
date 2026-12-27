---
"@headless-primitives/utils": patch
---

The closed panels of select, combobox, dropdown-menu, context-menu and popover no longer make the page or a scroll container scroll. `base.css` hid `hp-select-content`, `hp-combobox-content`, `hp-dropdown-menu-content` and `hp-context-menu-content` with `visibility: hidden`, which keeps their box in the layout; `hp-popover-content` had the same effect inside a transformed ancestor, such as an open dialog. They now get `display: none` when the closing fade ends, so exit animations still run.

If you style these panels: keep a `display` of your own to the open state, and give a `transition` of your own that applies to the closed panel `display` with `allow-discrete`, or the panel disappears before its exit animation. A panel that your CSS already hid with `display: none` now fades out before it closes. In browsers that do not transition `display` with `transition-behavior: allow-discrete` the panels close without the fade.

`hp-tooltip-content` and `hp-hover-card-content` are not changed: a closed tooltip can still add scroll, and a closed hover card can inside a transformed ancestor.
