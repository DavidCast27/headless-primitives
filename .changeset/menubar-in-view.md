---
"@headless-primitives/menubar": minor
---

The panels of `hp-menubar` and its submenus look for room in the part that the user can see, also inside a container with `overflow: auto`.

- A panel that fits on neither side of its trigger still opens below it, and the user scrolls to see the rest. It does not get shorter, because it has no `overflow`. A submenu moves up or down as far as it needs.
- They are next to their triggers inside an ancestor with a scale.
- The attributes `data-side` and `data-align` say where each panel is, so that CSS can follow it.

**What can look different:** above its trigger, a panel is at 4px plus its own `margin-bottom`, and its `margin-top` no longer moves it towards the trigger. In the same way, a submenu on the other side counts its `margin-right` and not its `margin-left`.
