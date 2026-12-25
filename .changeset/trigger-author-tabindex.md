---
"@headless-primitives/accordion": patch
"@headless-primitives/alert-dialog": patch
"@headless-primitives/collapsible": patch
"@headless-primitives/dialog": patch
"@headless-primitives/drawer": patch
"@headless-primitives/dropdown-menu": patch
"@headless-primitives/navigation-menu": patch
"@headless-primitives/popover": patch
"@headless-primitives/select": patch
"@headless-primitives/toolbar": patch
"@headless-primitives/tooltip": patch
"@headless-primitives/utils": patch
---

Keep the `tabindex` that the page sets on `hp-dialog-trigger`, `hp-alert-dialog-trigger`, `hp-drawer-trigger`, `hp-collapsible-trigger` and `hp-accordion-trigger`. Before, each of them replaced it with `0` every time it was connected. For example, `tabindex="-1"` on a trigger that wraps a native button did not remove the second tab stop. A trigger without `tabindex` still gets `tabindex="0"`.

Inside `hp-toolbar`:

- One of these five triggers that is moved within the toolbar keeps the `tabindex` that the toolbar wrote, so the move no longer adds a second tab stop. A trigger that is removed and inserted again later still adds one until an item gets focus, as before.
- A trigger that leaves a toolbar gets back the `tabindex` it would have outside: the one of the page, or `0` if there was none. This now also holds for a trigger that was enabled inside the toolbar. `hp-navigation-menu-trigger`, and the select, dropdown menu, popover and tooltip triggers when they had `role="button"` or `role="combobox"`, kept the `-1` that they got there.

With `hp-toolbar`, all this needs the `@headless-primitives/toolbar` of this release: with an older one, a trigger that leaves the toolbar can keep `-1`.

What stays as before:

- A trigger taken out of an `hp-toolbar` that is itself no longer in the document, and a copy made with `cloneNode`, keep the `-1`, as every other toolbar item does.
- A trigger gets `0` in place of the `tabindex` of the page when it leaves as the tab stop of the toolbar, and when it leaves while it is disabled. So does one of the five triggers above that has `disabled`, `role` and `tabindex` in the markup, when it is defined before `hp-toolbar` or inserted into a toolbar that is already there.
- A trigger whose `tabindex` was removed gets `0` the next time it is connected.

`@headless-primitives/utils` adds the internal `takeTabindexOutsideToolbar()`, which `hp-toolbar` uses to read that value. The other trigger packages change only because they bundle `syncTriggerTabindex()`.
