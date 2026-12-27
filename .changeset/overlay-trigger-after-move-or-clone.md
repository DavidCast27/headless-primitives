---
"@headless-primitives/dialog": patch
"@headless-primitives/alert-dialog": patch
"@headless-primitives/drawer": patch
---

Keep the trigger of `hp-dialog`, `hp-alert-dialog` and `hp-drawer` working after the element is moved in the DOM or copied with `cloneNode(true)`, and the backdrop of `hp-dialog` and `hp-drawer` closing them. Before, the trigger and the backdrop did nothing after a move, which is what reordering a keyed list or sending the element to a portal does, and they never worked in a copy.

A copy is now a component of its own. It starts closed, also when the original was open, and its generated ids are new, so `aria-controls`, `aria-labelledby` and `aria-describedby` point into the copy and no id is repeated in the document. An id set by the consumer is copied as it is.

The trigger now follows the element it is in: one added after the root or in place of the first one opens it, one taken out stops opening it, and one moved to another root opens that one.

`hp-dialog-trigger`, `hp-alert-dialog-trigger` and `hp-drawer-trigger` no longer get the `data-hp-setup` attribute, which was an internal mark and is not needed any more.
