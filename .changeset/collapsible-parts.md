---
"@headless-primitives/collapsible": patch
---

`hp-collapsible` works whenever its trigger and its content arrive, and after it is copied.

- A trigger or a content that is added or replaced after the collapsible connected gets its state, its `disabled` and its references at once. Before, a late content stayed visible, and a late trigger had no `aria-expanded`, until the next change of `open` or `disabled`.
- A copy (`cloneNode`, `outerHTML`) has its own generated ids, and its trigger and its content refer to each other. Before, it repeated the ids, and its parts referred to those of the original. The ids that you write are kept.
- When the trigger leaves, the content no longer has an `aria-labelledby` that names it, and the generated id goes with neither a trigger nor a content that leaves.
- `open` and `disabled` are always stored as booleans. Before, a cleared `open` (`null` or `undefined` from React) wrote `aria-expanded="null"` or `"undefined"` until the next frame, and a number stayed in it.
- `open` and `disabled` set as properties before the collapsible connects show at once, and not in the next frame.
