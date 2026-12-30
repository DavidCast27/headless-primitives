---
"@headless-primitives/utils": patch
---

`MenuController`: a click inside a menu that is nested in an item, but not on one of the items of that menu, no longer activates the item around it. The item around it also loses `data-highlighted` when focus goes to the nested panel itself.
