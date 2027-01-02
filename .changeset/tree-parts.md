---
"@headless-primitives/tree": patch
---

The items of `hp-tree` work when they arrive late, move or take the place of others.

- Tab reaches the tree when its items arrive after it, when the item with `tabindex="0"` is removed or replaced, and when `selected` is set to an item in a closed group. Before, it skipped the tree.
- Without `multi-select`, an item whose value is `selected` is selected when it arrives, also in a closed group. With or without it, an item that a framework creates again after the user selected it stays selected. No event is emitted.
- The tree does not touch a selection that the application writes in the `selected` of the items, and forgets a choice of the user that the application undid.
- Without `multi-select`, when the item of `selected` is in the tree, it is the only one that is selected, also if the markup or an item that arrives has another one.
- `aria-level`, `aria-posinset` and `aria-setsize` are updated in all the items when some of them arrive, leave or move, and `aria-expanded` and `data-state` when the group of an item arrives or leaves. The tree writes the first three, so an item outside of a tree does not have them.
- A tree with thousands of items is faster: to add 2000 items or to select one of them no longer takes time that grows with the square of their number.
