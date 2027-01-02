---
"@headless-primitives/popover": minor
---

`hp-popover-content` stays where the user can see it, and follows the direction of the text.

- **From right to left**, `align="start"` is the right edge of the trigger, and `align="end"` the left one. From left to right nothing changes.
- A popover that fits in the window, but neither below nor above its trigger, moves into view and can cover the trigger. Before, its end was out of the window. For half a second after it opens, a press or a click there reaches nothing in the popover, so a double click does not press a button of the content, and a second tap does not move a slider.
- Inside a container that cuts it, such as a dialog that scrolls, it looks for room in the part that is seen.
- With `overflow-y: auto` in your CSS it gets an inline `max-height` when it fits on neither side, scrolls, and does not cover its trigger.
- It no longer moves away without end inside an ancestor that is turned, such as one with `rotate(90deg)`.

**What can look different:** a `margin` of your CSS on `hp-popover-content` now counts as extra distance, as anywhere in CSS: `margin-top` when it is below the trigger, `margin-bottom` when it is above, and the other two from the edge that it lines up with. Before, it did nothing. Remove it if you do not want that distance. With a `width: auto` of yours, the content near the right edge of the window is as wide as anywhere else, and its text no longer wraps there.

While it is open, the content can get the inline styles `right`, `margin-right`, `max-width` and `max-height`, besides `left` and `top`. Once it has closed, your own values are back.
