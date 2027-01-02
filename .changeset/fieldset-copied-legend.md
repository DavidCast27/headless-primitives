---
"@headless-primitives/fieldset": patch
---

A copy of an `hp-fieldset` (`cloneNode`, `outerHTML`) is named by its own legend, which has its own id. Before, it repeated the id, and the copy was named by the legend of the original. A legend that moves to another `hp-fieldset` gets the id of that one. The ids that you write are kept. An `id` of yours with the shape of a generated one, `hp-<uuid>`, which is what `uid()` returns, is replaced. The `aria-labelledby` that you write is kept too, unless it names an id of that shape.
