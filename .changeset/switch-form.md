---
"@headless-primitives/switch": minor
---

`hp-switch` now has the `name` and `value` properties and takes part in forms, as a native checkbox does. The types already declared both, but the component ignored them.

While the switch is checked, its form sends its `name` with its `value`, or with `on` when `value` is empty. Nothing is sent when it has no `name`, when it is not checked, or when it is disabled. The browser restores the state when the user goes back to the page.

**Check this when you upgrade:**

- A switch that already has `name` in its markup now sends an entry while it is checked.
- `checked="false"` now means not checked, unlike on a native checkbox, and the switch removes the attribute. Vue writes it for `:checked="false"` when the package loads after the page is mounted or hydrated. Before, the switch was checked.
- A click on a native `<label>` for the switch, or around it, now toggles it and sends one `hp-change`. The label also names it. Before, the label did nothing. If your page toggles the switch from a `click` listener on that `<label>`, remove the listener or call `preventDefault()` in it: otherwise each click toggles twice. The same happens with an `hp-label` for the switch inside a native `<label>`: keep one of them.
- If one native `<label>` is around the switch and also around another control after it, the label now belongs to the switch. A click on the text toggles the switch and no longer focuses or checks that control, and the control loses its accessible name. Point the label at the control with `for` to keep the old behavior.
- A click on an `hp-button` inside a native `<label>` for the switch also toggles the switch. The browser only leaves out native controls and links. Move the `hp-button` out of the label.
- `form.reset()` now returns the switch to the state it had when it was first added to the document, with or without a `name`. It does not send `hp-change`. If you keep the state yourself, update it on the `reset` event. React resets a form after its `action` function ends.
- A `<fieldset disabled>` or a disabled `hp-fieldset` around the switch now disables it. Before, the user could still change it. Its `disabled` property does not change.
- The switch is a form control for the browser. It is in `form.elements`, and it matches `:disabled`, `:enabled` and `:valid`.
- In Chromium, mouse `click`, `dblclick`, `mousedown` and `mouseup` events on a disabled switch no longer reach it or the page, as with a native disabled button. With `base.css` this only changes inside a `<fieldset disabled>`: on one with the `disabled` attribute, the events already go to the element behind it. A popup that closes on a click outside, such as `hp-select`, stays open when that click is on a switch inside a `<fieldset disabled>`.

`required` is unchanged: it only writes `aria-required` and does not validate the form. The docs now say so.

Sending the value needs Chrome 77, Firefox 98 or Safari 16.4. In older browsers the switch works and sends nothing.
