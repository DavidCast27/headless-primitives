---
"@headless-primitives/pin-input": patch
---

Properties that a framework clears now go back to their default.

- A cleared `length` gives 4 boxes. Before, `null`, and `0` from Vue, gave one box, and `undefined` kept the last length. A text that is not a number, and any length below 1, also give 4. `Infinity` no longer blocks the page.
- A cleared `placeholder` is `"○"` again in Vue too. An empty one that you set still shows nothing. A number no longer throws.
- When `length` changes, the boxes that stay keep their characters and the focus. Before, all of them were replaced by empty ones.
- A `length`, `type`, `placeholder` or `disabled` property that is set before the element connects is no longer replaced by the attribute.

The `placeholder` property is now reflected to the attribute.
