---
"@headless-primitives/select": patch
"@headless-primitives/combobox": patch
---

`hp-select` and `hp-combobox` no longer close as soon as they open near the edge of the viewport or of a scroll container. Before, the scroll that brings the highlighted option into view also reached the page, and the component took it for a scroll by the user.

- The list stays open when opening it, or moving through its options with the keyboard, scrolls the page or a container of the trigger. In `hp-select`, ArrowDown no longer closes the list and opens it again on each press.
- In `hp-combobox`, the list also stays open when its filter makes it shorter while the user types and the page scrolls back. When the app removes the options itself and the page scrolls back, the list still closes.
- A scroll of the page or of a container of the trigger still closes the list, except during the two frames (about 33 ms at 60 Hz) after the highlight moves or, in `hp-combobox`, after the text changes. While an arrow key is held down, one notch of the wheel may therefore not close the list; the first scroll after the key is released, once those two frames are over, does. A `scrollBy()` in the same task as a highlight is ignored too.
- A resize of the window closes the list at once, as before.
- The scroll to the highlighted option is now instant, also in a page with `scroll-behavior: smooth`.
- The list is in its final position before that scroll, so the first option is fully visible when the list opens near the bottom edge.
- `hp-combobox`: a click outside no longer closes the list when its press began inside the combobox. A press on the input near an edge opens the list, which can scroll the page and move the input from under the pointer before the button is released. This also applies when the pointer is dragged out on purpose, for example to select the text of the input: the list stays open, and the next click outside closes it. When that same click closes a popover around the combobox, the list closes too. So it does in a panel of the app that the click hides at once or marks with `data-state="closed"`, but not in one that fades out without that attribute. A click from the keyboard or from code outside still closes it.
