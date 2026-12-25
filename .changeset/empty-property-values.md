---
"@headless-primitives/breadcrumb": patch
"@headless-primitives/carousel": patch
"@headless-primitives/progress": patch
"@headless-primitives/scroll-area": patch
"@headless-primitives/slider": patch
"@headless-primitives/stepper": patch
"@headless-primitives/toolbar": patch
---

Stop writing `null`, `undefined` or `NaN` into ARIA and data attributes when a property receives `null` or `undefined`, which is how React and Vue clear a property. Removing the attribute of these properties now has the same result.

- `label` in `hp-carousel` and `hp-breadcrumb` goes back to its default name ("Carousel", "Breadcrumb").
- `orientation` goes back to its default: `horizontal` in `hp-toolbar` and `hp-stepper`, `vertical` in `hp-scroll-area` and `hp-scroll-area-scrollbar`. An empty string does the same.
- `min`, `max` and `step` in `hp-slider`, and `min` and `max` in `hp-progress`, go back to their defaults (0, 100 and 1). `max = null` in `hp-slider` used to mean 0.
- `value` in `hp-slider` goes back to 0, kept inside the range. `value = undefined` in `hp-progress` makes it indeterminate, like `null`.
- `label` and `valueSuffix` in `hp-slider` are cleared.
