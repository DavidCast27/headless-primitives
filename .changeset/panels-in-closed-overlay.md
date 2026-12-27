---
"@headless-primitives/dialog": patch
"@headless-primitives/alert-dialog": patch
"@headless-primitives/drawer": patch
"@headless-primitives/utils": patch
---

When an `hp-dialog`, `hp-alert-dialog` or `hp-drawer` closes, in any way, the panels open in its content now close first: `hp-popover`, `hp-select`, `hp-combobox`, `hp-dropdown-menu`, `hp-context-menu` and `hp-navigation-menu`. Before, one closed with `close()` or `hide()`, or with the keyboard on its close button, left them open, and they were visible the next time it opened.

Each panel emits its own `hp-close` before the one of the dialog (`hp-hide` for a drawer). The event bubbles, so a listener on the dialog also gets it: one that must react only to its own dialog should check `event.target`.

This matters most for a listener that opens the dialog again. Without that check it now runs in the middle of the close, for the event of a panel: the dialog emits an extra `hp-open` and two `hp-close`, and with `{ once: true }` it ends closed, where before it ended open.

After a click outside or on the close button with a select or a dropdown menu open, focus now goes back to the element that opened the dialog. Before, it was lost.

A dialog, alert dialog or drawer that closes no longer gives focus back to an element of its own hidden content. This happened when it was opened again while it was still closing, and an `hp-combobox` there opened its list.
