---
"@headless-primitives/navigation-menu": minor
---

The keyboard can now reach the links of an open `hp-navigation-menu` panel, and the panel closes through the order that all the open layers of a page share. The elements, attributes, events and methods are the same, but a panel closes at another moment and in more cases. Look at these first.

**What you may have to change**

- **`Tab` on the trigger of an open panel goes into the panel.** Before, it closed the panel, so no key could reach the links. `ArrowDown` on that trigger goes to the first link or control.
- **The panel closes when the focus goes from the trigger or the panel to an element outside**, also when code moves it.
  - `ArrowLeft` and `ArrowRight` to another trigger close it, and the other panel does not open by itself. Before, it stayed open under a trigger that was not its own.
  - If a link of the panel opens a modal of yours that is outside the menu, the panel closes when that modal takes the focus.
- **A click on another part of the bar closes the panel**, such as a link beside the triggers or an empty part of the list. Before, only a click outside the whole menu did.
- **`stopPropagation()` on a click outside no longer keeps the panel open.** Call `open(value)` in that click: on an open panel it means "stay open".
- **A click outside closes it one task later**, after all the handlers of that click.
  - A test that checks the state after `click()` has to wait: `await new Promise((resolve) => setTimeout(resolve))`.
  - Listeners of `click` on `window`, or added to `document` while the panel is open, now find it open. Use `hp-close` to know that it closed.
  - A handler outside that calls `toggle()` after a wait, such as a `fetch`, opens it again, as before. Read `value` before the wait, and call `open()` or `close()` after it.
- **An Escape with the focus inside closes it at the end of the event, on `window`.** Listeners of `keydown` on `document` or `window` now find it open. One that calls `stopPropagation()` on `document` keeps it open. This includes the handlers of a React app mounted on `document`.
- **A `value` that no item has waits for its item.** An Escape or a click outside no longer empties it: with nothing open, they are for the rest of the page. Call `close()` to empty it.
- **The menu closes, with `hp-close`, when the open item is removed from it.**
  - Before, `value` stayed until an Escape or a click outside, and an item added back was open. Now it comes back closed.
  - Nothing closes if that item, or another one with the same `value`, is added right away, with no `await` in between, or if the whole menu is removed and added again.
- **A simulated click with a `detail` above 0 and no `pointerdown` before it does not close it from outside.** Use `element.click()`, or send the `pointerdown` too.

**Where the focus goes**

- An Escape moves it to the trigger only if it is in the panel or on no element. If it is in another field of the page, it stays there. Before, it always went to the trigger.
- It also goes back to the trigger when the focus is in the panel and the pointer leaves, another panel opens, or your code closes it. Before, the focus was lost.
- It goes back before `hp-close`, and it does not scroll the page.

**Fixed**

- A click on a trigger whose panel the pointer has just opened leaves it open. Before, with a panel open, a click or a tap on another trigger left none open. The next click closes it.
- The panel stays open when the pointer comes back before the time of `close-delay`. Before, it closed if the pointer had left more than one element, such as a link and its panel.
- One Escape closes only what opened last: an `hp-select`, `hp-combobox`, `hp-popover`, `hp-dialog` or another `hp-navigation-menu` inside a panel closes, and the panel stays open. If an element of the panel has cancelled the key, the panel also stays open.
- The Escape that cancels a text in composition, for example in Japanese, no longer closes it.
- A panel that closes also closes what is open inside it, and each one emits its event. Before, it was open again the next time.
- `open()`, `toggle()` and `value` work from the click of a button outside: that click no longer closes the panel.
- A press on the trigger of an `hp-popover`, `hp-select` or `hp-dropdown-menu` closes the panel.
- A drag that starts inside and ends outside, or the other way round, no longer closes it. For example, when you select text.
- A click inside the panel no longer closes it when the menu is in an open shadow root.
- While an `hp-dialog`, `hp-alert-dialog` or `hp-drawer` is open inside the panel, a pointer that leaves does not close the panel.
- A panel that is open but hidden by something around it ignores Escape. So does one inside an element with `inert`: when your page opens a modal of its own and sets `inert` on the rest, the key is for that modal.
- An item, a trigger or a content that is added later takes the state of the menu: if the item has the `value` of the menu, it is open. So does an item that gets its `value` later.
