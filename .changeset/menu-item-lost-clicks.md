---
"@headless-primitives/utils": patch
"@headless-primitives/menubar": patch
---

`hp-menubar`: a click on an item now selects it also when a `click` listener on that item calls `stopPropagation()`, replaces the child that was clicked or removes the item. Before, the menu stayed open and no `hp-select` was emitted. The same applies to checkbox and radio items, and to a click on a submenu trigger. A listener on the item that calls `stopImmediatePropagation()` still keeps it from being selected.

- When a `click` listener or an `hp-change` handler removed the item, `hp-select` is emitted on the item and also on its panel, so that listeners on the menubar get it once. `detail.item` is the item.
- When a `click` listener removed a checkbox item, its `hp-change` is emitted only on that item. When it removed a radio item, the group does not change.
- An item is now activated right after its own `click` listeners. A listener inside the item, such as one on a button, can still prevent that with `stopPropagation()`. A listener on an element between the item and its panel no longer can. The same applies to `MenuController`.
