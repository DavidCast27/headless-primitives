---
"@headless-primitives/select": patch
"@headless-primitives/combobox": patch
"@headless-primitives/dropdown-menu": patch
"@headless-primitives/context-menu": patch
"@headless-primitives/utils": patch
---

Mark the highlighted item of `hp-select`, `hp-combobox`, `hp-dropdown-menu` and `hp-context-menu` with `data-highlighted`, and make it visible. Before, the item that the arrow keys reach was only named by `aria-activedescendant` on the trigger, the input or the content: it had no attribute and no focus, so it looked like every other item and no selector could style it.

- The attribute is on the item that `aria-activedescendant` names while the list or the menu is open, and on no item while it is closed. It moves with the highlight, and leaves an item that is removed (in `hp-combobox`, at its next update: a key that filters, an open or a close).
- `base.css` draws the focus ring on `hp-select-item[data-highlighted]` and `hp-combobox-option[data-highlighted]`, and adds it to the background that `hp-dropdown-menu-item[data-highlighted]` and `hp-context-menu-item[data-highlighted]` already had. Those two rules never matched before, because nothing set the attribute.
