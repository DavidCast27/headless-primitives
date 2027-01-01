---
"@headless-primitives/select": minor
---

`hp-select` now closes through the order that all the open layers of a page share. Its elements, attributes, events and methods are the same, but it closes at another moment and in more cases. Look at these first.

**What you may have to change**

- **`stopPropagation()` on a click outside no longer keeps the list open.** Call `openSelect()` in that click: on an open list it means "stay open", and the highlight goes back to where the list opens.
- **A click outside closes it one task later**, after all the handlers of that click.
  - A test that checks the state after `click()` has to wait: `await new Promise((resolve) => setTimeout(resolve))`.
  - Listeners of `click` on `window`, or added to `document` while the list is open, now find it open. Use `hp-close` to know that it closed.
  - If the handler of that click removes the select from the page, it still closes and emits `hp-close`, one task later. Before, it emitted nothing.
  - A handler outside that calls `toggle()` after a wait, such as a `fetch`, opens it again, as before. Read the state before the wait, and call `openSelect()` or `close()` after it.
- **The list closes when the focus goes from the select to an element outside**, also when code moves it.
  - Before, only `Tab` on the trigger or the list closed it.
  - If a listener of `hp-change` or `hp-close` moves the focus to another field, the focus stays there, also when the key is `Tab`. Before, it came back to the trigger. That one `Tab` is cancelled and does not reach the elements around the select or `document`, so that nothing moves the focus further.
- **An Escape with the focus inside closes it at the end of the event, on `window`.** Listeners of `keydown` on `document` or `window` now find it open. One that calls `stopPropagation()` on `document` keeps it open. This includes the handlers of a React app mounted on `document`.
- **In a `<label>` that contains the select, the click that chooses an item is cancelled** (`preventDefault()`). If not, the label would click a `<button>` in the trigger and open the list again. A click on a link, a button or a field inside the item is not cancelled.
- **A simulated click with a `detail` above 0 and no `pointerdown` before it does not close it from outside.** Use `element.click()`, or send the `pointerdown` too.

**Where the focus goes**

- It goes to the trigger before `hp-change` and `hp-close`, and not after them. It never scrolls the page.
- A scroll, a resize and an Escape no longer take the focus from an element outside the select, when code opened the list. `close()` and choosing an item still take it to the trigger.
- `close()` does nothing on a closed list. Before, it moved the focus to the trigger. The same for `select(value)`, which still changes the value.
- With a `<button>` inside the trigger, the focus stays on that button. Before, it went to the `hp-select-trigger` around it.

**Fixed**

- Setting `disabled` on the select, or on its trigger, closes an open list, and a click or a key on an item never changes the value of a disabled select. `select(value)` from code still does.
- `openSelect()`, `toggle()` and `open = true` work from the click of a button outside: that click no longer closes the list.
- `aria-activedescendant` leaves the trigger when the list closes, whatever closes it.
- One Escape closes only the list, and not the `hp-dropdown-menu`, `hp-context-menu` or `hp-navigation-menu` around it. If an element in the select has cancelled the key, the list stays open. A `Tab` that your page has cancelled no longer chooses an item or closes the list. With the focus outside the select, an Escape that closes the list does not reach your page.
- A list that is open but hidden by something around it ignores Escape.
- When your page opens a modal of its own and sets `inert` on the rest, the first Escape is for that modal, and the list under it stays open.
- A press on the trigger of another select, popover or dropdown menu closes the list.
- A drag that starts inside and ends outside, or the other way round, no longer closes it.
- In a select inside an item of another one, the keys work only on the inner one. Before, `Enter` on the inner trigger opened the inner list and also chose an item of the outer one. If the outer one closes, the inner one closes first.
- If a listener of `hp-open` closes the list, `hp-close` is emitted.
