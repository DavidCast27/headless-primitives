---
"@headless-primitives/drawer": minor
---

`hp-drawer` now closes through the order that all the open layers of a page share. Its elements, attributes, events and methods are the same, but it closes at another moment and in more cases. Look at these first.

**What you may have to change**

- **A click on the backdrop closes it one task later**, after all the handlers of that click.
  - A test that checks the state after `click()` has to wait: `await new Promise((resolve) => setTimeout(resolve))`.
  - `stopPropagation()` and `stopImmediatePropagation()` in that click no longer keep it open.
  - If a handler of that click moves the focus, the drawer still gives it back to what had it before opening. Move it in `hp-hide`.
  - A simulated click with a `detail` above 0 and no `pointerdown` before it closes nothing. Use `element.click()`.
- **An Escape with the focus inside closes it at the end of the event, on `window`.** Listeners of `keydown` on `document` or `window` now find it open. One that calls `stopPropagation()` on the content, on an element around it or on `document` keeps it open. This includes the handlers of a React app. A simulated key has to bubble.
- **With the focus outside it, an Escape that closes it does not reach your page.** If your page opens a modal of its own over it, set `inert` on the rest. Without `inert`, the key is for your modal only while it has the focus and `aria-modal="true"`.
- `disabled` on `<hp-drawer>`, which has no such property, now closes it. Put it on the trigger.

**Fixed**

- Escape closes it wherever the focus is. Before, with no backdrop, a click on an empty part of the page stopped the key from working.
- The Escape that cancels a text in composition, for example in Japanese, no longer closes it.
- With an `hp-popover` beside it that opened later, the first Escape closes only the popover.
- With an inert popover open inside it, for example in a form that you make inert while it saves, Escape closes neither.
- A backdrop that is replaced while it is open works.
- Removed while it is open and added again after the modal around it has closed, it closes too. Before, it came back open.
- An open one that was removed with another modal open in its `<slot>` no longer leaves the page locked, or the Tab key without effect.
- With two copies of the package on the page, the second one with a tag of its own, a drawer that hides inside another no longer hides that one too.
