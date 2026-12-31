---
"@headless-primitives/dropdown-menu": minor
---

`hp-dropdown-menu` now closes through the order that all the open layers of a page share. Its elements, attributes, events and methods are the same.

**What you may have to change**

- **`toggle()` leaves the menu closed in the click whose press closed it.** A button outside that calls it now opens the menu with one click and closes it with the next. Before, that click always opened it again. If you had code of your own for that case, remove it. `openMenu()` and `open = true` still open it in that click, so a page that keeps its own state and sets `open` still finds the menu open again: use `toggle()`.
- **A click outside with no press before it closes the menu**: `element.click()`, or the click of a screen reader. Before, only a press did. The focus goes to the trigger if it was in the menu. A test that clicks outside that way and expects an open menu has to change.
- **The Escape that closes the menu now reaches your page, already cancelled.** Before, with the focus in the menu, the menu stopped it. If a `keydown` handler of yours, around the menu, on `document` or on `window`, closes something with Escape, make it ignore a key with `event.defaultPrevented`. The menu closes when the key reaches `window`, so these handlers still find it open.
- **`stopPropagation()` on that key, above the menu, now keeps the menu open.** This includes a handler of a React app mounted on `document`. Do not stop the key, or call `close()` there.
- **When a handler of `hp-select` moves the focus or opens a dialog, `hp-close` now comes after all the handlers of `hp-select`.** Before, it came in the middle, before the later ones.
- **Setting `disabled` closes the open menu**, and emits `hp-close` once. Before, the menu stayed open and its items still worked.
- **With the focus in an element outside, Escape closes the menu and leaves the focus there.** Before, it went to the trigger. With the focus outside `<hp-dropdown-menu>`, your page does not get that key.

**Fixed**

- One Escape closes only what opened last. With an `hp-popover` that opened after the menu, or a menu inside the menu, the first key closes that one and the next one the menu.
- An Escape that an element inside has cancelled does not close the menu.
- A menu opened in a `pointerdown` handler of your page stays open. Before, the focus that the press takes to the button closed it.
- A menu that closes also closes the layers that are open inside it.
- `Tab` with Option, which Safari uses to reach every control, closes the menu.
- When your page opens a modal of its own and sets `inert` on the rest, the Escape is for that modal.
