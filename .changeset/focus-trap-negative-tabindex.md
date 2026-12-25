---
"@headless-primitives/utils": patch
"@headless-primitives/dialog": patch
"@headless-primitives/alert-dialog": patch
"@headless-primitives/drawer": patch
---

`FocusTrap` no longer stops on elements with a negative `tabindex`. Before, `Tab` and `Shift+Tab` in a dialog, alert dialog or drawer stopped on every native control with `tabindex="-1"`, so a group with a roving tabindex, such as `hp-color-area`, took several stops instead of one.

- The trap reads the tab stops on every `Tab`, so it follows a tab stop that moves while it is open. From a control with `tabindex="-1"` that was clicked or focused from code, `Tab` continues from its place in the document.
- `Tab` skips elements that cannot take focus, such as hidden, inert or disabled ones. Before, it stayed on the element before them, so the controls after a closed nested dialog could not be reached.
- Only the innermost open dialog handles `Tab`. Before, `Tab` could get stuck in a dialog nested in another one, and two dialogs open side by side overflowed the call stack.
- The trap works inside a shadow root. Before, `Tab` stayed on the first control of a dialog placed in one, and closing it did not return the focus to its trigger.

What this changes for existing code:

- An active trap sets `data-hp-focus-trap` on its container. The attribute is internal: do not rely on it in styles or scripts.
- A trap leaves the focus alone while it is inside another element with `aria-modal="true"` that is not around its container.
- A container whose only controls have a negative `tabindex` still gets the focus on the first of them, but `Tab` no longer moves between them.
