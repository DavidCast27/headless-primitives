---
"@headless-primitives/slider": patch
---

`hp-slider` keeps one set of parts when it is moved, or removed and added again. Before, each time added another rail, thumb and header, and screen readers found one more slider. It also keeps its value and its other properties: before, it went back to the ones of its attributes.

A copy made with `cloneNode(true)` or `innerHTML` has one set of parts too, and it works. It starts with the value of its attributes, and its label has an id of its own. Before, the first thumb of a copy did nothing. A copy of a slider in a disabled `hp-fieldset` is not announced as disabled when you put it outside.

An `aria-labelledby` that you write on the thumb of a slider without `label` is no longer removed when `show-value` changes.
