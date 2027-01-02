---
"@headless-primitives/dropdown-menu": minor
---

`hp-dropdown-menu-content` stays where the user can see it, also inside a container with `overflow: auto`.

- When it does not fit below nor above the trigger, it gets an inline `max-height` for the side with more room, and scrolls. It does not cover the trigger.
- The arrow keys scroll only the panel. A container or a page with `scroll-behavior: smooth` no longer closes the menu. A scroll by the user still does.
- It is next to its trigger inside an ancestor with a scale.
- The attributes `data-side` (`bottom` or `top`) and `data-align` (`start` or `end`) say where it is, so that CSS can follow it.

**What can look different:** above its trigger, the panel is at 4px plus its own `margin-bottom`. Before, its `margin-top` moved it towards the trigger: with a `margin-top` of 6px, it covered 2px of it. And in a container wider than the trigger, a panel without a width of its own that lines up with the end of the trigger is as wide as one that lines up with the start. It could be wider before: give it a `width` or a `min-width` if its labels wrap.
