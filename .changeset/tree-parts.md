---
"@headless-primitives/tree": patch
---

The items of `hp-tree` work when they arrive late, move or take the place of others.

- Tab reaches the tree when its items arrive after it, when the item with `tabindex="0"` is removed or replaced, and when `selected` is set to an item in a closed group. Before, it skipped the tree.
- When the application sets `selected` of `hp-tree`, without `multi-select`, an item with that value is selected when it arrives, also in a closed group, and no event is emitted. It is then the only one that is selected, also if the markup or an item that arrives has another one.
- After the user selects an item, the tree does not select the ones that arrive, as before. To keep the selection when a framework creates the item again, set `selected` on the tree or on each item. With `multi-select`, only on each item.
- `aria-level`, `aria-posinset` and `aria-setsize` are updated in all the items when some of them arrive, leave or move, and `aria-expanded` and `data-state` when the group of an item arrives or leaves. The tree writes the first three, so an item outside of a tree does not have them.
- A tree with thousands of items is faster: to add 2000 items or to select one of them no longer takes time that grows with the square of their number.
