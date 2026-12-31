---
"@headless-primitives/menubar": minor
---

`hp-menubar` now closes through the order that all the open layers of a page share. Its elements, attributes and events are the same.

**What you may have to change**

- **The Escape that closes a menu now reaches your page, already cancelled.** Before, the menubar stopped it. If a `keydown` handler of yours, around the menubar, on `document` or on `window`, closes something with Escape, make it ignore a key with `event.defaultPrevented`. The menu closes when the key reaches `window`, so these handlers still find it open.
- **`stopPropagation()` on that key, above the menu, now keeps the menu open.** This includes a handler of a React app mounted on `document`. Do not stop the key, or set `value = ""` there.
- **When a handler of `hp-select` moves the focus or opens a dialog, `hp-value-change` now comes after all the handlers of `hp-select`.** Before, it came in the middle, before the later ones.
- **Setting `disabled` closes the open menu** and emits `hp-value-change` with an empty `value`. Before, the menu stayed open and its items still worked. Setting `value` on a disabled menubar still opens a menu.
- **A click outside with no press before it closes the menu**: `element.click()`, or the click of a screen reader. Before, only a press did. The focus goes to the trigger if it was in the menu.

**Fixed**

- A menu opened with `value` from code closes with Escape, wherever the focus is. Before, it did only with the focus in the menubar. With the focus outside `<hp-menubar>`, your page does not get that key, and the focus stays where it is. With the focus on no element, it goes to the trigger.
- With a submenu opened by the pointer and the focus still on the item that opens it, one Escape closes only the submenu. Before, it closed the whole menu.
- One Escape closes only what opened last: with a popover open beside the menu, one key does not close both.
- An Escape that an element inside the menu has cancelled does not close it.
- A handler of `hp-select` that focuses a field and removes it, as a copy to the clipboard does, no longer loses the focus: it goes to the trigger.
- When your page opens a modal of its own and sets `inert` on the rest, the Escape is for that modal.
- `Tab` with Option, which Safari uses to reach every control, closes the menu.
