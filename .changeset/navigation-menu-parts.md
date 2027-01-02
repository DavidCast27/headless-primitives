---
"@headless-primitives/navigation-menu": patch
---

`hp-navigation-menu` uses only its own parts, whenever they arrive, leave or are replaced.

- `aria-controls` of a trigger names the content that its item has now. Before, it named the first one for ever, also after that one was replaced or removed. The component now writes it also when you wrote another one.
- With another `hp-navigation-menu` in a content that comes before the trigger, each one works. Before, the outer item used the trigger of the inner one. The indicator of the inner one is no longer taken by the outer one.
- A copy (`cloneNode`, `outerHTML`) has its own generated ids, and its triggers refer to its own contents. The ids that you write are kept.
- An `hp-navigation-menu-indicator` that arrives shows the open panel at once and keeps its `data-state`. Before, it went to `idle` one frame later. `idle` is now only for one outside of a menu.
- The generated ids are now `hp-<uuid>`, without the name of the part. An `id` of yours with that shape, which is what `uid()` returns, is replaced.
