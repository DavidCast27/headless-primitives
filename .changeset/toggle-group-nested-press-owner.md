---
"@headless-primitives/toggle-group": patch
---

Keep the press of a toggle in a nested `hp-toggle-group` out of the outer group in two more cases: when a listener replaces or removes the toggle during the event, and when the toggle is in the shadow root of a wrapper inside the nested group. The outer group changed its `value` and emitted its own `hp-change` for those presses.
