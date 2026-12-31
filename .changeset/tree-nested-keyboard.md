---
"@headless-primitives/tree": patch
---

The keyboard of `hp-tree` now works in nested items. Before, each key also acted on every item around the focused one: the arrows could not get past the first child of an item, and `Enter` or `Space` on a child selected and closed its parents. `hp-select`, `hp-expand` and `hp-collapse` are now emitted only for the focused item.

When an item closes and hides the selected one, `Tab` now enters the tree at the item that closed. Without `multi-select`, it enters at the selected one again when that item opens. Before, `Tab` could skip the tree.

Disabled items:

- The arrows, `Home` and `End` now work when the focus is on a disabled item. Before, the focus was stuck on one of the first level.
- `ArrowRight` on an open item moves to its first child also when that child is disabled, as `ArrowDown` already did.
- `ArrowLeft` on a disabled item that is open moves to its parent, because a disabled item cannot be closed.
- `Space` on a disabled item no longer scrolls the page.

A tree inside an item of another tree is now independent. A selection in the inner tree does not change `selected` of the outer one, and the outer one does not clear it. The item that holds the inner tree is no longer expandable because of the groups of that tree: `isExpandable()`, `getGroup()` and `aria-expanded` ignore them. `getParentItem()` returns `null` for the first level of the inner tree.
