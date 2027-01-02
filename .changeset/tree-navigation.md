---
"@headless-primitives/tree": patch
---

`hp-tree` no longer loses the user of the keyboard.

- When the focused item is removed, the focus goes to the next one that can be used, or to the one before if there is none. When the page renders the items again, it goes to the new one with the same `value`. When an item closes over the focused one, it goes to the item that closes, and when the focused one is hidden inside another, to the one that holds it. Before, it went to `<body>`.
- The keys skip the items that are hidden or `inert`. Before, they did not get past them, and `Tab` could not enter the tree if its first or its selected item was hidden.
- While the focus is in the tree, its tab stop is the focused item, so `Tab` and `Shift+Tab` always leave the tree. Before, they could stop at the selected item first. From outside, `Tab` enters through the selected item as before. If none is selected, or with `multi-select`, it enters through the last one that had the focus, and not through the first.
- From right to left, `ArrowLeft` opens an item and goes into it, and `ArrowRight` closes it and goes to its parent. Before, they were reversed.
- The arrows, `Home` and `End` with Alt, Ctrl or Meta are for the browser, such as Alt with the left arrow to go back. `Enter` and Space still work with any of them.
- A field in an item keeps its keys, a toggle group in an item keeps the ones that it uses, such as `Home`, and a button or a link keeps `Enter` and Space. Before, the tree took them, so the user could not move in the field or press the button. The click of the button still gets to the item, as with the mouse.
