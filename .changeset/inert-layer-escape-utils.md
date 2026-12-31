---
"@headless-primitives/utils": patch
---

`Layer`: an open layer whose content is inside an element with `inert` no longer uses Escape, also when the component gives its own `isActive`. When your page opens a modal of its own and sets `inert` on the rest, the key is for that modal, and the layer under it stays open. A layer with `closesWithOthers` still closes, and leaves the key to the page.
