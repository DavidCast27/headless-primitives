---
"@headless-primitives/alert-dialog": minor
---

`hp-alert-dialog` now takes its place in the order that all the open layers of a page share. It still uses Escape and stays open, and a click on its backdrop does not close it. Its elements, attributes, events and methods are the same.

**What you may have to change**

- **It uses the Escape wherever the focus is**, and with the focus outside it the key does not reach your page. If your page opens a modal of its own over it, set `inert` on the rest. Without `inert`, the key is for your modal only while it has the focus and `aria-modal="true"`.
- `disabled` on `<hp-alert-dialog>`, which has no such property, now closes it. Put it on the trigger.

**Fixed**

- After a click on its backdrop it still uses Escape. Before, the key went to the page, and could close something else.
- A click on its backdrop closes an `hp-dialog` or an `hp-drawer` that is open inside it. Before, it did nothing. Update that package too: with an older one, the click still does nothing.
- It leaves alone the Escape that cancels a text in composition, for example in Japanese.
- With an inert popover open inside it, it leaves the Escape to the page.
- Removed while it is open and added again after the modal around it has closed, it closes too. Before, it came back open.
- An open one that was removed with another modal open in its `<slot>` no longer leaves the page locked, or the Tab key without effect.
