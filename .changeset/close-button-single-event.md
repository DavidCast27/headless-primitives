---
"@headless-primitives/dialog": patch
"@headless-primitives/drawer": patch
---

Emit `hp-close` once when an `hp-dialog` is closed with `hp-dialog-close`, and `hp-hide` once when an `hp-drawer` is closed with `hp-drawer-close`. The close button emitted an event of its own with the same name, which bubbled to the listeners of the root after the one that the root emits, so a listener on the dialog or the drawer ran twice per close.

`hp-dialog-close` and `hp-drawer-close` no longer emit `hp-close` or `hp-hide`. Listen for the event on `hp-dialog` or `hp-drawer`, where it now arrives once whatever closes it, or for `click` and `keydown` on the button to react to the button alone. The button closes on the same clicks and key presses as before.

An `hp-close` that your own code dispatches on `hp-dialog-close` no longer closes the dialog. To close from code, call `close()` on `hp-dialog` and `hide()` on `hp-drawer` instead of dispatching `hp-close` or `hp-hide` on the close button.
