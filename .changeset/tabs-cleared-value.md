---
"@headless-primitives/tabs": minor
---

`hp-tabs` with no `value` now selects its first enabled tab, also after the value is cleared.

- Clearing `value` selects the first enabled tab: `null` or `undefined` from React, what Vue does for `undefined`, `""`, or removing the attribute. Before, no tab was selected, no panel was visible and `Tab` skipped the tab list. It emits no `hp-change`.
- The first tab is skipped when it is disabled. Before, it was selected and its panel was shown. While every tab is disabled, none is selected; the first one that you enable then is.
- Tabs that are added after an `hp-tabs` with no `value` connects are also taken into account, and the choice follows what you change in the tabs until the current task ends.

A `value` that is a number now works as a property of `hp-tabs`, `hp-tab` and `hp-tab-panel`, as in `value={1}` in React. It is stored as text, and `hp-change` reports the text. Before, no tab was selected as soon as the attribute was written.

A `value` that matches no tab stays as it was: no tab is selected until one with that value arrives.

**What you may have to change:** if you set `value=""` to show no panel, set a value that no tab has.
