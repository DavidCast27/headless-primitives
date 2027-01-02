---
"@headless-primitives/combobox": patch
---

A press on any part of `hp-combobox-input`, such as its padding or an icon, focuses the input and opens the list, as a press on the padding of a native `<input>` does. Before, it did nothing, or took the focus out of the input and left the list open. It works with any CSS.

A button, a link or another control of the page inside the field keeps its own press, and so does any element with a `tabindex` or `role="button"`, such as a disabled `hp-button`. For another element that must not focus the input, call `preventDefault()` on its `mousedown`. A disabled combobox ignores the press.
