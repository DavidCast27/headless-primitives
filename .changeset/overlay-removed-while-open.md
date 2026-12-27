---
"@headless-primitives/dialog": patch
"@headless-primitives/alert-dialog": patch
"@headless-primitives/drawer": patch
---

Release the focus trap and the scroll lock when an open `hp-dialog`, `hp-alert-dialog` or `hp-drawer` is removed from the DOM. Before, Tab stopped working on the rest of the page and the page could not be scrolled, which is what happened when a framework unmounted an open dialog. The page stays locked while another dialog, alert dialog or drawer is open, and focus goes back to the element that had it before the removed one opened, if it is still in the document.

An open element that is moved in the DOM now stays open, with its focus trap and its scroll lock. Before, its content was marked closed while the page stayed locked and Tab stopped working.

A removed element keeps its open state and emits no close event: if it is inserted again, it is open, with its focus trap and its scroll lock.
