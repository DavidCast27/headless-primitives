---
"@headless-primitives/accordion": patch
---

Properties that a framework clears now go back to their default.

- `open` of `hp-accordion-item` is always stored as a boolean. Before, `null` or `undefined` from React wrote `aria-expanded="null"` or `"undefined"` on the trigger, and Chromium exposes the first one as expanded.
- Clearing `value` of `hp-accordion-item` gives the generated value again, which the events report. Before, it stayed empty.
- The number `0` as `value` of `hp-accordion-item` is kept. Before, a generated value replaced it in the events.
- `single-panel="false"` is now false, and the attribute is removed. Vue writes that text for `:single-panel="false"`, and it turned the mode on.

The `value` attribute of `hp-accordion-item` is now written at once when you set the property, and it is removed when you clear it.
