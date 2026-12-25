---
"@headless-primitives/accordion": patch
"@headless-primitives/alert-dialog": patch
"@headless-primitives/collapsible": patch
"@headless-primitives/dialog": patch
"@headless-primitives/drawer": patch
---

Keep the `tabindex` that the page sets on `hp-dialog-trigger`, `hp-alert-dialog-trigger`, `hp-drawer-trigger`, `hp-collapsible-trigger` and `hp-accordion-trigger`. Before, each of them replaced it with `0` every time it was connected. For example, `tabindex="-1"` on a trigger that wraps a native button did not remove the second tab stop.

- A trigger without `tabindex` still gets `tabindex="0"`.
- Inside `hp-toolbar`, a trigger that is connected again no longer adds a second tab stop, and it gets back the `tabindex` of the page when it leaves the toolbar.

A trigger whose `tabindex` was removed gets `0` the next time it is connected. A trigger taken out of an `hp-toolbar` that is no longer in the document keeps the `-1` that the toolbar wrote, as every other toolbar item does.
