---
"@headless-primitives/accordion": minor
---

`hp-accordion-item` works whenever its trigger and its content arrive, and after it is copied.

- A trigger or a content that is added or replaced after the item connected gets its state and its references at once. Before, a late content stayed visible, and a late trigger had no `aria-expanded`, until the next change of the item.
- A copy (`cloneNode`, `outerHTML`) has its own generated ids, and its triggers and contents refer to each other. Before, it repeated the ids, and its parts referred to those of the original. The ids that you write are kept. An `id` of yours with the shape of a generated one, `hp-<uuid>`, which is what `uid()` returns, is replaced.
- A reference goes with the part that it names: a content with no trigger has no generated `aria-labelledby`, and a trigger with no content has no generated `aria-controls`. Before, they named an element that was not there, or the one of another item.
- The generated ids are now `hp-<uuid>`, and no longer contain the `value` of the item. Two items with the same `value`, in two accordions, had the same ids, and a `value` with a space gave a reference that named nothing. If you used an id such as `hp-accordion-trigger-faq` or a link to `#hp-accordion-content-faq`, write your own `id` on the trigger or the content.
