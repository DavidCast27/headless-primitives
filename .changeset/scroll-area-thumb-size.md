---
"@headless-primitives/styles": patch
---

Give the thumb of `hp-scroll-area` the size that the component computes. In `scroll-area.css` the thumb had `flex: 1`, so it filled the whole track whatever the amount of content, and minimum sizes of 20px that made it wider than the scrollbar. It is now as long as the visible share of the content, it fits between the 2px of padding on the two sides of the scrollbar, and it stays inside the scrollbar at every scroll position.

The scrollbar keeps its 2px of padding on its sides only, so the thumb reaches both ends of the scrollbar.
