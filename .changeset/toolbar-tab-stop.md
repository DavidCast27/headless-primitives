---
"@headless-primitives/toolbar": patch
---

Keep exactly one tab stop in `hp-toolbar` while it has an enabled item. Before, the toolbar could become unreachable with `Tab`, or have several stops:

- when it contains an `hp-toggle-group`, depending on load order;
- when the item holding the stop is disabled or removed;
- when items are added later, or parsed after the toolbar initializes;
- when items are moved in. Items moved out now get their own `tabindex` back.

With nested toolbars, the outermost one now decides a single stop for all of them; before, each could show its own until it received focus. A `tabindex="0"` in the markup still selects the initial stop on native elements, but no longer on `hp-*` elements, which write that value themselves. Hidden inputs and controls inside a disabled `fieldset` no longer count as items, so they are skipped by the arrow keys and by the `index` of `hp-focus-change`.
