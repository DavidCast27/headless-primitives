---
"@headless-primitives/menubar": patch
---

Each `hp-menubar` uses only its own menus, and its parts refer to each other after it is copied or changed.

- With another `hp-menubar` inside one of its panels, each one works by itself. Before, the outer one took the triggers of the inner one: they were in its row and among the items of its panel, and the inner one had no tab stop.
- A copy (`cloneNode`, `outerHTML`) has its own generated ids, and its triggers and panels refer to each other. Before, it repeated the ids of the original. The ids that you write are kept, except one with the shape of a generated one, `hp-<uuid>`, which is what `uid()` returns.
- When the trigger of an open menu or submenu is replaced, the panel stays as it is, with its highlighted item.
- A trigger that moves to another menu refers to the panel of that menu, and the panel that it leaves no longer takes its name from it. A new panel that is added before the old one is removed keeps the state of its trigger.
