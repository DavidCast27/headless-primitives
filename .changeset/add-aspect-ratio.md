---
"@headless-primitives/aspect-ratio": minor
---

**New:** `@headless-primitives/aspect-ratio` is a structural primitive that keeps its content at a fixed proportion using the CSS `aspect-ratio` property, with no JavaScript measuring. The element registers `<hp-aspect-ratio>` and exposes a `ratio` attribute/property in `"<width>/<height>"` format (default `1/1`). Missing, malformed or zero values fall back to `1/1`. The layout rules are structural CSS, so `@headless-primitives/utils/base.css` must be loaded.
