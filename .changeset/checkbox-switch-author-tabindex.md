---
"@headless-primitives/checkbox": patch
"@headless-primitives/switch": patch
"@headless-primitives/utils": patch
---

Keep the `tabindex` that the page sets on `hp-checkbox` and `hp-switch`. Before, both replaced it with `0` when they were connected and every time their state changed: on a click, and on a write to `checked`, `required` or `disabled`. For example, `tabindex="-1"` did not take them out of the tab sequence. Without a `tabindex`, both still get `tabindex="0"`.

While disabled they still have no `tabindex`. When they are enabled again they get back the one they had, instead of always `0`.

Inside `hp-toolbar`, both keep the `tabindex` that the toolbar wrote, so a change of their state no longer adds a second tab stop. One that is enabled inside the toolbar comes back with `-1`, because the toolbar chooses the tab stop, and gets back its own value when it leaves. For this, the internal `syncTriggerTabindex()` of `@headless-primitives/utils` now treats `role="checkbox"` and `role="switch"` like `role="button"` and `role="combobox"`.

With `hp-switch` inside `hp-toolbar`, this needs the `@headless-primitives/toolbar` of this release, which makes the switch a toolbar item: with an older one, a switch that is enabled inside the toolbar gets `-1` and neither Tab nor the arrow keys reach it.

What can change for existing code: a `tabindex` that the page removes from an enabled checkbox or switch is written again the next time the element is connected or enabled, not on its next change of state.
