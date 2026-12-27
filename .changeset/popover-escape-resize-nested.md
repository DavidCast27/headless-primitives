---
"@headless-primitives/popover": patch
---

`hp-popover` now takes into account a dialog around it or inside it.

- One `Escape` closes one level. With focus on the trigger or in the content, the popover cancels the `Escape` that closes it before an `hp-dialog` around it gets the key: the dialog stays open and the next `Escape` closes it. Before, both closed and focus went to the trigger of the dialog.
- The popover stays open on an `Escape` that something in its content already cancelled: an open `hp-select` or `hp-dropdown-menu`, an `hp-dialog` or `hp-drawer`, a nested `hp-popover`, or a `keydown` listener of the page that calls `preventDefault()`. Before, the popover closed as well. An `hp-alert-dialog` opened from the content cancels every `Escape`, so the popover no longer closes under it.
- Scrolling or resizing the window does not close the popover while an `hp-dialog`, `hp-alert-dialog` or `hp-drawer` opened from its content is open. Before, the popover closed and left the modal open inside its hidden content, with the focus trap and the scroll lock. Once the modal is closed, scroll and resize close the popover again.

With focus outside the popover, `Escape` closes it as before. An `hp-drawer` around the popover still closes on the same `Escape`, until the drawer ignores a cancelled `Escape` as `hp-dialog` does.
