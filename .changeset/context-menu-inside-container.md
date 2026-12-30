---
"@headless-primitives/context-menu": patch
"@headless-primitives/utils": patch
---

`hp-context-menu` inside a scroll container no longer closes when the keyboard moves through its items, or as soon as it opens. The panel now stays inside the part of the window that no ancestor clips, so focus on an item no longer scrolls the container.

- The panel opens on the other side of the pointer when it does not fit in the container, and not only when it does not fit in the window. Any ancestor whose `overflow` is not `visible` counts, also `hidden` and `clip`.
- When it fits on neither side, it moves away from the pointer as far as it needs. Before, it went out of view. This also applies to a menu opened from code, which could open outside the container.
- A panel that is larger than the visible part gets an inline `max-height` or `max-width`. It needs `overflow-y: auto` to reach every item, which `base.css` has. If you wrote your own styles for the panel, add it.
- A context menu nested in the content of another one no longer closes both when it opens where the outer panel clips it.
- It also stays open in a container with `scroll-behavior: smooth`.
- The panel no longer goes under the scrollbars of the window.
- A scroll by the user or from a script, and a resize of the window, still close the menu.

`MenuController` has a new option, `keepVisible`, that turns this on. It is off by default: `hp-dropdown-menu` and `hp-menubar` place their panels as before.
