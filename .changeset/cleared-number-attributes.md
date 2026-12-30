---
"@headless-primitives/progress": minor
"@headless-primitives/slider": minor
---

Restore the default state when a number property is cleared the way React and Vue do it. React assigns `null` or `undefined`. Vue assigns `0` and then removes the attribute. For a property whose default is not 0, only that removal tells the `0` of Vue from a real one, so some attributes now follow their property. This changes what the attributes do.

`hp-progress`

- `value` is indeterminate with `""`, `NaN` or text that is not a number, and `min` and `max` go back to 0 and 100. Before, `aria-valuenow=""`, `aria-valuemax=""` or `"NaN"` were written. Numbers given as text, such as `value="30"` in JSX, are now numbers.
- With Vue, a `value` or `max` binding that becomes `null` or `undefined` now restores the default. Before, it left the bar determinate at 0, or with `aria-valuemax="0"`.
- The `value` and `max` attributes now follow their properties. Assigning the property writes the attribute: `progress.value = 30` writes `value="30"`. Clearing the property removes the attribute, also one that the author wrote in the markup.
- Removing the `value` or `max` attribute now resets a value that was assigned only from code. After `progress.value = 30`, `progress.removeAttribute("value")` leaves the bar indeterminate; before, there was no attribute to remove and the value stayed at 30. In the same way, `progress.max = 80` and then `progress.removeAttribute("max")` gives 100, where it gave 80.
- An infinite `value` is the end of the range: `Infinity` is a complete bar with `aria-valuenow` equal to `max`, and `-Infinity` an empty one with `aria-valuenow` equal to `min`. Before, `aria-valuenow="Infinity"` was written. The property still reads `Infinity`, and the `value` attribute is `value="Infinity"`. An infinite `min` or `max` is the default, 0 or 100; before, it was written to `aria-valuemin` or `aria-valuemax`.

`hp-slider`

- `value`, `min`, `max` and `step` go back to their defaults (0, 0, 100 and 1) with `""`, `NaN` or text that is not a number. Before, `aria-valuemax="0"` or `"NaN"` were written. A `step` that is not above 0 is now 1; before, it was 0.001.
- With Vue, a `max` binding that becomes `null` or `undefined` now restores 100. Before, it left `max` and the value at 0.
- The `max` attribute now follows its property. Assigning the property writes the attribute: `slider.max = 80` writes `max="80"`. Clearing the property removes the attribute, also one that the author wrote in the markup.
- Removing the `max` attribute now resets a `max` that was assigned only from code. After `slider.max = 80`, `slider.removeAttribute("max")` gives 100; before, there was no attribute to remove and `max` stayed at 80.
- `value` now remembers the value that was assigned. It is still kept inside the range, but a range that leaves the value out no longer loses it: the value comes back when the range holds it again. So `value` can be assigned before `max`, the order in which a framework assigns them when they are written that way. Before, `value = 80` and then `max = 60` and `max = 100` gave 60; now it gives 80. A value that the user chooses with the pointer or the keyboard takes the place of the remembered one, so the value that `hp-change` reports is the one that stays.
- An infinite `value` is the end of the range, as before: `Infinity` is `max` and `-Infinity` is `min`. Like any value that was assigned it is remembered, so it stays at the end of a range that changes. An infinite `min`, `max` or `step` is the default (0, 100 or 1); before, it was written to `aria-valuemin` or `aria-valuemax`, or used as the step.
