---
"@headless-primitives/slider": patch
---

`hp-slider` ends a drag that is released over an `<iframe>`. Before, the release was lost: `hp-change` was not emitted and the slider kept following the mouse with no button pressed. The thumb now captures the pointer during a drag, and the drag also ends if that capture is lost.
