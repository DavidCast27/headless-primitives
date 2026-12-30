---
"@headless-primitives/checkbox": minor
---

`hp-checkbox` now has the `name` and `value` properties and takes part in forms, as a native checkbox does. The types already declared both, but the component ignored them.

While the checkbox is checked, its form sends its `name` with its `value`, or with `on` when `value` is empty. Nothing is sent when it has no `name`, when it is not checked (`mixed` counts as not checked), or when it is disabled. The browser restores the state when the user goes back to the page.

**Check this when you upgrade:**

- A checkbox that already has `name` in its markup now sends an entry while it is checked.
- `checked="false"` now means not checked, unlike on a native checkbox, and the checkbox removes the attribute. Vue writes it for `:checked="false"` when the package loads after the page is mounted or hydrated. Before, the checkbox was checked.
- A click on a native `<label>` for the checkbox, or around it, now toggles it and sends one `hp-change`. The label also names it. Before, the label did nothing. If your page toggles the checkbox from a `click` listener on that `<label>`, remove the listener or call `preventDefault()` in it: otherwise each click toggles twice. The same happens with an `hp-label` for the checkbox inside a native `<label>`: keep one of them.
- If one native `<label>` is around the checkbox and also around another control after it, the label now belongs to the checkbox. A click on the text toggles the checkbox and no longer focuses or checks that control, and the control loses its accessible name. Point the label at the control with `for` to keep the old behavior.
- A click on an `hp-button` inside a native `<label>` for the checkbox also toggles the checkbox. The browser only leaves out native controls and links. Move the `hp-button` out of the label.
- `form.reset()` now returns the checkbox to the state it had when it was first added to the document, with or without a `name`. It does not send `hp-change`. If you keep the state yourself, update it on the `reset` event. React resets a form after its `action` function ends.
- A `<fieldset disabled>` or a disabled `hp-fieldset` around the checkbox now disables it. Before, the user could still change it. Its `disabled` property does not change.
- The checkbox is a form control for the browser. It is in `form.elements`, and it matches `:disabled`, `:enabled` and `:valid`.
- In Chromium, mouse `click`, `dblclick`, `mousedown` and `mouseup` events on a disabled checkbox no longer reach it or the page, as with a native disabled button. With `base.css` this only changes inside a `<fieldset disabled>`: on one with the `disabled` attribute, the events already go to the element behind it. A popup that closes on a click outside, such as `hp-select`, stays open when that click is on a checkbox inside a `<fieldset disabled>`.

`required` is unchanged: it only writes `aria-required` and does not validate the form. The docs now say so.

Sending the value needs Chrome 77, Firefox 98 or Safari 16.4. In older browsers the checkbox works and sends nothing.

Setting `checked` to `null` or `undefined` on an unchecked checkbox no longer writes that word in `aria-checked`.
