---
"@headless-primitives/radio-group": minor
---

`hp-radio-group` now has the `name` property and takes part in forms, as a group of native radio buttons does. The types and the docs already showed `name`, but the component ignored it.

**Check this when you upgrade:**

- A group that already has `name` in its markup now sends an entry: its `name` with the `value` of the checked radio.
- `form.reset()` now returns the group to the `value` it had when it was first added to the document, with or without a `name`. It does not send `hp-change`. If you keep the value in your own state, update it on the `reset` event. React resets a form after its `action` function ends.
- A `<fieldset disabled>` or a disabled `hp-fieldset` around the group now disables it. Before, its radios could still be changed. The `disabled` property of the group does not change.
- The group is a form control for the browser. It is in `form.elements`, it matches `:disabled`, `:enabled` and `:valid`, and a native `<label>` for it, or around it, names it and sends it a `click`.
- If one native `<label>` is around the group and also around a native control after it, the label now belongs to the group. A click on the label no longer focuses or checks that control, and the control loses its accessible name. Point the label at the control with `for` to keep the old behavior.
- In Chromium, mouse `click`, `dblclick`, `mousedown` and `mouseup` events inside a disabled group no longer reach the group or the page, as with a native disabled button. A popup that closes on a click outside, such as `hp-select`, stays open when that click is on a disabled group.

Nothing is sent when the group has no `name`, when no radio is checked, or when the group or the checked radio is disabled. The browser restores the selection when the user goes back to the page.

`required` is unchanged: it only writes `aria-required` and does not validate the form. The docs now say so.

A subclass of `HeadlessRadioGroup` must use the protected `internals` getter and not call `attachInternals()`. Browsers allow only one call for each element, and the second one throws.

Sending the value needs `ElementInternals`, which Chrome 77, Firefox 98 and Safari 16.4 added. In a browser without it, such as Safari 16.3, the group works and sends nothing.
