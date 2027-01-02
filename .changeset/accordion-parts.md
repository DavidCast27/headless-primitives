---
"@headless-primitives/accordion": patch
---

`hp-accordion-item` works whenever its trigger and its content arrive, and after it is copied.

- A trigger or a content that is added or replaced after the item connected gets its state and its references at once. Before, a late content stayed visible, and a late trigger had no `aria-expanded`, until the next change of the item.
- A copy (`cloneNode`, `outerHTML`) has its own generated ids, and its triggers and contents refer to each other. Before, it repeated the ids, and its parts referred to those of the original. The ids that you write are kept.
- When the trigger leaves, the content no longer has an `aria-labelledby` that names it, and the generated id goes with neither a trigger nor a content that leaves.
- The generated ids no longer contain the `value` of the item. Two items with the same `value`, in two accordions, had the same ids, and a `value` with a space gave a reference that named nothing. If you used an id such as `hp-accordion-trigger-faq`, write your own `id` on the trigger or the content.
