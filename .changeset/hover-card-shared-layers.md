---
"@headless-primitives/hover-card": minor
---

`hp-hover-card` now closes through the order that all the open layers of a page share, and the keyboard can open it with any trigger. The elements, attributes, delays, events and `detail` are the same, but it closes in more cases. Look at these first.

**What you may have to change**

- **`open = false` also closes what is open inside the card**, such as an `hp-popover`, `hp-select` or `hp-dialog`, and each one emits its own event. Before, it stayed open and hidden, and it was there again the next time. If you closed it first, you do not need to. An overlay of your own, marked with `data-hp-overlay-content`, is not closed.
- **When something around the card closes, such as an `hp-popover`, the card closes too** and emits `hp-open-change`. Before, it stayed open and hidden.
- **An Escape with the focus inside the card goes on to the elements around it**, already cancelled, and the card closes when the key gets to `window`. Before, the key stopped at the card. If a listener of yours closes something else with Escape, check `event.defaultPrevented`. One that calls `stopPropagation()` keeps the card open.
- **A click outside with no `pointerdown` before it closes the card**, such as `element.click()` or the click of assistive technology. So does `Enter` or `Space` on a button elsewhere, also while the pointer holds the card open. A simulated click with a `detail` above 0 and no `pointerdown` closes nothing.
- **A click inside `<hp-hover-card>` but outside its trigger and its content closes the card.** Before, everything inside the element counted as the card.
- With an overlay of your own open in the card, and the card inside an `hp-popover`, one Escape closes the popover and the card. Cancel the key in your overlay to use it there.
- A `disabled` attribute set on an open `<hp-hover-card>`, which has no such property, closes it.

**Fixed**

- The trigger is a tab stop when the keyboard reaches nothing in it: its controls are hidden, not rendered, inside `inert`, disabled by a `<fieldset>`, or have `tabindex="-1"`. Before, the focus skipped the trigger and the keyboard could not open the card. An item of a toolbar, or of another group that moves with the arrow keys, still counts as a control.
- When the card closes with the focus in it, the focus goes to the first control of the trigger that takes it. Before, it was lost if the first one was hidden.
- A keyboard focus on a control in the shadow root of another element opens the card and holds it open. In a closed shadow root the browser does not say how the focus got there, so a mouse click on that control holds the card open too.
- One Escape closes only what opened last. With an `hp-popover` that opened later beside the card, the popover closes first.
- The Escape that cancels a text in composition no longer closes the card in Safari.
- A drag that starts outside and ends on the card no longer closes it.
- An open card inside an element with `inert` leaves the Escape to your page: when your page opens a modal of its own and sets `inert` on the rest, the key is for that modal.
