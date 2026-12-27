---
"@headless-primitives/select": patch
"@headless-primitives/dropdown-menu": patch
---

The items of `hp-select` and `hp-dropdown-menu` leave the tab order when the panel closes. Before, the first enabled item kept `tabindex="0"`, so a Tab pressed while the closed panel was still fading out moved focus to that item instead of the next control of the page, and focus was lost when the panel was hidden. The first enabled item gets `tabindex="0"` again when the panel opens.
