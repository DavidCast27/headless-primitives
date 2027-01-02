---
"@headless-primitives/utils": patch
---

`ListFocus` leaves the focus on a control inside an item, such as a checkbox or a field, when the item is disabled and the control still works. When the control or the item then leaves, the focus goes to the next item.

The focus goes to a neighbour only if what had it cannot have it any more: it left, or it is hidden, inert or disabled. It never does because the user or the page took the focus away, as with a press on a text, a press in a frame or `blur()`.

It finds an item again by the value `0` too, which a page can set as a number.
