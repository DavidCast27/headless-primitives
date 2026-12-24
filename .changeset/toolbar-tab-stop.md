---
"@headless-primitives/toolbar": patch
---

Keep `hp-toolbar` reachable with `Tab`. When none of its usable items has `tabindex="0"`, the toolbar now gives it to one of them. Before, it could stay unreachable:

- when it contains an `hp-toggle-group` with nothing pressed, depending on load order;
- when the item holding the tab stop is disabled, hidden or removed, or is hidden from the start;
- when toggles are added later, or parsed after the toolbar initializes.

The arrow keys, `Home` and `End` now skip items that are hidden or disabled by a `<fieldset disabled>`. Before, they got stuck on them. The `index` of `hp-focus-change` still counts those items, and the event no longer fires for them.

It also makes the items that leave the toolbar reachable again when they still have the `tabindex="-1"` that the toolbar wrote.

As a result, writing `tabindex="-1"` on every item no longer takes the toolbar out of the tab sequence.
