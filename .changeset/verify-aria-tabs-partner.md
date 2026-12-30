---
"@headless-primitives/styles": patch
---

`verifyAriaContract`: `aria-controls` of an `hp-tab` and `aria-labelledby` of an `hp-tab-panel` are now required only when the element has a partner, that is, a panel or a tab with the same `value` in the same `hp-tabs`. `hp-tabs` no longer writes those attributes on an element that has no partner, so the check reported a tab without a panel as invalid.
