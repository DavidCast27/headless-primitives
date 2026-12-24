---
"@headless-primitives/toolbar": patch
---

`hp-toolbar` now owns the roving tabindex of its items. It keeps exactly one tab stop on an enabled item when items are disabled, added or removed, and gives an item its own `tabindex` back when it leaves the toolbar.
