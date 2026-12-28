---
"@headless-primitives/utils": patch
"@headless-primitives/tooltip": patch
---

A closed `hp-tooltip-content` no longer makes the page or a scroll container scroll, and neither does a closed `hp-hover-card-content` inside a transformed ancestor, such as an open dialog. `base.css` hid them with `visibility: hidden`, which keeps their box in the scrollable area. A new animation, `hp-collapse`, now scales the closed box to 0 when the exit ends. The position of the panels and their opening and closing animations do not change.

`hp-tooltip-content` has the attribute `data-hp-unopened` until it is shown for the first time, so that `base.css` does not wait for an exit animation when the page loads.

If you style these two panels:

- An `animation` of your own that wins over `base.css` in the closed state, `none` included, replaces the collapse, and the closed panel adds scroll as before. Add `hp-collapse 1ms <duration of your exit> forwards` at the end of its list.
- `hp-collapse` fires `animationend`, which bubbles, when the page loads and after each close. If you listen for `animationend` on the panel or an ancestor, check `event.animationName`.
- A `scale` of your own on the open panel applies at once: a `transition` no longer animates it from the closed state. Use `@keyframes` or `transform`.
