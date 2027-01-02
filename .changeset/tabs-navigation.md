---
"@headless-primitives/tabs": patch
---

The keyboard of `hp-tabs` no longer fails from right to left, or when the selected tab is disabled, hidden or removed.

- From right to left, `ArrowLeft` goes to the next tab and `ArrowRight` to the one before. Before, they were reversed.
- `Tab` can always enter a tab list that has a tab that can be used. Before, it could not if the selected tab had been removed or if no tab had the `value`, and it stopped at the selected tab if that one was disabled.
- The arrows count from the focused tab, which may not be the selected one. Before, they counted from the selected tab, or from the first one if the selected one was disabled.
- `Enter` and `Space` select the focused tab.
- When the focused tab is removed, hidden or disabled, the focus goes to the next one that can be used, or to the one before if there is none. It does not select it: `value` does not change and there is no `hp-change`. When the page renders the tabs again, the focus goes to the new one with the same `value`. Before, the focus went to `<body>`, or stayed on the disabled tab.
- The arrows, `Home` and `End` skip a tab that is `inert`. Before, they stopped at it.
- The arrows, `Home` and `End` with Alt, Ctrl or Meta are for the browser, and those that the page has already cancelled do nothing. The ones of a text field inside a tab are for the field, and so are the ones of anything in `hp-tab-list` that is not in a tab, such as a button that adds one.
