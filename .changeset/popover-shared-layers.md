---
"@headless-primitives/popover": minor
---

`hp-popover` now closes through the order that all the open layers of a page share. Its elements, attributes, events and methods are the same, but it closes at another moment and in more cases. Look at these first.

**What you may have to change**

- **`stopPropagation()` on a click outside no longer keeps it open.** The usual case is a panel of yours in `<body>`, such as a date picker. Call `open()` of the popover in the click on that panel: on an open popover it means "stay open".
- **A click outside closes it one task later**, after all the handlers of that click.
  - A test that checks the state after `click()` has to wait: `await new Promise((resolve) => setTimeout(resolve))`.
  - Listeners of `click` on `window`, or added to `document` while the popover is open, now find `data-state="open"`. Use `hp-close` to know that it closed.
  - If the handler of that click removes the popover from the page, it still closes and emits `hp-close`, one task later. Before, it emitted nothing.
  - A handler outside that calls `toggle()` after a wait, such as a `fetch`, opens it again, as before. In `requestAnimationFrame` it can come before the popover closes, and then it closes it. Read the state before the wait, and call `open()` or `close()` after it.
- **An Escape with the focus inside closes it at the end of the event, on `window`.** Listeners of `keydown` on `document` or `window` now find it open. One that calls `stopPropagation()` on `document` keeps it open. This includes the handlers of a React app mounted on `document`. Do not stop that key, or call `close()` there.
- **A simulated click with a `detail` above 0 and no `pointerdown` before it closes nothing.** Use `element.click()`, or send the `pointerdown` too.

**What else closes it, or does not**

- A click outside and a scroll of the page also close a popover that has no trigger. Before, only a resize did. So does `disabled` on `<hp-popover>`, which has no such property: put it on the trigger.
- A popover that is open but hidden by something around it ignores Escape.
- When one click closes several popovers, the last one that opened closes first, also when they are side by side. Before, the first one that opened did.
- With the focus outside the popover, an Escape that closes it does not reach your page. In an `hp-dialog` with an open popover and the focus elsewhere in the dialog, the first Escape closes the popover and the next one the dialog. Before, one closed both.
- When a button inside the popover opens an `hp-dialog` that is outside it, the first Escape closes only the dialog.
- With an `hp-dialog`, `hp-alert-dialog` or `hp-drawer` open inside the popover and the focus on no element, update that package too: then Escape is only for the modal. With an older one, it closes both. Before, the modal stayed open and hidden.
- With an `hp-select`, `hp-combobox` or `hp-navigation-menu` open beside a popover that opened earlier, and the focus in neither, the first Escape closes only the popover. Before, it closed both.

**Where the focus goes**

- It goes back to the trigger before `data-state` changes. It was already before `hp-close`.
- An Escape with the focus on no element moves it to the trigger. This is the case after a click on text of the content.
- After a click on a `<label>` outside for a field inside, it ends on the trigger.
- Update `hp-select` too if you have one inside a popover. With an older one, a click on an empty part of the page that closes both leaves the focus on the trigger of the popover.

**Fixed**

- One Escape closes only the popover that opened last, and not two of them side by side. A native `<dialog>` opened over the popover gets the key first.
- The Escape that cancels a text in composition, for example in Japanese, no longer closes it.
- `open()` and `toggle()` work from the click of a button outside: that click no longer closes it.
- A press on the trigger of another popover, select or dropdown menu closes it.
- A drag that starts inside and ends outside, or the other way round, no longer closes it. For example, when you select text.
- A popover that closes also closes what is open inside it. Before, `close()` or a click on the trigger left an inner popover or select open, and it was there again the next time.
- An open popover that is moved, or removed and added again, stays open. Before, it came back closed, with `aria-expanded="true"`, and the next click did nothing.
