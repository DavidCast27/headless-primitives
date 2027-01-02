---
"@headless-primitives/stepper": patch
---

`hp-stepper` no longer loses the user of the keyboard.

- From right to left, `ArrowLeft` goes to the next step and `ArrowRight` to the one before. Before, they were reversed.
- When the focused step is removed or hidden, or a `linear` stepper goes back and the step cannot be reached any more, the focus goes to the active step. If that one cannot be used, it goes to a step beside it, which does not become active. When the page renders the steps again, the focus goes to the new active one. Before, the focus went to `<body>`, or stayed on the step that could not be reached.
- `Tab` can always enter the list while a step can be used. Before, it could not if the active step was hidden or `inert`, or after `complete()`.
- The arrows, `Home` and `End` skip a step that is hidden or `inert`. Before, they made it active and the focus did not move.
- The arrows count from the focused step, which may not be the active one. Before, they counted from the active one, and after `complete()` they always went to the same step.
- `Enter` and `Space` make the focused step active.
- The arrows, `Home` and `End` with Alt, Ctrl or Meta are for the browser, and those that the page has already cancelled do nothing. The ones of a text field inside a step are for the field.
