---
"@headless-primitives/select": patch
"@headless-primitives/dropdown-menu": patch
"@headless-primitives/context-menu": patch
---

Make items added after the component is on the page work like the first ones in `hp-select`, `hp-dropdown-menu` and `hp-context-menu`, for example options rendered by React or Vue once a request returns. Before, a click on such an item did nothing.

- A late item can be chosen by click and with the keyboard, and gets its `role` and ARIA state as soon as it arrives, also while the list is open.
- `hp-select-value` shows the label of the selected item when that item arrives after the value was set, and `select()` finds late items.
- A removed item is forgotten: it keeps no listener, and the highlight moves to another item if it was on the removed one.
- A click inside a nested component of the same kind no longer selects an item in the outer one.
