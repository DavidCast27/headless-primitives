---
"@headless-primitives/dropdown-menu": patch
---

The parts of `hp-dropdown-menu` refer to each other after the menu is copied, and when one of them arrives, leaves or is replaced.

- A copy (`cloneNode`, `outerHTML`) has its own generated ids, and its trigger refers to its own content. Before, it repeated the ids of the original, and its trigger referred to the content of the original. The ids that you write are kept.
- When the content leaves, the trigger no longer has an `aria-controls` that names nothing.
- After `hp-select`, if nothing has the focus, the trigger of that moment gets it. It happens when the handler replaces the trigger, or removes a field that it used to copy a text. Before, the keyboard stopped working there.
- The generated ids are now `hp-<uuid>`, without the name of the part. An `id` of yours with that shape, which is what `uid()` returns, is replaced.
