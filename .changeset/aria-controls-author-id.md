---
"@headless-primitives/accordion": patch
"@headless-primitives/collapsible": patch
---

Point `aria-controls` of an `hp-collapsible-trigger` or an `hp-accordion-trigger` at the `id` that the content has. With an `id` of your own on the content, `aria-controls` still held the generated one, which no element had. An `id` that is set, changed or removed later is picked up the next time the component syncs, for example when it opens or closes.
