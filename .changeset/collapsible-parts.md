---
"@headless-primitives/collapsible": patch
---

`hp-collapsible` works whenever its trigger and its content arrive, and after it is copied.

- A trigger or a content that is added or replaced after the collapsible connected gets its state, its `disabled` and its references at once. Before, a late content stayed visible, and a late trigger had no `aria-expanded`, until the next change of `open` or `disabled`.
- A copy (`cloneNode`, `outerHTML`) has its own generated ids, and its trigger and its content refer to each other. Before, it repeated the ids, and its parts referred to those of the original. The ids that you write are kept. An `id` of yours with the shape of a generated one, `hp-<uuid>`, which is what `uid()` returns, is replaced.
- A reference goes with the part that it names: a content with no trigger has no generated `aria-labelledby`, and a trigger with no content has no generated `aria-controls`. Before, they named an element that was not there, or the one of another collapsible.
- The generated ids are now `hp-<uuid>`, as in `hp-tabs`, without the name of the part.
- `open` and `disabled` are always stored as booleans. Before, a cleared `open` (`null` or `undefined` from React) wrote `aria-expanded="null"` or `"undefined"` until the next frame, and a number stayed in it.
- `open` and `disabled` set as properties before the collapsible connects show at once, and not in the next frame.
