---
"@headless-primitives/menubar": minor
---

The panels of `hp-menubar` and its submenus stay where the user can see them, also inside a container with `overflow: auto`.

- A panel that fits on neither side of its trigger moves into the window or the container, and can cover the trigger. It does not get shorter, because it has no `overflow`. One that is taller than all that can be seen stays next to its trigger, and the user scrolls the page to see the rest.
- The arrow keys no longer scroll the page or the container to an item that is already in view.
- They are next to their triggers inside an ancestor with a scale.
- The attributes `data-side` and `data-align` say where each panel is, so that CSS can follow it.

**What can look different:** above its trigger, a panel is at 4px plus its own `margin-bottom`, and its `margin-top` no longer moves it towards the trigger. In the same way, a submenu on the other side counts its `margin-right` and not its `margin-left`.
