---
"@headless-primitives/resizable": patch
---

The panels of a copy of an `hp-resizable` (`cloneNode`, `outerHTML`) have their own generated ids, and its handles refer to them. Before, the copy repeated the ids, and its handles referred to the panels of the original. The ids that you write are kept. An `id` of yours with the shape of a generated one, `hp-<uuid>`, which is what `uid()` returns, is replaced.
