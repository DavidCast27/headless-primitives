---
"@headless-primitives/utils": minor
---

`MenuController` now closes through `Layer`, so its menus share one order with all the open layers of the page. Each panel is a layer, and a submenu is a layer inside the one of its menu.

**What you may have to change, if you use `MenuController`**

- The Escape that closes a panel now goes on, cancelled, and the panel closes when the key reaches `window`. Before, the panel stopped the key. A handler of yours above the menu that closes something with Escape has to look at `event.defaultPrevented`. One that calls `stopPropagation()` keeps the panel open.
- When something in `onActivate` moves the focus out of the menu, the menu closes after `onActivate` returns. Before, it closed in the middle.
- A click with no press before it, such as `element.click()` or the click of a screen reader, closes the menu if it is outside.

**New**

- Option `root`: the element of your component. The menu closes when it gets the attribute `disabled`.
- Option `scroll`: with `"close"`, the menu closes when its trigger moves with a scroll, and when the window is resized. The default is `"ignore"`, as before.
- `isClosedByPress` is `true` while the press that closed the menu has not finished. Read it in a method that toggles the menu, and do nothing if it is `true`: otherwise a button outside that calls it opens the menu again.

**Fixed**

- One Escape closes only the panel that opened last, wherever the focus is. An Escape that an element inside has cancelled closes nothing.
- A menu that closes also closes the layers of other components that are open inside it.
- `Tab` with Alt (Option in Safari, where it reaches every control) closes the menu, as `Tab` does.
