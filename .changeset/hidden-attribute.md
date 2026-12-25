---
"@headless-primitives/utils": patch
---

Make the `hidden` attribute hide every `hp-*` element. `base.css` gives most components an explicit `display`, which overrode the browser's `[hidden] { display: none }`, so 123 of the 148 elements stayed visible.

A shared rule in `base.css` now sets `display: none !important` on any `hp-*` element that has `hidden`. It works before the component is defined and without JavaScript, and it also wins over a `display` set in your own CSS, unless your declaration uses `!important` too and has a selector of equal or higher specificity, is inside a layer or is an inline style.

`hidden="until-found"` is left to the browser. This changes the 12 color picker, resizable and tag group elements, whose own `[hidden]` rules are gone: with `hidden="until-found"` they are no longer `display: none`, so the box stays (an `hp-tag` keeps its border, for example), and a browser without `until-found` support, which used to hide them, now shows them.
