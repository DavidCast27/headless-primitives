---
"@headless-primitives/navigation-menu": patch
---

`hp-navigation-menu` cancels `Escape` on a trigger only when the key closes an open panel. It cancelled the key with no panel open too, so an `hp-dialog` around the menu could not be closed with `Escape` while a trigger had focus.
