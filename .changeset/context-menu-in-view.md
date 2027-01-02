---
"@headless-primitives/context-menu": minor
---

`hp-context-menu-content` has the attributes `data-side` (`inline-end` or `inline-start`) and `data-align` (`start` or `end`), which say on which side of the pointer it is.

Inside an ancestor with a scale or a zoom, it opens at the pointer and stays inside the containers that scroll, as it already did everywhere else.
