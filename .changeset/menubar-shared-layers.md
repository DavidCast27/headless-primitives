---
"@headless-primitives/menubar": minor
---

`hp-menubar` now closes through the order that all the open layers of a page share. Its elements, attributes and events are the same.

**What you may have to change**

- **The Escape that closes a menu now reaches your page, already cancelled.** Before, the menubar stopped it. If a `keydown` handler of yours, around the menubar, on `document` or on `window`, closes something with Escape, make it ignore a key with `event.defaultPrevented`. The menu closes when the key reaches `window`, so these handlers still find it open.
- **Setting `disabled` closes the open menu** and emits `hp-value-change` with an empty `value`. Before, the menu stayed open and its items still worked. Setting `value` on a disabled menubar still opens a menu.
- **A click outside with no press before it closes the menu**: `element.click()`, or the click of a screen reader. Before, only a press did.

**Fixed**

- A menu opened with `value` from code closes with Escape, wherever the focus is. Before, it did only with the focus in the menubar. With the focus outside, your page does not get that key, and the focus stays where it is. With the focus on no element, it goes to the trigger.
- One Escape closes only what opened last: with a popover open beside the menu, one key does not close both.
- An Escape that an element inside the menu has cancelled does not close it.
- When your page opens a modal of its own and sets `inert` on the rest, the Escape is for that modal.
- `Tab` with Option, which Safari uses to reach every control, closes the menu.
