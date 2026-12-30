---
"@headless-primitives/toolbar": patch
---

Restore the default state when a property is cleared the way React and Vue do it. React assigns `null` or `undefined`. Vue assigns `""` to a text property and `0` to a number property, and then removes the attribute.

- `hp-toolbar`: clearing `label` (`null`, `undefined`, `""` or removing the attribute) brings back `aria-label="Toolbar"`, or no `aria-label` when `aria-labelledby` names the toolbar. Before, the previous label stayed. An `aria-label` written by the author is still kept.
