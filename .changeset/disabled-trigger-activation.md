---
"@headless-primitives/alert-dialog": patch
"@headless-primitives/collapsible": patch
"@headless-primitives/dialog": patch
"@headless-primitives/drawer": patch
"@headless-primitives/dropdown-menu": patch
"@headless-primitives/navigation-menu": patch
"@headless-primitives/popover": patch
"@headless-primitives/select": patch
"@headless-primitives/tooltip": patch
---

A trigger that is disabled on its own no longer opens or toggles its component. Before, `hp-dialog`, `hp-alert-dialog`, `hp-drawer`, `hp-popover`, `hp-select`, `hp-dropdown-menu` and `hp-collapsible` still opened from a click on their disabled trigger, and from Enter or Space on a native button inside it: the root listened for the click and checked, at most, its own `disabled`.

While a trigger has `disabled`, as an attribute or as a property:

- A click on it or on an element inside it, Enter, Space, and the arrow keys of the select and dropdown menu triggers do nothing. The trigger does not cancel or stop these events, so a `<label>`, a form or a listener of the page still gets them.
- `hp-tooltip` is not shown when the pointer enters its trigger or the trigger gets focus. Before, a disabled trigger still showed its tooltip. `hp-navigation-menu` does not open from a hover that started before its trigger was disabled.
- `hp-popover-trigger` and `hp-tooltip-trigger` have `aria-disabled="true"`. They had no `aria-disabled` before. `hp-select-trigger` and `hp-dropdown-menu-trigger` write it themselves, so they have it before their root is ready and `hp-toolbar` no longer takes them as items.
- `hp-select-trigger`, `hp-dropdown-menu-trigger`, `hp-popover-trigger`, `hp-tooltip-trigger` and `hp-navigation-menu-trigger` with `disabled` and `tabindex` in the markup leave the tab sequence, and get that `tabindex` back when they are enabled. Before, they kept it and stayed focusable.

`hp-collapsible-trigger` keeps its own `disabled`. Before, `hp-collapsible` wrote its own state over it, so a trigger disabled on its own was enabled again the next time the collapsible updated. Now the trigger is disabled while it or its collapsible is, and enabling one of them leaves the other as it was. With `disabled` on both the collapsible and its trigger, enabling only the collapsible used to enable the trigger, and now it does not: if you set `disabled` on both, enable both.

`hp-collapsible` applies its `disabled` to each of its triggers, and no longer to the trigger of a collapsible nested in its content. Before, it reached only the first trigger inside it, so it could enable the trigger of a disabled nested collapsible.

What stays as before:

- The public methods and the `open` property still open a component whose trigger is disabled. Only the root's own `disabled` limits them, as before.
- A component that is open stays open when its trigger is disabled. It can still be closed in every other way.
