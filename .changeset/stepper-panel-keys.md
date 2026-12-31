---
"@headless-primitives/stepper": patch
---

`hp-stepper` now handles the arrow keys, `Home` and `End` only when the focus is on one of its steps. Before, it took them from anywhere inside it: in a text field of a panel they changed the step and moved the focus out of the field, and in a stepper inside a panel they also moved the outer one.

The keys on the steps work as before. With the focus on a panel, or on a button inside `hp-stepper-prev`, `hp-stepper-next` or `hp-stepper-finish`, they no longer change the step.
