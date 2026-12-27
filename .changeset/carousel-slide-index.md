---
"@headless-primitives/carousel": patch
---

Make `goTo()` and `activeIndex` of `hp-carousel` accept only the index of a slide. A string, `null`, `true`, a fraction or a number out of range used to be stored as it came: no slide was active, no dot was pressed, `hp-change` reported the bad value and `next()` stopped working.

A numeric string such as `"1"`, as read from `dataset` or from an input, is now converted to a number. Any other value that is not an integer between `0` and the last slide is ignored: nothing changes and no event is emitted.

An index assigned to `activeIndex` before the slides exist is still kept and shown when they arrive, as frameworks need. If it names none of the slides that arrive, the carousel goes back to the first slide and emits `hp-change` with `0`.

`hp-change` is no longer emitted when the index does not change, for example `goTo(0)` on the first slide, or `next()` with `loop` on a carousel of one slide.

A value assigned to `activeIndex` before the element is defined is now applied when it is. It used to stay on the element as it came, and the carousel stopped following `next()` and `previous()`.
