---
"@headless-primitives/pin-input": minor
---

`hp-pin-input` takes part in forms. With a `name`, `new FormData(form)` holds what is written in its boxes, as with one native text input: also when the code is not complete, and as an empty text when there is nothing. `form.reset()`, `form="id"` and `<label>` work, `Enter` submits the form of `form="id"`, and the browser restores the code when the user goes back, unless the boxes are `type="password"` or `autocomplete="off"`.

What changes for a page that already uses it:

- A pin input that already has a `name` is now sent with its form. Before, the attribute did nothing. To accept only a complete code, compare `value.length` with `length` when the form is submitted.
- It is now in `form.elements`, before its boxes.
- `form.reset()` also updates `data-state`. Before, an emptied pin input stayed `complete`.
- Inside a disabled `<fieldset>` or `hp-fieldset` it also has `aria-disabled="true"`. Its own `disabled` does not change.
- In Chromium, mouse clicks inside a disabled pin input do not reach the page, as with any disabled form control.
- A click on a `<label>` or `hp-label` with `for` focuses the first box. A `<label>` around the pin input still does.
- In an `hp-change` listener, `data-state` is already the new one.
- A disabled pin input ignores a paste. Before, one that was pasted into a box that was disabled while it had the focus was written.
- A press on a full box selects its character, so the next one replaces it. Before, the press could leave the caret after the text, and the box ignored what was typed: on a second press in Chromium, and on the first one in WebKit. For this, the `mouseup` on a box that has the focus is now `defaultPrevented`.
- The entry needs Chrome 77, Firefox 98 or Safari 16.4. In an older browser the pin input works and sends nothing. The forms guide of the docs has an optional polyfill.
