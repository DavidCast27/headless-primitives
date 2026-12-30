---
"@headless-primitives/select": patch
"@headless-primitives/combobox": patch
---

`hp-select` and `hp-combobox` no longer close as soon as they open near the edge of the viewport or of a scroll container. Before, the scroll that brings the highlighted option into view also reached the page, and the component took it for a scroll by the user.

- The list stays open when opening it, or moving through its options with the keyboard, scrolls the page or a container of the trigger. In `hp-select`, ArrowDown no longer closes the list and opens it again on each press.
- In `hp-combobox`, the list also stays open when typing makes it shorter and the page scrolls back.
- A scroll of the page or of a container of the trigger still closes the list, except during the two frames (about 33 ms at 60 Hz) after the highlight moves or, in `hp-combobox`, after the text changes. A scroll from a script in the same task as a highlight is therefore ignored, and while ArrowDown is held down the list can stay open through a turn of the wheel: it closes on the first scroll after the key is released.
- A resize of the window closes the list at once.
- The scroll to the highlighted option is now instant, also in a page with `scroll-behavior: smooth`.
