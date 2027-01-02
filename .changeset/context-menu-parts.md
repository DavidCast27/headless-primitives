---
"@headless-primitives/context-menu": patch
---

`hp-context-menu` has ids of its own after it is copied, and gives the focus back to a trigger that was replaced.

- A copy (`cloneNode`, `outerHTML`) has its own generated ids. Before, it repeated the ones of the original. The ids that you write are kept.
- If the trigger had the focus when the menu opened, and it is replaced while the menu is open or in `hp-select`, the new one gets the focus. Before, no element had it.
- The generated ids are now `hp-<uuid>`, without the name of the part. An `id` of yours with that shape, which is what `uid()` returns, is replaced.
