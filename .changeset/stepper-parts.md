---
"@headless-primitives/stepper": patch
---

The parts of `hp-stepper` work when they arrive late or take the place of others.

- A panel that arrives after its step is visible if that step is active. Before, it stayed hidden, without `aria-hidden`, until the active step changed.
- A new `hp-stepper-list`, `hp-stepper-prev` or `hp-stepper-next` gets its orientation or its disabled state when it arrives.
- When steps are added or removed, the stepper is up to date in a microtask, and not in the next frame. If the last step was active and it is removed, `hp-change` is emitted then too, also if the step comes back before the next frame. To replace it without the event, do it in one task. And if it is removed while the stepper is out of the page, `hp-change` is emitted when the stepper comes back. Before, `value` changed without it.
- When fewer steps take the place of all the steps at once, the last one is active and `hp-change` is not emitted, in every case: more steps can still arrive. Before, it depended on how they were replaced.
- After `complete()`, the steps and panels that arrive are completed and hidden too, and none is active.
- `goTo()` with something that is not a step, such as `null` or `undefined`, does nothing. Before, it went to the first step.
