---
"@headless-primitives/dropdown-menu": minor
"@headless-primitives/utils": patch
---

`hp-dropdown-menu` now runs on `MenuController`, the menu engine of `hp-menubar`. Elements, attributes, properties, methods and event names are the same. What changes:

**Focus**

- The items get real focus. `aria-activedescendant` is no longer set on the trigger, and no item is a tab stop.
- The item under the pointer is highlighted and focused, and emits `hp-highlight`, except while the user is in a text field of the menu.
- `openMenu("last")` and ArrowUp emit `hp-highlight` only for the last item. Before, they also emitted it for the first one.
- `open = true` on an open menu no longer goes back to the first item.
- A menu with `open` in the markup does not take focus or highlight an item when the page loads.
- Focus is on the trigger when `hp-select` and `hp-close` are emitted, and stays where a handler moves it. Before, the trigger took it back.

**Keyboard**

- Typing the start of an item moves to it.
- ArrowLeft and ArrowRight no longer move between items.
- The keys now work after `openMenu()` from code and after a press on a label. If the content is rendered later, they work only when focus is still on the trigger by then.
- When the focused item becomes disabled, ArrowDown goes to the first item and ArrowUp to the last.
- The keys that open the menu, and Escape in an open menu, no longer reach listeners around the menu. Escape in a nested menu closes only that one.
- A text field inside the menu keeps the keys that edit it. Enter no longer selects the highlighted item there, and Space can be typed. ArrowDown and ArrowUp still move from a single-line field to the items, but not with Shift or while an input method composes text.

**Closing**

- A press outside closes the menu on `pointerdown` instead of `click`, and focus does not go back to the trigger.
- The menu also closes when focus moves out of it.
- A button outside that calls `toggle()` on click now opens the menu. Before, the same click closed it at once. A second click closes it and opens it again, also when the handler stops the propagation of the click, which used to close it. Use the trigger, or `openMenu()`.
- The scroll that brings an item into view no longer closes the menu, except in a page with `scroll-behavior: smooth`.

**Items**

- A click from code on an item of a closed menu does nothing. Before, it emitted `hp-select`.
- An item whose own `click` listener sets `aria-disabled="true"` is no longer selected by that click.

**Position**

- The panel is 4px from the trigger instead of 6px. It moves to the other side when it does not fit, and is aligned to the right edge of the trigger in right-to-left pages.
