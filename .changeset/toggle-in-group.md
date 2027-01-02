---
"@headless-primitives/toggle": patch
---

Inside an `hp-toggle-group`, the `disabled` property of `hp-toggle` does the same as the attribute: the keyboard does not press it, the arrows skip it, and it has `disabled` and `aria-disabled="true"`. It also stays when the whole group is disabled and enabled again. Before, the property only blocked the click, and React and Vue set the property.

A toggle that goes into a group takes its state from the value of the group, also if `setPressed()` was called before or if it comes from another group. A `value` of `null` or `undefined` is now an empty text.
