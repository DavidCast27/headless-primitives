---
"@headless-primitives/color-picker": minor
---

`hp-color-picker` takes part in forms through `ElementInternals`, as `hp-checkbox`, `hp-switch`, `hp-radio-group` and `hp-select` do, and no longer adds an `<input type="hidden">` to itself. `form.reset()` brings back the color of the markup in every part, `form="id"` and `<label>` work, and the browser restores the color when the user goes back. React 19 and Vue 3 no longer find that extra element when they hydrate it.

What changes for a page that already uses it:

- `[data-hp-color-picker-input]` no longer exists. Read `picker.value` or `new FormData(form).get(name)`, and listen to `hp-input` or `hp-change`.
- `form.reset()` changes the color, with no event. Before, the picker kept it. A color that you assign in a `reset` listener is replaced by the one of the markup.
- It is also disabled inside a disabled `<fieldset>` or `hp-fieldset`: no mouse, no keyboard, no text, no tab stop. Before, the area, the sliders and the swatches still took the pointer. Its own `disabled` does not change.
- In Chromium, mouse clicks inside a disabled picker do not reach the page, as with any disabled form control.
- A `<label>` around the picker now belongs to the picker. A click on it focuses the first control, and a click on a part no longer moves the focus to the first one. The text field no longer gets its accessible name from it: use `label` in `hp-color-input`, or a `<label>` with `for` and your own `<input>`.
- `name` is written in the attribute when it is set as a property.
- The entry needs Chrome 77, Firefox 98 or Safari 16.4. In an older browser the picker works and sends nothing, where the hidden input did. The forms guide of the docs has an optional polyfill.

`hp-color-input` no longer takes the key that ends a composition in Safari as one that applies or discards the text.
