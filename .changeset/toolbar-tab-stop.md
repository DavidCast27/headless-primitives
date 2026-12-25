---
"@headless-primitives/toolbar": patch
---

Keep `hp-toolbar` reachable with `Tab`. When none of its usable items has `tabindex="0"`, the toolbar now gives it to one of them. Before, it could stay unreachable:

- when it contains an `hp-toggle-group` with nothing pressed, depending on load order;
- when the item holding the tab stop is disabled, hidden or removed, or is hidden from the start;
- when toggles are added later, or parsed after the toolbar initializes.

The arrow keys, `Home` and `End` now skip items that are hidden or disabled by a `<fieldset disabled>`. Before, they got stuck on them. They also work in a toolbar that was filled after it was connected, where they are now taken from text and range inputs too.

Items that leave the toolbar with the `tabindex="-1"` it wrote can be reached again. The exception is `hp-toggle`, which in most load orders keeps `-1` and still needs a `tabindex="0"` from the page.

What this changes for existing code:

- `hp-focus-change` no longer fires for hidden items, so a listener can no longer use it to reveal them. The `index` still counts them.
- Writing `tabindex="-1"` on every item no longer takes the toolbar out of the tab sequence.
- A `tabindex="-1"` that the page wrote on a native item inside the toolbar is removed when the item leaves.
