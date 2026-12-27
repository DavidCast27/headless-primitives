---
"@headless-primitives/dropdown-menu": patch
"@headless-primitives/context-menu": patch
---

Make the keyboard work in an open `hp-dropdown-menu` and `hp-context-menu`. Before, the arrow keys, Home, End, Enter and Space did nothing in a browser once the menu was open, and Tab did not close it, because the menu listened for them on an element that did not have focus.

- `hp-dropdown-menu`: focus stays on the trigger, as before, and the trigger now passes the keys to the open menu. Enter or Space on the trigger of an open menu chooses the highlighted item instead of opening the menu again.
- `hp-context-menu`: `hp-context-menu-content` gets `tabindex="-1"` and takes focus while the menu is open, however it was opened. When the menu closes, focus goes back to the element that had it before, also when the menu is closed with `toggle()` or `open = false`.
- Tab closes the menu and moves to the next element of the page. The items leave the tab order when the menu closes.
- Enter or Space held down acts once: the press that opens the menu does not choose an item as well, and the press that chooses an item does not open the menu again. Held arrow keys keep moving the highlight.
- `hp-dropdown-menu`: the keys that the open menu handles on its trigger, except Escape, no longer reach listeners around the menu. Inside `hp-toolbar`, the arrow keys, Home and End therefore move the highlight of the open menu and not the focus of the toolbar. With the menu closed, the toolbar works as before.
- `hp-context-menu` finds the focused element inside a shadow root, so focus also goes to the content and back there.
