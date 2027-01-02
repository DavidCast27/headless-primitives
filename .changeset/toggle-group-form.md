---
"@headless-primitives/toggle-group": minor
---

`hp-toggle-group` takes part in forms. With a `name` and `type="multiple"`, `new FormData(form)` holds one entry for each pressed toggle, in the order of the page, as native checkboxes with the same name do. With `type="single"` it holds one. There is none while nothing is pressed, and a disabled toggle is not sent. `form.reset()`, `form="id"` and `<label>` work, and the browser restores the selection when the user goes back.

What changes for a page that already uses it:

- A group that already has a `name` is now sent with its form. Before, the attribute did nothing.
- `form.reset()` brings back the value that the group had when it was added to the page, with no event, also without a `name`.
- A toggle that arrives late, or that gets another `value`, is pressed if the group has its value, and is not if it does not. Before, it waited for the next change of the group.
- A group that is moved in the page keeps its value. Before, a `value` attribute brought back the one of the markup.
- The `value` attribute, if there is one, follows the property. Before, only the user changed it.
- A disabled group has `aria-disabled="true"`, by its own `disabled` or by a disabled `<fieldset>` or `hp-fieldset`. Before, only its toggles had it. An `aria-disabled` of your own stays.
- In Chromium, mouse clicks inside a disabled group do not reach the page, as with any disabled form control.
- A `<label>` for the group, or around it, now names it. A `<label>` around the group and a later control belongs to the group, and that control loses its accessible name: give it a label of its own.
- The entries need Chrome 77, Firefox 98 or Safari 16.4. In an older browser the group works and sends nothing. The forms guide of the docs has an optional polyfill.
