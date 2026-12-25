---
"@headless-primitives/popover": patch
---

Open the content of `hp-popover` next to its trigger. With only `base.css` loaded, it opened near the top-left corner of the viewport, because its coordinates were relative to `hp-popover` but the content is `position: fixed`. They are now computed against the viewport, and corrected when an ancestor with `transform`, `filter` or similar contains the content. Update `@headless-primitives/utils` together with this package: its `base.css` has the width that the position relies on.

If you added `position: absolute` to the content as a workaround, it still works, but you can remove it.

A `margin` on the content no longer moves it. To change the distance to the trigger, use `translate`, with the opposite value for when it opens above. `transform` does not work, because the entry animation overrides it.

```css
hp-popover-content {
  translate: 0 4px;
}
hp-popover-content[data-side="top"] {
  translate: 0 -4px;
}
```
