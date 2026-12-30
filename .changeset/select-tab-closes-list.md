---
"@headless-primitives/select": patch
---

`hp-select`: Tab and Shift+Tab now leave an open list, and the options are no longer tab stops.

- Tab and Shift+Tab close the list, and focus goes to the control after the select, or before it. Before, Tab moved focus to the first option and the list stayed open, and Shift+Tab moved focus away from a list that stayed open. Inside `hp-dialog`, focus stays in the dialog. Option+Tab on macOS does the same as Tab.
- They select the highlighted option, as Enter does, only when the arrow keys, Home or End took the highlight there since the list opened. Then `hp-change` is emitted when the value changes, and `hp-close` after it. Otherwise the list closes and the value stays: opening a list and leaving it with Tab selects nothing.
- Tab also closes the list of a select that was disabled while the list was open, and selects nothing.
- No option has `tabindex="0"` while the list is open. Before, the first enabled option had it.
- While the list is open, a press on an option, or on a part of the select that is not a control, such as a disabled option, a label or the padding of the list, leaves focus on the trigger. Before, focus went to the option or to the page, and Tab went on from there with the list open. The click still selects the option.
- To keep focus there, the select cancels the `mousedown` of that press: `defaultPrevented` is true for the listeners of the page, and the text of the open list cannot be selected with the mouse. The press on the trigger, on a link, a button or a field inside the select, and on an element with `draggable="true"` or inside one, is not cancelled: these take focus and start a drag as before.
