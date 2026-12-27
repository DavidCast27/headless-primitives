---
"@headless-primitives/drawer": patch
"@headless-primitives/dialog": patch
"@headless-primitives/alert-dialog": patch
---

Close one layer at a time when an `hp-drawer` is nested with another component. An `hp-drawer` no longer closes on an Escape that a component in its content already used, such as an open `hp-select`, `hp-dropdown-menu`, `hp-dialog` or another `hp-drawer`. Escape with an `hp-alert-dialog` open in the drawer closes nothing. This holds for any Escape that is already cancelled, so an input of yours that calls `preventDefault()` on Escape now keeps the drawer open, as it already did in `hp-dialog`.

An `hp-hide` event now closes only the drawer it belongs to: the one it is dispatched on, or the closest one around the element that dispatches it. Before, the `hp-hide` of a nested drawer also closed the outer one.

The page stays locked while any `hp-drawer`, `hp-dialog` or `hp-alert-dialog` is open. Before, closing a drawer unlocked the page behind another open one, and so did closing a dialog or an alert dialog while a drawer was open.
