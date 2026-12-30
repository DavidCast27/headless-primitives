---
"@headless-primitives/tooltip": patch
---

`hp-tooltip`: a control inside `hp-tooltip-trigger`, such as a button or a link, is now the element that the tooltip describes, and the only tab stop.

- `hp-tooltip-trigger` no longer gets `tabindex="0"` while it wraps a control that the keyboard reaches, so Tab stops once, on that control. Before, it stopped on the trigger and then on the button. A trigger without such a control gets `tabindex="0"` as before. That includes a trigger around a control that is disabled (also by a `<fieldset disabled>`), has `hidden` or `inert`, is not rendered, or has `tabindex="-1"` and is not an item of a composite widget such as `hp-toolbar`. A `tabindex` that you write on the trigger, or remove from it, is kept. A control inside a shadow root is not seen: write `tabindex="-1"` on the trigger for a single tab stop.
- `aria-describedby` moves from the trigger to the control: it is now set on every control that the trigger wraps. It is set on the trigger when the trigger wraps no control or is a tab stop itself. Before, it was always set on the trigger, so the button with focus had no description. Elements inside a menu, a listbox, a dialog or a popover nested in the trigger do not get it. The id of the content is added to the value that the attribute already has, and only that id is removed when the tooltip hides or leaves the document. Before, the attribute was overwritten and then removed.

What to check in your code:

- CSS or tests that read `aria-describedby` on `hp-tooltip-trigger` must read it on the control inside the trigger.
- `hp-tooltip-trigger:focus-visible` no longer matches when the trigger wraps a control, because focus no longer stops on the trigger. Style the control, or use `hp-tooltip-trigger:focus-within`.
- An `hp-dialog` whose first focusable element was such a trigger now puts its initial focus on the control inside it. The same holds for any container that moves focus to its first focusable element.
