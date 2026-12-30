---
"@headless-primitives/utils": patch
"@headless-primitives/menubar": patch
---

`hp-menubar`: a click on an item now selects it also when a `click` listener on that item stops the event, replaces the child that was clicked or removes the item. Before, the menu stayed open and no `hp-select` was emitted. The same applies to checkbox and radio items, and to a click on a submenu trigger.

- When the listener removed the item, `hp-select` is emitted on the item and also on its panel, so that listeners on the menubar get it once. `detail.item` is the item. The `hp-change` of a removed checkbox item is emitted only on that item, and a removed radio item does not change its group.
- `MenuController` now activates an item right after the `click` listeners of that item, before those of the elements around it. A listener inside the item, such as one on a button, can still stop the click.
