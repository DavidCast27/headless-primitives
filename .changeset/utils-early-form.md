---
"@headless-primitives/utils": patch
---

`form` of `FormAssociatedElement` can be set before the element is defined, in `hp-checkbox`, `hp-switch` and `hp-radio-group` too. It also takes a number as the id of a form. Before, a number left the element without the `form` attribute.
