---
"@headless-primitives/select": patch
---

`hp-select`: Tab and Shift+Tab now leave an open list.

- Tab and Shift+Tab close the list, and focus goes to the control after the select, or before it. Before, Tab moved focus to the first option and the list stayed open, and Shift+Tab moved focus away from a list that stayed open. Inside `hp-dialog`, focus stays in the dialog. Option+Tab on macOS does the same as Tab.
- They select the highlighted option, as Enter does, only when the arrow keys, Home or End took the highlight there since the list opened. Then `hp-change` is emitted when the value changes, and `hp-close` after it. Otherwise the list closes and the value stays: opening a list and leaving it with Tab selects nothing.
- Tab also closes the list of a select that was disabled while the list was open, and selects nothing.
