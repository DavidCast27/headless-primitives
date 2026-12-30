---
"@headless-primitives/context-menu": minor
---

`hp-context-menu` now uses `MenuController`, the menu engine that `hp-menubar` uses. Elements, attributes, properties, methods and event names are the same. These changes are visible:

**Focus and highlight**

- The highlighted item has real focus, and `aria-activedescendant` is no longer set. `hp-context-menu-content` only has focus when no item can have it, or after a press on a label.
- Items keep `tabindex="-1"` while the menu is open. Before, one of them had `0`.
- The item under the pointer is highlighted, except while a text field in the panel has focus. No item is highlighted while focus is on a field, a button or a label outside the items.
- `data-highlighted` is removed before `hp-select` is emitted, and not after.
- After the highlighted item is disabled, ArrowDown goes to the first item and not to the next one.

**Keyboard**

- Typing moves to the next item whose text starts with the typed characters.
- In a text field inside the panel, all keys work as in any field, except Escape and Tab and, in a single-line one, ArrowUp and ArrowDown without Shift. Before, Space, Home, End, ArrowLeft and ArrowRight did not reach the field, and Enter selected the highlighted item; now Enter selects nothing there.
- Space and Enter press a button inside the panel. Before, they selected the highlighted item.
- The menu ignores the keys of an input method that is composing text, so Escape cancels the composition and does not close the menu.
- ArrowLeft and ArrowRight no longer move through the items. Keys pressed with Control, Alt or Meta are left to the browser.
- The `keydown` of a key that the menu uses no longer bubbles out of `hp-context-menu-content`. Tab still does.

**Closing**

- A press outside closes the menu on `pointerdown` instead of `click`, and a `click()` from code outside no longer closes it.
- After a press on an empty part of the page, focus stays on the page. After any press outside, the element that had focus before the menu opened gets it for a moment, with its `focus` and `blur` events.
- A button outside whose `click` calls `toggle()` now opens the menu; before, it opened and closed at once. It cannot close it: the press closes the menu and the click opens it again.
- The menu closes when focus moves to an element outside it, and when another context menu is opened from code. One that is nested in its content is the exception, and Escape closes only the inner one.

**Selecting**

- `item.click()` only selects while the menu is open.
- An item that its own `click` listener disables is not selected by that click.

**Events**

- `hp-highlight` is emitted when the pointer highlights an item, and once when the menu opens. Before, a right click emitted it twice, and `openMenu("last")` also emitted it for the first item.
- Setting `open` to `true` on an open menu no longer moves the highlight to the first item.
- A listener of `hp-open` or `hp-highlight` that closes the menu while it opens now always gets `hp-open` and then `hp-close`.

**Position**

- The panel opens towards the other side of the pointer when it does not fit in the viewport and fits there. With `dir="rtl"` it opens to the left.
- The panel is at the exact pointer position also when the root has a border.
- The menu no longer closes as soon as it opens near an edge of the viewport where the panel fits on the other side of the pointer. It still does when the first item ends up out of view.

**Fixed**

- With a context menu nested in the trigger of another one, the outer menu opened the panel of the nested one.
