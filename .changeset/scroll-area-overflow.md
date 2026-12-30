---
"@headless-primitives/utils": patch
"@headless-primitives/styles": patch
---

`hp-scroll-area`: `base.css` now makes the viewport scroll. Before, an area with a fixed height did not scroll without other CSS. The viewport gets `overflow: auto`. A root that contains only its own parts gets `display: grid`, which fits the viewport to the `height` or `max-height` of the root.

What changes on screen:

- **With `base.css` only**, content that is taller or wider than the area no longer spills out of it. The area scrolls with the native scrollbar. `base.css` does not hide that scrollbar, because the custom thumb has no color there.
- **With `max-height` on the root**, the area now scrolls, also with the styles package. Before, the content was cut off or spilled out.
- **With `min-height` on the root**, or with `height` and no styles package, a viewport with short content now fills the root. Before, it was as tall as its content.
- **With `overflow: auto` on the root as a workaround**, the viewport scrolls instead of the root. Read `scrollTop` from the viewport.
- **An unstyled vertical scrollbar** still takes 20px, but now at the bottom of an area with a fixed height, and not right after the content or outside the area.
- **If you rely on `overflow: visible`** on the viewport, set it with a class or a later rule. From an `@layer`, such as the utilities of Tailwind v4, any `overflow` on the viewport now needs `!important`.
- **If you center the viewport** with `max-width` and `margin: 0 auto`, add `width: 100%`. Without it, the viewport shrinks to its content. The styles package already sets it.
- **If the root has text directly inside**, outside any element, the text takes a grid row of its own and can push a short viewport down. Wrap it in an element. A `::before` or `::after` of the root that is not absolutely positioned does the same.

A root with other elements of yours, such as a header, keeps its layout. There, `base.css` alone does not size the viewport: give it a height, such as `height: calc(100% - 40px)`.

`@headless-primitives/styles` still sets the `overflow` of the viewport, so it also works with an older `base.css`. It is now `auto` and not `scroll`, which looks the same because the native scrollbar is hidden.
