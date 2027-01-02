---
"@headless-primitives/utils": minor
---

Add `isRtl(element)`: whether the text around an element goes from right to left. It reads the computed `direction`, so it follows `dir`, `dir="auto"` and the CSS of anything around the element, also outside its shadow root. For an element that is out of the document it reads the nearest valid `dir`, and `auto` counts as left to right.
