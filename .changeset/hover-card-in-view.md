---
"@headless-primitives/hover-card": minor
---

`hp-hover-card-content` stays where the user can see it, and follows the direction of the text.

- **From right to left**, `align="start"` is the right edge of the trigger, and `align="end"` the left one. From left to right nothing changes.
- A card that fits in the window, but neither below nor above its trigger, moves into view and can cover the trigger. Before, its end was out of the window. For half a second after it opens, a press or a click there reaches nothing in the card: it was for the link of the trigger.
- Inside a container that cuts it, such as a dialog that scrolls, it looks for room in the part that is seen.
- While the page scrolls, it stays on its side of the trigger as long as it fits there. Before, it went back below as soon as it could.
- Inside a scaled ancestor its entry animation starts at the right side.
- It no longer moves away without end inside an ancestor that is turned, such as one with `rotate(90deg)`.

**What can look different:** a `margin` of your CSS on `hp-hover-card-content` now counts as extra distance, as anywhere in CSS: `margin-top` when it is below the trigger, `margin-bottom` when it is above, and the other two from the edge that it lines up with. Before, it did nothing. Remove it if you do not want that distance, or set a longer `close-delay`: the pointer crosses it outside of the card. With a `width: auto` of yours, the card near the right edge of the window is as wide as anywhere else, and its text no longer wraps there.

While it is open, the content can get the inline styles `right`, `margin-right`, `max-width` and `max-height`, besides `left` and `top`. Once it has closed, your own values are back.
