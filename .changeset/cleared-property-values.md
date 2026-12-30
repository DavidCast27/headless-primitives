---
"@headless-primitives/breadcrumb": patch
"@headless-primitives/carousel": patch
"@headless-primitives/progress": patch
"@headless-primitives/slider": patch
"@headless-primitives/stepper": patch
"@headless-primitives/toolbar": patch
---

Restore the default state when a property is cleared the way React and Vue do it. React assigns `null` or `undefined`. Vue assigns `""` to a text property and `0` to a number property, and then removes the attribute.

- `hp-toolbar`: clearing `label` (`null`, `undefined`, `""` or removing the attribute) brings back `aria-label="Toolbar"`, or no `aria-label` when `aria-labelledby` names the toolbar. Before, the previous label stayed. An `aria-label` written by the author is still kept.
- `hp-stepper`: clearing `value` (`null`, `undefined`, `""` or removing the attribute) makes the first step the active one, and `hp-change` reports `value: 0`. Before, no step was active and the event carried the assigned value. A step given as text, such as `value="1"` in JSX or in a Vue template, now selects that step. Clearing `linear` no longer writes `aria-disabled="undefined"` on the steps. `steps` and the `index` of `hp-stepper-item` go back to 0.
- `hp-carousel`: `orientation` goes back to `horizontal` with `null`, `undefined`, `""` or any value other than `vertical`. Before, the property kept the value and the arrow keys of the vertical carousel stayed in use. `interval` goes back to `5000` with `null`, `undefined`, `""`, `0` or any value that is not a number above 0. Before, autoplay ran with no pause between slides. A number given as text, such as `interval="3000"` in JSX, is now a number. A new `interval` now applies to the autoplay that is running, which restarts its timer.
- `hp-breadcrumb`: an empty `label`, or an empty `aria-label` attribute, brings back `aria-label="Breadcrumb"`. Before, the navigation landmark was left with an empty name. `href` in `hp-breadcrumb-link` reads `""` right after it is cleared.
- `hp-progress`: `value` is indeterminate with `""`, `NaN` or text that is not a number, and `min` and `max` go back to 0 and 100. Before, `aria-valuenow=""`, `aria-valuemax=""` or `"NaN"` were written. Numbers given as text, such as `value="30"` in JSX, are now numbers. With Vue, a `value` or `max` binding that becomes `null` or `undefined` now restores the default; before, it left the bar determinate at 0, or with `aria-valuemax="0"`. To tell that 0 from a real one, the `value` and `max` attributes now follow their properties: assigning the property writes the attribute, and clearing it removes the attribute.
- `hp-slider`: `value`, `min`, `max` and `step` go back to their defaults (0, 0, 100 and 1) with `""`, `NaN` or text that is not a number. Before, `aria-valuemax="0"` or `"NaN"` were written. A `step` that is not above 0 is now 1; before, it was 0.001. With Vue, a `max` binding that becomes `null` or `undefined` now restores 100; before, it left `max` and the value at 0. To tell that 0 from a real one, the `max` attribute now follows its property. The value that was assigned is no longer lost when the range leaves it out: `value` is still kept inside the range, and it comes back when the range holds it again. So `value` can be assigned before `max`, the order in which a framework assigns them when they are written that way.
