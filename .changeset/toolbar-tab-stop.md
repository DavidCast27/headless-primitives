---
"@headless-primitives/toolbar": patch
---

Keep a single tab stop in `hp-toolbar` while it has an enabled item. Before, the toolbar could become unreachable with `Tab`, or have several stops:

- when it contains an `hp-toggle-group`, depending on load order;
- when the item holding the stop is disabled or removed;
- when items are added later, or parsed after the toolbar initializes;
- when items are moved in;
- when the stop ended up in a popup that then closed.

An item that is hidden, or disabled by a `<fieldset disabled>`, still counts and can hold the stop.

What changes for existing code:

- The toolbar now manages the `tabindex` of its items at all times. At runtime, `tabindex="0"` on a native item moves the stop to it unless another item has focus. Any other value written on an item is replaced.
- A `tabindex="0"` in the markup still selects the initial stop on native elements, but no longer on `hp-*` elements, which write that value themselves.
- With nested toolbars, the outermost one decides a single stop for all of them. Before, each could show its own until it received focus.
- The content of popups (dialogs, menus, listboxes, `[popover]`) no longer gets `tabindex="-1"` on load, and never holds the stop. Its controls can be reached with `Tab` while the popup is open. A menu item without a `tabindex` of its own, such as `<li role="menuitem">`, now needs `tabindex="-1"` to receive focus from a script.
- Items that leave the toolbar get back the `tabindex` they had. An `hp-*` element that had none gets `0`.
- Hidden inputs, and native controls with `disabled` that also have a role, no longer count as items. The arrow keys skip them, and so does the `index` of `hp-focus-change`.
