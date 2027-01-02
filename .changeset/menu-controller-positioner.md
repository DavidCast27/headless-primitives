---
"@headless-primitives/utils": minor
---

`MenuController` places its panel with `Positioner`. If you use this class in your own menu:

- **The panel stays where the user can see it**, inside the window and inside every container that scrolls or cuts it. Before, this needed the option `keepVisible`, which now does nothing and is deprecated: remove it. Only a panel with `overflow: visible` and `placement: "bottom-start"` that fits on neither side stays below its trigger, with its end out of view.
- **The panel can get new inline styles while it is open**, besides `left` and `top`: `max-height`, `max-width`, `right` and `margin-right`. It gets a `max-height` only if its CSS lets it scroll. Once it has closed and faded out, or after `destroy()`, they have again the values that your page gave them.
- The panel gets the attributes `data-side` and `data-align`, and the margins that your CSS gives it count as distance to the trigger on both sides.
- Focus on an item scrolls only the panel, so a menu with `scroll: "close"` no longer closes while the user goes through its items in a container with `scroll-behavior: smooth`.

In `Positioner`, a panel goes with its anchor when the anchor is scrolled out of view, and when the panel cannot scroll and has no room on either side: it does not cover the anchor. Without a width of its own, it has more room for it at the right edge of its anchor. A panel with `position: static` is left as it is.
