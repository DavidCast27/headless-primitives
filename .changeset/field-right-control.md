---
"@headless-primitives/field": minor
---

`hp-field` names the right control.

- A hidden input is never the control.
- `hp-radio-group`, `hp-slider`, `hp-toggle-group`, and an element with `role="radiogroup"` or `role="group"` get the label, the description and the error. Radios, toggles and checkboxes in a group keep their own names.
- In `hp-pin-input` and `hp-color-picker` the label names the group, and each box keeps its name, such as "Digit 1". Before, the label went to the first box. A color picker with no role gets `role="group"`.
- A native `<fieldset>` is a group too. One with a `<legend>` keeps that name, and gets the description and the error.

The label, the description, the error and the control can arrive late, be replaced or leave. A copy of a field has its own ids and links, and a field does not take the parts of one inside it.

The `aria-labelledby` and `aria-describedby` that you write on the control are kept, after the ids of the field. Before, they were replaced.

A click on `hp-field-label` goes to the control, as with `hp-label`. Before, it did nothing. Its `for` is the `id` of the control, also when that `id` is yours.
