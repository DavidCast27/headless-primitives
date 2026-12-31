---
"@headless-primitives/color-picker": patch
"@headless-primitives/fieldset": patch
"@headless-primitives/styles": patch
"@headless-primitives/utils": minor
---

`hp-fieldset` now decides which native controls and elements with an ARIA role such as `<div role="checkbox">` are disabled as a native `<fieldset>` does:

- A fieldset that starts with `disabled`, for example while its data loads, enables its controls again. Before, they stayed disabled. The same happened after `disabled = true` was assigned twice, or after the fieldset was moved while disabled.
- With nested fieldsets, a control that you disabled stays disabled. Before, it could end up enabled, and the form sent it.
- A control that is added while the fieldset is disabled is disabled too, and one that is moved out is enabled.
- If you change `disabled` or `aria-disabled` on a control while the fieldset is disabled, the change has effect when the fieldset is enabled. Before, it was lost.

**You may notice a change in the legend.** As in HTML, the controls in the first legend of a disabled `hp-fieldset` now stay enabled, and the form sends them. This is for an `hp-fieldset-legend` or a `<legend>` that is a direct child of the fieldset, and it includes `hp-checkbox`, `hp-switch` and `hp-radio-group`. If you want a control to be disabled with the group, put it outside the legend. `hp-fieldset-legend` now has `aria-disabled="false"`, so that screen readers do not announce those controls as disabled. In `@headless-primitives/styles`, the legend of a disabled fieldset takes mouse clicks. If your own CSS sets `pointer-events: none` on the disabled fieldset, set it back to `auto` on the legend.

**If your page keeps a control enabled** with its own `MutationObserver`, do not do it inside a disabled `hp-fieldset`: the fieldset disables the control again each time, and the page stops responding.

**Update the packages together.** With an older version of the others, the text input of a disabled `hp-color-picker` can still end up enabled, and an `hp-checkbox`, `hp-switch` or `hp-radio-group` in an `hp-fieldset-legend` stays disabled and is not sent.

The controls that a fieldset disables have a `data-hp-fieldset-disabled` attribute until it is enabled. It replaces `data-hp-was-disabled`. Both are internal.

In `@headless-primitives/color-picker`, the text input of a disabled `hp-color-picker` stays disabled when an `hp-fieldset` around it is enabled.

`@headless-primitives/utils` has a new function, `isInDisabledFieldset(element)`, which tells whether a disabled `hp-fieldset` around the element disables it, with the rule of the first legend. It also finds a subclass of `HeadlessFieldset` under another tag, so `hp-checkbox`, `hp-switch` and `hp-radio-group` now follow one. The selectors that it uses are exported as `FIELDSET_SELECTOR` and `FIELDSET_LEGEND_SELECTOR`.
