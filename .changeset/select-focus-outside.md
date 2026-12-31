---
"@headless-primitives/select": patch
---

A click outside an open `hp-select` no longer takes the focus back to its trigger. When you click a text field, the list closes and you can type in the field at once. That click no longer scrolls the page to the trigger either. After a click on an empty part of the page, no element has the focus, as with the other panels. Only a focus that is still on a control inside the list goes to the trigger.

`Escape`, `close()` and choosing an item leave the focus on the trigger, as before.

If the select is inside an `hp-popover`, update the popover too. With an older one, a click on text of the popover closes the list, and the next `Escape` closes the popover but leaves the focus on no element. Before, it went to the trigger of the popover, and with the new popover it still does.
