---
"@headless-primitives/toggle-group": patch
---

`hp-toggle-group` no longer loses the user of the keyboard.

- When the focused toggle is removed, hidden or disabled, the focus goes to the next one that can be used, or to the one before if there is none. When the page renders the toggles again, it goes to the new one with the same `value`. Before, it went to `<body>`.
- From right to left, `ArrowLeft` goes to the next toggle of a horizontal group and `ArrowRight` to the one before. Before, they were reversed.
- The arrows with Alt, Ctrl or Meta are for the browser, such as Alt with the left arrow to go back. Before, the group took them.
- An arrow, `Home` or `End` that the page has already cancelled does not move the focus.

Inside an `hp-toolbar` with the same orientation, the arrows are still the ones of the toolbar, which does not do the second and the third yet.
