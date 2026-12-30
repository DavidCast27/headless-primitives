---
"@headless-primitives/stepper": patch
"@headless-primitives/toolbar": patch
---

Restore the default state when a property is cleared the way React and Vue do it. React assigns `null` or `undefined`. Vue assigns `""` to a text property and `0` to a number property, and then removes the attribute.

- `hp-toolbar`: clearing `label` (`null`, `undefined`, `""` or removing the attribute) brings back `aria-label="Toolbar"`, or no `aria-label` when `aria-labelledby` names the toolbar. Before, the previous label stayed. An `aria-label` written by the author is still kept.
- `hp-stepper`: clearing `value` (`null`, `undefined`, `""` or removing the attribute) makes the first step the active one, and `hp-change` reports `value: 0`. Before, no step was active and the event carried the assigned value. A step given as text, such as `value="1"` in JSX or in a Vue template, now selects that step. Clearing `linear` no longer writes `aria-disabled="undefined"` on the steps. `steps` and the `index` of `hp-stepper-item` go back to 0.
