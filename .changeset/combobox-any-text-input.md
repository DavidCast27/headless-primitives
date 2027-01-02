---
"@headless-primitives/combobox": patch
---

`hp-combobox-input` uses the `<input>` of the page when it has no `type`, or `search`, `email`, `tel` or `url`. Before, it only took `type="text"` and added a second input next to any other one, which had the label and did nothing. An input that holds no text, such as a checkbox, is still not the field, and the component adds its own.

With the component loaded before the markup, there is no second input either. An input that arrives later, or that replaces the one of before, works and takes the place of the one that the component added.

The component now adds its input in a microtask, or on `DOMContentLoaded` while the page is parsed, so that the children can arrive first. Code that creates an empty `hp-combobox-input` and reads its input in the same task has to wait for a microtask, for example with `await Promise.resolve()`.
