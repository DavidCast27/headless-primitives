---
"@headless-primitives/alert-dialog": patch
"@headless-primitives/dialog": patch
---

`hp-dialog` and `hp-alert-dialog` stay open when a component nested in their content closes, such as an `hp-select` or another dialog. Its `hp-close` event bubbled up and closed them too.

They now close only on a request from their own close, cancel or action button, or on an `hp-close`, `hp-cancel` or `hp-action` event dispatched on the dialog element itself. Three cases that closed them before no longer do: an `hp-close` event that page code dispatches from an element inside the dialog (dispatch it on the dialog element, or call `close()`), a button inside a closed shadow root, and an `hp-dialog-close` placed directly in an `hp-alert-dialog`.

`hp-dialog` also ignores an `Escape` key press that a nested component used and cancelled. `Escape` closes an open `hp-select` or a nested dialog first, and the dialog on the next press. A component that handles `Escape` on `document`, such as `hp-popover`, is the exception: one press still closes it together with the dialog.

Closing an `hp-dialog` or `hp-alert-dialog` keeps the page locked against scrolling while another one is still open. Closing a nested one unlocked it while the outer one was still open. An `hp-drawer` is not part of this: closing one inside an open dialog still unlocks the page.
