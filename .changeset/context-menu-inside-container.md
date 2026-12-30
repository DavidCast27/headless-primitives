---
"@headless-primitives/context-menu": patch
"@headless-primitives/utils": minor
---

`hp-context-menu` inside a scroll container no longer closes when the keyboard moves through its items, or as soon as it opens. The panel now stays in the visible part of the container, and focus on an item scrolls only the panel. Update both packages.

**Position**

- The panel opens on the other side of the pointer when it does not fit in the container, and not only when it does not fit in the window. An ancestor counts when its `overflow` is not `visible`, or when it has `contain: paint` or `content-visibility: auto`.
- When it fits on neither side, it moves away from the pointer as far as it needs. Before, it went out of view. This also applies to a menu opened from code, which could open outside the container.
- The panel no longer goes under the scrollbars of the window.
- None of this applies inside an ancestor that has a `clip-path`, or that is scaled, zoomed, rotated or skewed. The menu behaves as before there. An ancestor that is only translated in 2D is fine.

**Size**

- The panel is as wide as its content needs, up to the visible width. Before, its automatic width depended on its position, so near an edge the labels wrapped in a panel as narrow as its `min-width`, and in a narrow window the panel could move in every frame. Set a `max-width` if your labels can be long. A fixed `width` of yours applies as before; `stretch` and `fit-content` now count the whole window as the available room.
- A panel that is larger than the visible part has an inline `max-height` or `max-width` while it is open. It needs `overflow-y: auto` to reach every item, which `base.css` has. If you wrote your own styles for the panel, add it.
- While it is open, the panel also has an inline `margin-right` and `right`. Your own inline values come back when it closes, after its exit animation, except an inline `margin` written with `var()` or `!important`.

**Closing**

- `scroll-padding`, `scroll-margin` and `scroll-behavior: smooth` on the container no longer make the menu close on focus, also when the focused item is removed and another one takes over. Those of the panel and its items still leave room for a sticky label or footer.
- A scroll by the user or from a script, and a resize of the window, still close it.
- It also closes, as before, when the panel cannot show the focused item: for example, without `overflow-y: auto`.
- A context menu nested in the content of another one no longer closes both when it opens where the outer panel clips it.

`MenuController` has a new option, `keepVisible`, that turns this on, and a new method, `focusItem()`. It is off by default: `hp-dropdown-menu` and `hp-menubar` place their panels as before.
