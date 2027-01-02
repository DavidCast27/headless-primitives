---
"@headless-primitives/combobox": minor
---

`hp-combobox` takes part in forms. With a `name`, `new FormData(form)` holds its `value`, the one of the last option that was chosen: typing does not change it. Without a value there is no entry. `form.reset()`, `form="id"` and `<label>` work, and the browser restores the value and the text when the user goes back.

A `value` that is there before its option now shows the text of the option as soon as that arrives, unless the user has typed. Before, `<hp-combobox value="medium">` started with an empty input. That text does not filter the list: all the options are still there when it opens.

What changes for a page that already uses it:

- A combobox that already has a `name` is now sent with its form. Before, the attribute did nothing. A `name` on the text input still sends the text, in its own entry.
- A `value` that code sets no longer filters the list by its text. The list opens with every option until the user types or chooses one.
- The list opens with the option of the `value` highlighted, so `Enter` keeps it. With a `value` that has no option, or a disabled one, `Enter` chooses nothing and is for the form.
- While the user types, the highlight is always on the first match. Before, after the arrows, it stayed in the same place of the shorter list. An option that is added or removed no longer moves the highlight to another one: it stays at the one that the user reached, or at the one of the `value`.
- Writing the same `value` again, as Vue does on each render, leaves what the user is typing. Before, it brought the text of the option back.
- `form.reset()` brings back the value that the combobox had when it was added to the page, and the text of that option, with no event, also without a `name`. Before, it kept the value and emptied the text.
- Inside a disabled `<fieldset>` or `hp-fieldset` it has `aria-disabled="true"`, and a list that is open closes.
- In Chromium, mouse clicks inside a disabled combobox do not reach the page, as with any disabled form control.
- A `<label>` can point to the `id` of the combobox. It names the input, and a click on it is a click on the input. A `<label>` around the combobox now belongs to it, and the input gets its name through `aria-labelledby`.
- An input without `autocomplete` gets `autocomplete="off"`.
- `value = undefined` is read back as `null`.
- The entry needs Chrome 77, Firefox 98 or Safari 16.4. In an older browser the combobox works and sends nothing. The forms guide of the docs has an optional polyfill.
