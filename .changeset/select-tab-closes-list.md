---
"@headless-primitives/select": patch
---

`hp-select`: Tab and Shift+Tab now leave an open list. Before, Tab moved focus to the first option and the list stayed open, and Shift+Tab moved focus away from a list that stayed open.

- The highlighted option is selected, as with Enter, and the list closes. `hp-change` is emitted when the value changes, and then `hp-close`. With no highlighted option, the list closes and the value stays.
- Focus goes to the control after the select, or before it with Shift+Tab. It is the same after the list is opened with the mouse or with the keyboard, and with focus on an option.
- Inside `hp-dialog`, focus stays in the dialog.
