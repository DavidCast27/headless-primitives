---
"@headless-primitives/dialog": patch
"@headless-primitives/alert-dialog": patch
"@headless-primitives/drawer": patch
"@headless-primitives/utils": patch
---

A click outside two nested `hp-dialog` or `hp-drawer` now closes the one on top. Before, it closed the outer one and left the inner one open and visible, with its focus trap, on a page that scrolled again. With an `hp-alert-dialog` on top the click closes nothing, as an alert dialog does not close on a click outside.

When an `hp-dialog`, `hp-alert-dialog` or `hp-drawer` closes, in any way, the dialogs, alert dialogs and drawers open in its content close first. Each one emits its own `hp-close` or `hp-hide`, and focus goes back to the element that opened the outer one. These events bubble: on `outer.close()` with an inner dialog open, a listener on the outer dialog now gets two `hp-close`, the one of the inner dialog and then its own (before: one), and a listener on the inner dialog gets one (before: none). A listener that must react only to its own dialog should check `event.target`.

Each of the three now finds its own trigger, content and backdrop when another one of the same kind is nested in its content, whatever their order in the markup. Before, with the backdrop written after the content, opening the outer one opened the backdrop of the nested one, and a click outside closed nothing.
