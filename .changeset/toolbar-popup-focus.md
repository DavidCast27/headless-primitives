---
"@headless-primitives/toolbar": patch
---

`hp-toolbar`: two fixes for popups inside the toolbar, such as a menu or a popover.

- After a press outside closes the popup, Tab goes back to its trigger. Before, it could go to the first item of the toolbar.
- The arrow keys, Home and End in an `input` or a `select` of the popup stay in that field. Before, they moved focus to another item of the toolbar.
