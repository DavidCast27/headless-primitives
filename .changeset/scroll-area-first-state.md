---
"@headless-primitives/scroll-area": patch
---

`hp-scroll-area` writes its whole state when it arrives on the page, and not only when it scrolls.

- `data-has-overflow-*`, `data-overflow-*` and the `--scroll-area-overflow-*` variables are there before the first scroll, so a fade at the edges shows from the start. Before, they were missing until then, and an area inside another one took the variables of the outer one.
- They are right again after the area moves to another place of the page, which takes it back to its start.
- `aria-valuenow` counts a scroll from before the element was defined. Before, it was 0 until the next one.
- When the content, a scrollbar, a thumb or a corner arrives later, the state is written in the next frame, and not with the next scroll.
- When another viewport replaces the one of the area, `aria-controls` points at it, also if it is a copy with a generated id.

The state of an area is not written while it is hidden with `display: none`, because it has no size there. If it was hidden on load, call `syncScrollbars()` of its viewport when you show it.

**What you may have to change:** CSS that uses these attributes now applies on load, and not from the first scroll. And the scrollbar of an area that is hidden on load has no `data-state` until you call `syncScrollbars()` or the area scrolls. Before, it was `hidden`.
