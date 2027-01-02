---
"@headless-primitives/utils": minor
---

`FormAssociatedElement` has the `name` and `disabled` properties, which each form component had its own copy of, and a protected `isDisabled`, which also counts the fieldsets around the element. `formDisabledCallback()` also runs when `disabled` is set from code. A subclass that declares its own `name` and `disabled` keeps working in JavaScript; in TypeScript, private fields called `_name` or `_disabled` have to be removed or renamed.
