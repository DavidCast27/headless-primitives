---
"@headless-primitives/combobox": minor
---

`hp-combobox` now closes through the order that all the open layers of a page share. Its elements, attributes, events and methods are the same, but the list opens and closes at other moments. Look at these first.

**What you may have to change**

- **`Tab` can choose an option.** `Tab` and `Shift+Tab` close the list. If the user reached the highlighted option with the arrows, `Home` or `End`, they also select it and emit `hp-change`, as `hp-select` does. An option that the list highlights by itself, when it opens or while the user types, is not selected. If a listener of `hp-change` or `hp-close` moves the focus to another control, it stays there: that one `Tab` is cancelled and does not reach the elements around the combobox or `document`.
- **The list closes when the focus leaves the combobox**, also when your code moves it. A list that you open from code while the focus is somewhere else stays open.
- **`stopPropagation()` on a click outside no longer keeps it open.** Call `openCombobox()` in that click: on an open list it means "stay open".
- **A click outside closes it one task later**, after all the handlers of that click. A test that checks the state after `click()` has to wait: `await new Promise((resolve) => setTimeout(resolve))`.
- **An Escape with the focus inside closes it at the end of the event, on `window`.** Listeners of `keydown` on `document` or `window` now find it open. One that calls `stopPropagation()` on `document` keeps it open.
- **An Escape that something else used no longer closes it.** With the focus outside the combobox, an Escape that closes the list does not reach your page.
- **A simulated click with a `detail` above 0 and no `pointerdown` before it closes nothing.** Use `element.click()`, or send the `pointerdown` too.
- **In a `<label>` that contains the combobox, the click that chooses an option is cancelled** (`preventDefault()`). If not, the label would open the list again. A click on a link, a button or a field inside the option is not cancelled.

**What opens it**

- A click on the input opens the list also when the input already has the focus, for example after choosing an option or pressing `Escape`. A click with the list open leaves it open.
- The list no longer opens when the user comes back from another window or tab.
- It no longer opens when a menu or a modal closes and gives the focus back to the input. `Tab` from one of them to the input opens it, as before.
- `openCombobox()`, `toggle()` and `open = true` work from the click of a button outside: that click no longer closes the list. If the combobox is the first control of an `hp-dialog`, the list that opens with the dialog stays open.

**Fixed**

- One Escape closes only the list, and not the `hp-dialog` or `hp-drawer` around it, wherever the focus is.
- The keys of an input method, for example in Japanese, are left alone: the Enter that confirms a text no longer selects an option, and the Escape that cancels it no longer closes the list.
- `disabled` on `hp-combobox` or `hp-combobox-input` closes an open list, and a click on an option never changes the value of a disabled combobox. `select()` still does.
- A press on the trigger of an `hp-popover` closes the list. A drag that starts outside and ends in the combobox does not.
- `aria-activedescendant` is removed when the list closes.
- When the list closes and gives the focus back to the input, the page does not scroll to it.
- After a press on the text of the list, Escape puts the focus in the input. Before, no element had it.
- A press on a disabled option leaves the focus in the input. Before, no element had it, or the `hp-dialog` around it did, and the next `Tab` left the list open.
- A combobox that is removed while it is open no longer computes its position in every frame. One that is moved stays open, as before.
