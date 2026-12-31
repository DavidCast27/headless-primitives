---
"@headless-primitives/popover": patch
---

An open `hp-popover` inside an element with `inert` no longer takes the Escape. When your page opens a modal of its own and sets `inert` on the rest, the first Escape is for that modal, and the popover under it stays open. A modal that hides the rest only with `aria-hidden` does not get this: use `inert`.
