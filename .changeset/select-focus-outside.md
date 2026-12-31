---
"@headless-primitives/select": patch
---

A click outside an open `hp-select` no longer takes the focus back to its trigger. When you click a text field, the list closes and you can type in the field at once. That click no longer scrolls the page to the trigger either. After a click on an empty part of the page, no element has the focus, as with the other panels. Only a focus that is still on a control inside the list goes to the trigger.

`Escape`, `close()` and choosing an item leave the focus on the trigger, as before.
