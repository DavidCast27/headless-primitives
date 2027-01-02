---
"@headless-primitives/toggle": patch
---

Inside an `hp-toggle-group`, the `disabled` property of `hp-toggle` does the same as the attribute: the keyboard does not press it, the arrows skip it, and it has `disabled` and `aria-disabled="true"`. It also stays when the whole group is disabled and enabled again. Before, the property only blocked the click, and React and Vue set the property.

In a group, `disabled = false` now also removes a `disabled` attribute that the markup has, as it already did outside of one. Before, such a toggle could be pressed with the mouse, but stayed announced as disabled and the arrows skipped it. This is what happened with React after it hydrates. If the whole group is disabled, the toggle is enabled when the group is.

A toggle that goes into a group takes its state from the value of the group, also if `setPressed()` was called before or if it comes from another group. A `value` of `null` or `undefined` is now an empty text.
