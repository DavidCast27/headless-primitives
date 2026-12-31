---
"@headless-primitives/popover": patch
---

`hp-popover` now closes through the order that all the open layers of a page share. Its elements, attributes, events and methods are the same. These cases are fixed:

- One Escape closes only the popover that opened last, and not two of them side by side. A native `<dialog>` opened over the popover gets the key first.
- The Escape that cancels a text in composition, for example in Japanese, no longer closes it.
- `open()` and `toggle()` work from the click of a button outside: that click no longer closes it.
- A press on the trigger of another popover, select or dropdown menu closes it. So does a click that your page stops with `stopPropagation()`.
- A drag that starts inside and ends outside, or the other way round, no longer closes it. For example, when you select text.
- A popover that closes also closes what is open inside it. Before, `close()` or a click on the trigger left an inner popover or select open, and it was there again the next time.
- An open popover that is moved, or removed and added again, stays open. Before, it came back closed, with `aria-expanded="true"`, and the next click did nothing.

What you may notice:

- **A click outside closes it one task later**, after the handlers of that click. A test that calls `click()` and checks the state has to wait, for example with `await new Promise((resolve) => setTimeout(resolve))`.
- With the focus outside the popover, an Escape that closes it does not reach your page. In an `hp-dialog` with an open popover and the focus elsewhere in the dialog, the first Escape closes the popover and the next one the dialog. Before, one closed both.
- With an `hp-dialog` open inside the popover and the focus on no element, Escape closes both. Before, it closed the popover and left the dialog open and hidden.
- An Escape with the focus on no element moves it to the trigger. This is the case after a click on text of the content.
- Of two nested popovers that one click closes, the inner one now emits `hp-close` first.
- A click outside also closes a popover that has no trigger.
