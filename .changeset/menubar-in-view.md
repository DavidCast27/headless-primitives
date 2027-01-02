---
"@headless-primitives/menubar": minor
---

The panels of `hp-menubar` and its submenus stay where the user can see them, also inside a container with `overflow: auto`.

- A panel that fits in the window or the container, but on neither side of its trigger, moves into view and can cover the trigger. It does not get shorter, because it has no `overflow`. Escape, Tab and a click outside still close it, and the left and right arrow keys go to the next menu. One that is taller than all that can be seen stays next to its trigger, and the user scrolls the page to see the rest.
- The arrow keys no longer scroll the page or the container to an item that is already in view.
- They are next to their triggers inside an ancestor with a scale.
- The attributes `data-side` and `data-align` say where each panel is, so that CSS can follow it.

**What can look different:** a panel can cover its trigger, as said above. For half a second after it opens, a click or a tap there does nothing, so a double click chooses no item and sends no `hp-select`. A `click` listener that the page has on the item still runs. After that, a click there chooses the item that is over the trigger, also when the pointer only moved from another open menu to this trigger. Before, that click closed the menu. Above its trigger, a panel is at 4px plus its own `margin-bottom`, and its `margin-top` no longer moves it towards the trigger. In the same way, a submenu on the other side counts its `margin-right` and not its `margin-left`.
