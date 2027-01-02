---
"@headless-primitives/utils": patch
---

`ListFocus` leaves the focus on a control inside an item, such as a checkbox or a field, when the item is disabled and the control still works. When the control or the item then leaves, the focus goes to the next item.

It finds an item again by the value `0` too, which a page can set as a number.
