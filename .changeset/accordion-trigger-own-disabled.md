---
"@headless-primitives/accordion": patch
---

Keep an `hp-accordion-trigger` disabled when `disabled` is set on the trigger itself. The item wrote its own state over the trigger every time it synced, so the attribute was removed and the trigger stayed in the tab sequence and opened the item on click, Enter and Space.

A trigger is now disabled when it, its `hp-accordion-item` or its `hp-accordion` is. Enabling the item or the accordion leaves a trigger that is disabled on its own disabled, and removing `disabled` from the trigger applies once the item is enabled. The `disabled` attribute of the trigger is written together with the property, so enabling a trigger or its item and activating it in the same task works.
