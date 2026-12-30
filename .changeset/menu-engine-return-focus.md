---
"@headless-primitives/utils": minor
---

`MenuController`: add the `returnFocus` option, for a menu that opens away from its trigger, such as a context menu. It returns the element that gets focus when the menu closes with `restoreFocus`, or with Escape or Tab.

- That element has focus before `onOpenChange(false)` runs, and getting it does not scroll the page.
- When it is `null`, or cannot take focus, focus leaves the closed panel.
- Without the option, focus goes back to the trigger as before.
