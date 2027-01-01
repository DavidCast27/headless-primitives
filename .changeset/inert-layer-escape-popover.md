---
"@headless-primitives/popover": patch
---

An open `hp-popover` inside an element with `inert` no longer takes the Escape. When your page opens a modal of its own and sets `inert` on the rest, the first Escape is for that modal, and the popover under it stays open. The same happens to a popover around it: when only what is inside a popover is inert, for example a form with another popover open, Escape closes neither. If they are inside an `hp-navigation-menu`, or an `hp-dialog` or `hp-drawer` of an earlier version, that would close with that key, the inert popover still takes it.

In a native `<dialog>` opened with `showModal()`, the key that the inert popover leaves closes the dialog, as it does with no popover open. Before, it closed only the popover.

A modal that hides the rest only with `aria-hidden` does not get this: use `inert`.
