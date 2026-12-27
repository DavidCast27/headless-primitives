---
"@headless-primitives/utils": patch
"@headless-primitives/dialog": patch
"@headless-primitives/alert-dialog": patch
"@headless-primitives/drawer": patch
---

Keep the focus in the outer dialog when a nested dialog, alert dialog or drawer closes and the element that opened it cannot take the focus back. Before, when that element was disabled, hidden or removed while the nested one was open, the focus went to `<body>`: `Escape` did not close the outer dialog or drawer until `Tab` brought the focus back in.

When `FocusTrap` is deactivated and no open trap or modal gets the focus, the focus now moves into the trap that is on top of the ones still active: to its first tab stop, to its first focusable element out of the Tab order when no tab stop takes focus, or to its container when nothing in it does. The page does not scroll to that element. This also covers a dialog that is opened from an outer one and is beside it in the document.

A trigger whose `disabled` property was set just before the nested dialog closes does not get the focus back either: it would take it and lose it once the attribute is set.

The element that opened the nested dialog still gets the focus back when it can take it, and the focus stays in a third dialog that is open on top when the one under it closes. A dialog that closes with no other dialog, alert dialog or drawer open is unchanged: if its trigger cannot take the focus back, the focus goes to `<body>`.
