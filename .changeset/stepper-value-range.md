---
"@headless-primitives/stepper": patch
---

Ignore a `value` that is not the index of a step: negative, with decimals or past the last one. Before, no step was active, no panel was visible and Tab reached no step.

- `hp-change` is no longer emitted with a value that is not a step.
- A `value` equal to the number of steps does not look completed any more. Only `complete()` and `hp-stepper-finish` complete the stepper.
- A `value` assigned before its step exists is used when the step arrives, also if the steps arrive one by one, and `hp-change` is emitted then and not when it is assigned. A stepper with panels and no `hp-stepper-item` needs `steps` to emit `hp-change`.
- When the active step is removed, the step that takes its place is active, or the last one if there is none.
- When a step is inserted or removed before the active one, or the steps are reordered, `value` stays and the step that now has that index is active. To keep the same step active, update `value`.
- Prev, Next and Finish are updated when steps are added or removed.
- A stepper inside a panel of another one keeps its own state. Before, the outer one counted and changed the steps of the inner one.
- An `orientation` that is not `horizontal` or `vertical` is `horizontal`.
