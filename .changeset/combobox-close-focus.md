---
"@headless-primitives/combobox": patch
---

`hp-combobox`: `close()` no longer opens the list again. Before, with focus anywhere but in the input, it closed the list and moved focus to the input, and the input opened the list again: the events were `hp-close` and then `hp-open`. With focus outside the input, the same happened with Escape, and when the page was scrolled or the window resized.

- `close()` now returns focus to the input only when focus is inside the combobox: in the input, or in another control that you placed inside it, such as a clear button. When focus is anywhere else on the page it stays there, so a call from code does not take focus from another control.
- `select(value)` no longer moves focus to the input when focus is outside the combobox. Before, it always did. To keep the old result, focus the input first: `combobox.querySelector("input").focus()` and then `select(value)`. A list that was closed opens on that focus and closes on the selection, so `hp-open` and `hp-close` are emitted.
- A click on an option still returns focus to the input.
- When the component returns focus to the input, it does so before `hp-change` and `hp-close`. If a listener of `hp-close` moves focus, it stays where the listener left it. If a listener of `hp-change` moves focus, it stays there only when that is outside the combobox: the list closes after `hp-change`, and that returns focus to the input from any other control inside the combobox. Before, the component took focus back in every case.
- `close()` on a list that is already closed no longer opens it.
- The input still opens the list when it takes focus, with the mouse or with the keyboard.
