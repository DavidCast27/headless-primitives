---
"@headless-primitives/accordion": patch
---

`hp-accordion` no longer loses the user of the keyboard.

- The arrows, `Home` and `End` skip a trigger that is disabled, hidden or `inert`. Before, the focus did not get past it. The trigger of an open panel that `single-panel` does not let the user close can still be reached.
- When the focused trigger is removed, hidden or disabled, the focus goes to the next one that can be used, or to the one before if there is none. When the page renders the items again, it goes to the trigger of the new item with the same `value`. Before, it went to `<body>`.
- These keys with Alt, Ctrl or Meta are for the browser, such as Ctrl with `Home` to go to the start of the page. Before, the accordion took them.
- A key that the page has already cancelled does not move the focus.
- A text field inside a trigger keeps its keys, and a button inside a trigger keeps its arrows, `Home` and `End`. Before, the accordion took them, and a space could not be typed in the field.
