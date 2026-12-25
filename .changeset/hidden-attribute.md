---
"@headless-primitives/utils": patch
---

Make the `hidden` attribute hide every `hp-*` element. `base.css` gives most components an explicit `display`, which overrode the browser's `[hidden] { display: none }`, so 123 of the 148 elements stayed visible.

A shared rule in `base.css` now sets `display: none !important` on any `hp-*` element that has `hidden`. It works before the component is defined and without JavaScript, and it also wins over a `display` set in your own CSS. `hidden="until-found"` is left to the browser, including on the color picker, resizable and tag group elements, where the previous rules hid it completely.
