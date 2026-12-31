---
"@headless-primitives/toggle-group": patch
---

Setting the `value` property of `hp-toggle-group` to `null` or `undefined` now clears the group, and `value` returns `[]`. Before, it threw a `TypeError`. React and Vue assign these values to clear a property: React 19 removed the whole app from the page, and Vue left the old toggle pressed.

A string assigned to the property now gives the same result as the `value` attribute, also with commas. Before, `"10"` pressed the toggles `1` and `10`. `false`, as in `value={on && "a"}`, clears the group. A number counts as its text, and an assigned array is copied, so changing it later does not change the group. For TypeScript, `value` accepts all of these and still returns `string[]`. The new type `ToggleGroupValue` describes what you can assign.
