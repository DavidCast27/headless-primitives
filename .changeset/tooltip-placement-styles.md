---
"@headless-primitives/styles": minor
---

`hp-tooltip-content` has a place: centred, 8px above its trigger. Before, it had none, and it covered the trigger, where it closed and opened again while the pointer moved. The pointer can now move onto its text (WCAG 1.4.13), also slowly: `pointer-events: none` is gone, and the space between the two counts as part of the tooltip.

If you place it yourself, a `top`, `bottom` or `left` of your own still wins. With `right`, also set `left: auto`. Its `width` and `height` are now `max-content`. With reduced motion it is also centred, with a `transform`: if you place it at a side, set your own.
