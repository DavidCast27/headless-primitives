---
"@headless-primitives/radio-group": patch
---

Fix two faults in the radios of `hp-radio-group`.

- A radio that arrives after the group is on the page is checked when its `value` is the value of the group, and the group keeps one tab stop when radios are added, replaced, moved or removed. Before, a list rendered later or rendered again by React or Vue could leave the group with no checked radio and no radio reachable with `Tab`.
- `Space` checks the focused radio and emits `hp-change`. The key is cancelled, so the page no longer scrolls.
