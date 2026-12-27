---
"@headless-primitives/carousel": patch
---

Stop the six carousel elements (`hp-carousel`, `hp-carousel-content`, `hp-carousel-item`, `hp-carousel-previous`, `hp-carousel-next` and `hp-carousel-dot`) from adding a `<slot>` element to their own children after their first update. The elements render in the light DOM, where that `<slot>` projected nothing.

Inside the shadow root of your own component, the added `<slot>` was a real slot: the first one took the children of your host, which showed inside the first slide instead of in your own `<slot>`.

`:last-child`, `:only-child`, `:empty` and `lastElementChild` now give the same result before and after the first update: the last slide is the last child of `hp-carousel-content`, and a dot without content matches `:empty`.
