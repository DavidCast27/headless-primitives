---
"@headless-primitives/scroll-area": patch
"@headless-primitives/utils": patch
---

`hp-scroll-area` ends a thumb drag that is released over an `<iframe>`. Before, the release was lost: `data-dragging` stayed and the viewport kept following the mouse with no button pressed. The thumb now captures the pointer during a drag, and the drag also ends if the pointer is cancelled or that capture is lost.

The thumb is dragged with pointer events, so it also works with touch and pen. `base.css` gives `hp-scroll-area-thumb` `touch-action: none`, so that a touch on it drags the thumb instead of panning the page. Each drag also left a `mousemove` listener on `document` until the scrollbar was removed; the listeners are now removed when the drag ends.

`HeadlessScrollAreaScrollbar.startThumbDrag()` takes the id of the pointer as an optional third argument, and ignores a call during a drag.
