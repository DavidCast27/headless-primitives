---
"@headless-primitives/accordion": patch
"@headless-primitives/collapsible": patch
---

Write `aria-expanded` and `aria-controls` to every trigger that an `hp-collapsible` or an `hp-accordion-item` owns, and to none that belongs to a component nested in it. Each of them looked up the first trigger and the first content among its descendants, so a second trigger got no ARIA state, and a trigger placed after a content that held a nested collapsible or accordion got none either: the nested trigger and content took the state of the outer one.

A trigger or a content now belongs to the nearest `hp-collapsible` (or `hp-accordion-item`) around it. The first trigger of each one labels its content through `aria-labelledby` and is the only one that gets a generated `id`. When another trigger becomes the first one, the generated `id` moves to it, so it is never repeated.
