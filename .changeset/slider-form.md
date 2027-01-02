---
"@headless-primitives/slider": minor
---

`hp-slider` takes part in forms. With a `name`, `new FormData(form)` holds its value, as with a native `<input type="range">`: there is always one entry, also when nobody set a value. `form.reset()`, `form="id"` and `<label>` work, and the browser restores the value when the user goes back.

What changes for a page that already uses it:

- A slider that already has a `name` is now sent with its form. Before, the attribute did nothing.
- `form.reset()` brings back the value that the slider had when it was added to the page, with no event, also without a `name`. During a drag, the next move changes the value again, as in a native range.
- It is also disabled inside a disabled `<fieldset>` or `hp-fieldset`: no mouse, no touch, no keys, no tab stop, and `aria-disabled="true"`. Before, it still moved. A fieldset that is disabled during a drag ends it with one `hp-change`, as its own `disabled` does.
- Without `base.css`, in Chromium, the mouse clicks on a disabled slider do not reach the page, so they do not close an open popup that waits for the click, such as `hp-popover`.
- A click on a `<label>` for the slider, or on an `hp-label`, focuses the thumb. A `<label>` around the slider and another control now belongs to the first of them.
- The entry needs Chrome 77, Firefox 98 or Safari 16.4. In an older browser the slider works and sends nothing. The forms guide of the docs has an optional polyfill.
