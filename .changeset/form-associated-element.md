---
"@headless-primitives/utils": minor
---

Add `FormAssociatedElement`, the base class of the components that send a value with a form. It extends `HeadlessElement` and uses `ElementInternals`, so a component adds no `<input type="hidden">` to the page.

- `setFormValue(value, state)` sets what the form sends under the `name` of the element. `null` sends nothing.
- `form` returns the form of the element.
- `internals` gives a subclass the `ElementInternals` of the element. A subclass must use it and not call `attachInternals()`, which throws the second time.
- `isInDisabledFieldset` is on inside a disabled `<fieldset>` or `hp-fieldset`, and `formDisabledCallback()` runs when that can have changed.

In a browser without `ElementInternals` (Safari before 16.4), the component works and sends nothing.
