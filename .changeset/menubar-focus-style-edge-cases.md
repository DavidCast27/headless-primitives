---
"@headless-primitives/menubar": patch
"@headless-primitives/styles": patch
---

Fix focus and style edge cases of `hp-menubar`.

- A dialog opened while focus was on an item, for example with `Space` on a checkbox or radio item, returns focus to the trigger of the menu when it closes. This works with `hp-dialog`, with a native `<dialog>` and with any code that calls `focus()` on the item: `focus()` on an item of a closed menu now focuses the trigger of that menu.
- Setting `value` while focus is on the trigger of the menu that closes moves focus to the trigger of the menu that opens. This also covers an `hp-select` handler that sets `value`.
- An `hp-select` handler that replaces the trigger no longer loses focus: focus returns to the item when the handler keeps the menu open, and the menu closes onto the new trigger otherwise.
- In an iframe without focus, removing the focused item no longer takes focus from the parent page.
- `menubar.css`: checkbox and radio items inside up to two wrappers, such as `<div role="group">`, no longer overlap their mark.
