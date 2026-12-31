---
"@headless-primitives/pin-input": patch
---

`hp-pin-input` keeps its boxes, its value and its properties when it is moved, or removed and added again. Before, it added a second set of boxes, `value` was empty, and what the user typed had no effect.

A copy made with `cloneNode(true)` or `innerHTML` has one set of boxes too, and it works. It starts empty: it does not take the characters of the original.

A `length` that is not a number, such as `"abc"` or `undefined`, is ignored and the boxes stay. Before, it removed all of them.
