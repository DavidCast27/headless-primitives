---
"@headless-primitives/utils": minor
---

Two new classes for the components that are a list of items.

- `ListNavigation` says which item a key leads to, and moves nothing. It skips what the user cannot use, follows the direction of the text, and leaves the arrows with Alt, Ctrl or Meta, the arrows of the other direction and the keys of a field inside an item alone. It can also find an item by typing.
- `ListFocus` keeps one tab stop while an item can be used, and moves the focus to a neighbour when the focused item is removed, hidden or disabled. In a list where `Tab` stops at every item, it only does the second.

`hp-toggle-group` is the first component that uses them.

`canTakeFocus()` no longer reads `disabled` on a custom element that takes no part in forms. Browsers never did: only happy-dom gives another answer.
