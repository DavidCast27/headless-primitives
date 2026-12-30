---
"@headless-primitives/accordion": minor
"@headless-primitives/toolbar": patch
"@headless-primitives/styles": patch
---

`hp-accordion`: with `single-panel`, the trigger of the open panel now has `aria-disabled="true"`, because the user cannot collapse that panel. This is what the WAI-ARIA Accordion pattern asks for. The trigger works as before: it takes focus, and a click on it does nothing. An `aria-disabled` that you wrote on the trigger before its panel opened is kept.

- That trigger also has `data-hp-locked`. If your CSS styles disabled triggers with `[aria-disabled="true"]`, use `[disabled]` or add `:not([data-hp-locked])`, so that the open trigger does not look disabled.
- An `aria-disabled="true"` that you write while the panel is open cannot be told apart from the one of the component, and is removed when the panel closes. To disable a trigger, use `disabled`.
- When `singlePanel` changes as a property, the triggers now update at once, and the `single-panel` attribute still follows in the next Lit update. `null`, `undefined` and `""` now read back as `false`.
- `hp-toolbar` and its styles still treat that trigger as an enabled item. If you use an accordion inside a toolbar, update both packages, and `@headless-primitives/styles` if you use it.
- Testing tools that wait for an element to be enabled, such as `click()` of Playwright, treat that trigger as disabled.
