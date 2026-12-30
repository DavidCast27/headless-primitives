---
"@headless-primitives/select": patch
"@headless-primitives/combobox": patch
---

`hp-select` and `hp-combobox` no longer close as soon as they open near the edge of the viewport or of a scroll container. Before, the scroll that brings the highlighted option into view also reached the page, and the component took it for a scroll by the user.

- The list stays open when opening it, or moving through its options with the keyboard, scrolls the page or a container of the trigger. In `hp-select`, ArrowDown no longer closes the list and opens it again on each press.
- A scroll by the user, or from a script, and a resize of the window still close the list.
- The scroll to the highlighted option is now instant, also in a page with `scroll-behavior: smooth`.
