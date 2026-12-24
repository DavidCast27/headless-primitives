---
"@headless-primitives/utils": minor
---

Add `hp-aspect-ratio` to the block display rule in `base.css`. Custom elements are inline by default, and `aspect-ratio` has no effect on inline boxes. Direct `img`, `video` and `iframe` children fill the box, unless they have the `hidden` attribute. A single class can override their size, except for utilities in a cascade layer, such as those of Tailwind CSS v4: load `base.css` in a lower layer for those.
