---
"@headless-primitives/utils": patch
---

Give `hp-popover-content` a width in `base.css` that does not depend on its position: `max-content`, up to `100vw - 16px`. Before, text near the right edge wrapped again after the popover was placed, and could cover the trigger.

It also gets `box-sizing: border-box`. Without a `border-box` reset in your page, the padding and border of the content are now part of its `width`, `min-width` and `max-width`. For example, the 200px minimum of `@headless-primitives/styles` was 234px in total.

If you set `width` or `max-width` on `hp-popover-content` from a CSS `@layer`, as Tailwind v4 utilities do, this rule now wins because `base.css` is unlayered. Mark yours as `!important` (`w-80!` in Tailwind v4).
