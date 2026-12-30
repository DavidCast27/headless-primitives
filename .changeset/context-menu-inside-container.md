---
"@headless-primitives/context-menu": patch
"@headless-primitives/utils": minor
---

`hp-context-menu` inside a scroll container no longer closes when the keyboard moves through its items, or as soon as it opens. The panel now stays in the visible part of the container, and focus on an item scrolls only the panel. Update both packages, and `base.css` with them.

**Position**

- The panel opens on the other side of the pointer when it does not fit in the container, and not only when it does not fit in the window. An ancestor counts when its `overflow` is not `visible`, or when it has `contain: paint` or `content-visibility: auto`.
- When it fits on neither side, it moves away from the pointer as far as it needs. Before, it went out of view. This also applies to a menu opened from code, which could open outside the container.
- The panel no longer goes under the scrollbars of the window.
- None of this applies inside an ancestor that has a `clip-path`, or that is scaled, zoomed, rotated or skewed. Apart from its new width, the menu behaves as before there. An ancestor that is only translated is fine.

**Size**

- `base.css` gives `hp-context-menu-content` `width: max-content`. Before, its width depended on its position, and near the right edge the labels wrapped in a panel of 128px. It is now as wide as its longest label, up to the visible width. Any selector of yours that sets `width` replaces it. The rule is in the cascade layer `hp-base`, so a width in a layer of yours, such as `w-56` of Tailwind v4, replaces it when `base.css` loads before that layer. If `base.css` loads later, declare the order first: `@layer hp-base, theme, base, components, utilities;`.
- A panel that is larger than the visible part has an inline `max-height` or `max-width` while it is open. It needs `overflow-y: auto` to reach every item, which `base.css` has. If you wrote your own styles for the panel, add it, and `width: max-content`.

**Closing**

- `scroll-padding`, `scroll-margin` and `scroll-behavior: smooth` on the container no longer make the menu close on focus, also when the focused item is removed and another one takes over. Those of the panel and its items still leave room for a sticky label or footer.
- A scroll by the user or from a script, and a resize of the window, still close it.
- It also closes, as before, when the panel cannot show the focused item: for example, without `overflow-y: auto`.
- A context menu nested in the content of another one no longer closes both when it opens where the outer panel clips it.

`MenuController` has a new option, `keepVisible`, that turns this on, and a new method, `focusItem()`. It is off by default: `hp-dropdown-menu` and `hp-menubar` place their panels as before.
