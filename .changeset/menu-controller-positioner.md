---
"@headless-primitives/utils": minor
---

`MenuController` places its panel with `Positioner`. If you use this class in your own menu:

- **Every panel stays where the user can see it**, inside the window and inside every container that scrolls or cuts it. Before, this needed the option `keepVisible`, which now does nothing and is deprecated: remove it.
- **The panel can get new inline styles while it is open**, besides `left` and `top`: `max-height`, `max-width`, `right` and `margin-right`. It gets a `max-height` only if its CSS lets it scroll. Once it has closed and faded out, or after `destroy()`, they have again the values that your page gave them.
- The panel gets the attributes `data-side` and `data-align`, and the margins that your CSS gives it count as distance to the trigger on both sides.
- **For half a second after a panel opens, a click or a tap where its trigger is activates no item.** A panel that cannot scroll can cover its trigger, and that click was for the trigger. The keyboard, `click()` and a menu with an `anchor` work as before.
- Focus on an item scrolls only the panel, so a menu with `scroll: "close"` no longer closes while the user goes through its items in a container with `scroll-behavior: smooth`. If its trigger is out of view, the page goes to the item at once, and not with a smooth scroll.

In `Positioner`, a panel goes with its anchor when the anchor is scrolled out of view, and when the panel cannot scroll and is taller than all that can be seen. A panel with `position: static` is left as it is. One without a width of its own has more room for it at the right edge of its anchor.
