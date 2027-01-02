---
"@headless-primitives/utils": minor
---

Add `Modal`, the internal class that `hp-dialog`, `hp-alert-dialog` and `hp-drawer` share to open, close and find their parts. It is not for your own components: it can change in any version.

`FocusTrap`:

- With several active traps, only the one on top brings back a focus that leaves. Before, all of them answered, and the last one that could take the focus won.
- With nothing inside that can take the focus, the container itself takes it, when the trap is activated and when the focus leaves. Before, the focus stayed outside.
- `activate({ takesFocus, under })`: with `takesFocus: false` the focus stays where it is, and the trap goes below those of the containers in `under`.
- `deactivate(returnTo)` gives the focus to `returnTo`. Without it, to what had the focus on activation, as before.
- `release()` ends a trap without moving the focus.
