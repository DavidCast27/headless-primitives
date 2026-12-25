---
"@headless-primitives/alert-dialog": patch
"@headless-primitives/dialog": patch
---

`hp-dialog` and `hp-alert-dialog` stay open when a component nested in their content closes, such as an `hp-select` or another dialog. Its `hp-close` event bubbled up and closed them too.

They now close only on a request from their own close, cancel or action button, or on an `hp-close`, `hp-cancel` or `hp-action` event dispatched on the dialog element itself.
