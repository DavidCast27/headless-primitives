---
"@headless-primitives/tooltip": patch
---

`hp-tooltip` now shows when an element inside `hp-tooltip-trigger` gets focus, such as the native button that the trigger wraps, and hides when focus leaves the trigger. Before, only focus on the trigger itself counted: the tooltip closed when focus moved on to the button, and with `tabindex="-1"` on the trigger it never showed from the keyboard.

Focus that moves between the trigger and the elements inside it changes nothing: an open tooltip stays open, with no `hp-close` and `hp-open`, and one that was hidden meanwhile stays hidden until focus leaves the trigger and comes back. Any focus that enters the trigger counts, as it already did for the trigger itself: by `Tab`, by `focus()` or by a click that focuses the button. A disabled trigger still does not show the tooltip.

The trigger is still a tab stop of its own, and `aria-describedby` is still set on the trigger, not on the element inside it.
