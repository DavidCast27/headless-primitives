---
"@headless-primitives/accordion": patch
"@headless-primitives/collapsible": patch
---

Make a collapsible or an accordion nested in the content of another one independent of it. A click, Enter or Space on a nested trigger now toggles only the `hp-collapsible` or the `hp-accordion-item` that owns it. Before, the outer one toggled too, in the four combinations of the two components, so opening a nested panel closed the one around it. The outer one emits no `hp-open`, `hp-close` or `hp-change` for it.

A `single-panel` accordion closes only its own items. Opening an item of a nested accordion closes no outer item, and opening an outer item closes no nested one.

How the owner is found:

- An `hp-collapsible-trigger` belongs to the nearest `hp-collapsible` around it, and an `hp-accordion-trigger` to the nearest `hp-accordion-item`. Neither toggles a component of the other kind, also when one stands between the trigger and its owner.
- "Around it" means its ancestors in the light DOM, continued above the shadow root of a wrapper. A trigger with no such ancestor belongs to the nearest one that it reaches through a slot.
- An item belongs to an `hp-accordion` in the same way.
- From outside a closed shadow root the trigger cannot be seen, only the wrapper. Its event goes to the nearest `hp-collapsible` or `hp-accordion-item` around the wrapper, whichever comes first. So does an `hp-trigger-click` dispatched from code on an element that is not a trigger.
- The owner is decided when the event starts. A listener that replaces, moves or removes the trigger later does not change it.

Each package fixes its own components, so one of them can be updated alone: a collapsible stops reacting to nested triggers with this release of `@headless-primitives/collapsible`, and an accordion item with this release of `@headless-primitives/accordion`.

A change to know about: a trigger that is inside the content of an `hp-collapsible` and is also slotted into a second collapsible, in the shadow root of a wrapper, now toggles the first one only, the one around it in the light DOM. Before, it toggled both. The same holds for `hp-accordion-item`.

Not covered, both with a closed shadow root:

- A whole accordion in a closed shadow root inside a collapsible, or a whole collapsible in one inside an accordion item, still toggles the outer one.
- A second trigger of a collapsible that is in a closed shadow root inside a nested accordion item toggles that item and not its collapsible. Before, it toggled both. The same holds for a second trigger of an accordion item inside a nested collapsible.
