---
"@headless-primitives/utils": patch
"@headless-primitives/dialog": patch
"@headless-primitives/alert-dialog": patch
"@headless-primitives/drawer": patch
---

`FocusTrap` no longer stops on elements with a negative `tabindex`. Before, `Tab` and `Shift+Tab` in a dialog, alert dialog or drawer stopped on every native control with `tabindex="-1"`, so a group with a roving tabindex, such as `hp-color-area`, took several stops instead of one.

The trap now reads the tab stops on every `Tab`, so it follows a tab stop that moves while it is open. From a control with `tabindex="-1"` that was clicked or focused from code, `Tab` continues from its place in the document.
