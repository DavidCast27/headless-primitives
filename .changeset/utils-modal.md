---
"@headless-primitives/utils": minor
---

Add `Modal`, the internal class that `hp-dialog`, `hp-alert-dialog` and `hp-drawer` share to open, close and find their parts. It is not for your own components: it can change in any version.

`FocusTrap`: with several active traps, only the one on top brings back a focus that leaves. Before, all of them answered, and the last one to be activated won. `activate()` can leave the focus where it is (`takesFocus: false`) and go below other traps (`under`), and `release()` ends a trap without moving the focus.
