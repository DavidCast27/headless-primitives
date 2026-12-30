---
"@headless-primitives/utils": patch
"@headless-primitives/menubar": patch
---

Controls inside a menu of `hp-menubar`, or of any `MenuController`, now get the keys they need. Before, the menu took them, so nothing could be typed in a filter and Space did not press a button.

- In a text `input`, a `textarea`, a `select` or a `contenteditable` element, the menu keeps only Escape and Tab. From an `input` with a single line of text, ArrowUp and ArrowDown still move to the items. ArrowLeft and ArrowRight in such a field no longer change the menu.
- Space and Enter press a button that is not an item, Space toggles a checkbox, a radio or a switch, and Enter follows a link. Inside an item, these keys no longer activate the item directly.
- While one of those fields has focus, moving the pointer over the items does not take it away, and does not close the submenu that has the field.
- The menu ignores the keys of an input method that is composing text.
