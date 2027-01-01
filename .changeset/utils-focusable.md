---
"@headless-primitives/utils": minor
---

Two new functions about the focus:

- `canTakeFocus(element, within?)`: whether nothing stops the element from taking the focus, such as `disabled`, a disabled `<fieldset>`, `inert` or styles that do not render it, as with `hidden`. With `within`, what is around that element does not count.
- `hasFocusRing(element)`: whether the browser shows a focus ring for the element, as it does for the keyboard and not for a mouse click on a button. It also looks inside shadow roots.
