---
"@headless-primitives/utils": patch
"@headless-primitives/dialog": patch
"@headless-primitives/alert-dialog": patch
"@headless-primitives/drawer": patch
---

A click on plain text in an open dialog, alert dialog or drawer no longer moves the focus to `<body>`. Before, `Escape` stopped closing the dialog or drawer after that click, and the next `Tab` went to a dialog underneath or skipped the first control of a nested one.

- `FocusTrap` sets `tabindex="-1"` on its container while it is active, unless the container already has a `tabindex`, and removes it when it is deactivated. The click focuses the content, so `Escape` closes the dialog or drawer on top and `Tab` and `Shift+Tab` go to its first and last tab stop. `Tab` does not stop on the content.
- With the focus outside every open dialog, alert dialog and drawer, only the one on top handles `Tab`: the one that opened last or, when others are nested in it, the innermost of them. Before, the one that opened first took the focus, and with a nested one the same key press moved the focus twice.

What this changes for existing code:

- The content element has `tabindex="-1"` while it is open and can be `document.activeElement`.
- `base.css` draws no focus ring on that element while its `tabindex` is `-1`, also when the `tabindex="-1"` is yours. Without that, the ring of `[data-hp-component]:focus-visible` would appear around the whole dialog when Shift, an arrow key or a character key is pressed after a click on its text. To show it, add a `:focus-visible` rule for the content after `base.css` with a class or attribute selector, for example `[data-hp-component="dialog-content"]:focus-visible { outline: 2px solid; }`. A rule with only the tag name does not win, as it does not win over `[data-hp-component]:focus-visible` either.
