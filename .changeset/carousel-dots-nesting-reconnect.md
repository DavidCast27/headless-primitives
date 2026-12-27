---
"@headless-primitives/carousel": patch
---

Fix the state of the dots, nested carousels and reconnection in `hp-carousel`.

- A dot is active when its `index` equals `activeIndex`. Before, the active dot was the one at that position among the dots, so a single dot, dots in another order or fewer dots than slides were marked wrong. A dot also follows its `index` when it changes.
- A carousel inside a slide of another carousel keeps its own slides, dots and keys. Before, the outer carousel counted the slides of the nested one, wrote `data-state` on them and pressed its dots, and an arrow key pressed in the nested carousel moved both.
- After the carousel or one of its parts is moved or removed and added again, as a framework does when it reorders nodes, a click or a key press moves one slide and emits `hp-change` once. Before, every connection added the listeners again.
- A slide or dot that is added or moved gets the state that matches `activeIndex` on the next frame, and a part that is moved keeps its state until then. Before, it was reset to inactive and stayed so until the next change of slide.
