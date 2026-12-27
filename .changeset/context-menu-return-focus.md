---
"@headless-primitives/context-menu": patch
---

Give focus back to the element that had it before the right click when `hp-context-menu` closes. Before, a right click on an area that is not focusable left focus on the page after the menu closed, and inside `hp-dialog` a second Escape did not close the dialog.

- When a click outside the menu lands on a focusable element, focus stays on that element.
- Focus goes back before `hp-select` and `hp-close` are emitted. A listener that moves focus keeps it, and a dialog opened from a listener gives focus back to the element that had it before the menu.
- Giving focus back does not scroll the page.
