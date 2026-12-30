---
"@headless-primitives/utils": patch
"@headless-primitives/styles": patch
---

`hp-scroll-area`: `base.css` now makes the viewport scroll. Before, an area with a fixed height did not scroll without other CSS. The viewport gets `overflow: auto`, and the root gets `display: grid` with one `1fr` row, which fits the viewport to the `height` or `max-height` of the root.

What changes on screen:

- **With `base.css` only**, content that is taller or wider than the area no longer spills out of it. The area scrolls with the native scrollbar. `base.css` does not hide that scrollbar, because the custom thumb has no color there.
- **With `max-height` on the root**, the area now scrolls, also with the styles package. Before, the content was cut off or spilled out.
- **With `overflow: auto` on the root as a workaround**, the viewport scrolls instead of the root. Read `scrollTop` from the viewport.
- **An unstyled vertical scrollbar** still takes 20px below the viewport, but now inside an area with a fixed height.
- **If you rely on `overflow: visible`** on the viewport, set it with a class or a later rule. From an `@layer`, such as the utilities of Tailwind v4, any `overflow` on the viewport now needs `!important`.
- **If you put your own elements in the root**, they are now grid items: their margins do not collapse, and a percentage height on the viewport is relative to the space that they leave.

`@headless-primitives/styles` still sets the `overflow` of the viewport, so it also works with an older `base.css`. It is now `auto` and not `scroll`, which looks the same because the native scrollbar is hidden.
