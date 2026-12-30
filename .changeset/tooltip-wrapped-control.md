---
"@headless-primitives/tooltip": patch
---

`hp-tooltip`: a control inside `hp-tooltip-trigger`, such as a button or a link, is now the element that the tooltip describes, and the only tab stop.

- `hp-tooltip-trigger` no longer gets `tabindex="0"` while it has a focusable element inside, so Tab stops once, on that element. Before, it stopped on the trigger and then on the button. The trigger is a tab stop again when the control is removed or disabled, and stops being one when a control is added. A `tabindex` that you write on the trigger is kept, and a trigger without a control inside gets `tabindex="0"` as before. A control inside a shadow root is not seen: write `tabindex="-1"` on the trigger for a single tab stop.
- `aria-describedby` is now set on the element that has focus in the trigger. Without focus there, it is set on the first control that the trigger wraps, and on the trigger if it wraps none. Before, it was always set on the trigger, so the button with focus had no description. The id of the content is added to the value that the attribute already has, and only that id is removed when the tooltip hides. Before, the attribute was overwritten and then removed.

If your CSS or your tests read `aria-describedby` on `hp-tooltip-trigger`, read it on the control inside the trigger.
