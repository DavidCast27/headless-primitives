---
"@headless-primitives/select": minor
---

`hp-select` takes part in forms through `ElementInternals`, as `hp-checkbox`, `hp-switch` and `hp-radio-group` do, and no longer adds an `<input type="hidden">` to itself. `form.reset()` brings back the value of the markup, `form="id"` and `<label>` work, the browser restores the value when the user goes back, and a clone sends one entry and not two. React 19 and Vue 3 no longer find an extra element when they hydrate it.

What changes for a page that already uses it:

- `[data-hp-select-hidden-input]` no longer exists. Read `select.value` or `new FormData(form).get(name)`, and listen to `hp-change`.
- A select with no value sends no entry. Before, it sent `name=` with an empty value.
- A disabled select sends nothing, and `Tab` skips it. Before, it sent its value.
- A focused select that is disabled loses the focus, as a native one does, and does not get it back when it is enabled again: for example, when an `hp-change` listener disables it during a save.
- It is also disabled inside a disabled `<fieldset>` or `hp-fieldset`: no mouse, no keyboard, no tab stop, `aria-disabled="true"`, and an open list closes. Its own `disabled` does not change.
- In Chromium, mouse clicks inside a disabled select do not reach the page, as with any disabled form control.
- A click on its `<label>` or `hp-label` focuses the trigger and does not open the list. A `<label>` around the select and a later control now belongs to the select, and that control loses its accessible name: give it a label of its own.
- `required` writes `aria-required` on the trigger. It does not validate the form.
- The entry needs Chrome 77, Firefox 98 or Safari 16.4. In an older browser the select works and sends nothing, where the hidden input did. The forms guide of the docs has an optional polyfill.
