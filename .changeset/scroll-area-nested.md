---
"@headless-primitives/scroll-area": patch
---

An `hp-scroll-area` inside another one no longer takes the updates of the outer one. Each viewport updates the scrollbars, the thumbs and the corner of its own area, and each scrollbar moves the viewport of its own area, with the parts in any order.

Before, when the outer scrollbar was written after the viewport, the outer thumb had no size, so it could not be seen or dragged, and scrolling the outer area moved the thumb of the inner one.
