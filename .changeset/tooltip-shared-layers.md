---
"@headless-primitives/tooltip": minor
---

Only the focus of the keyboard shows `hp-tooltip`, the pointer can move onto its text, and it closes through the order that all the open layers of a page share. The elements, attributes, delays, methods and events are the same. Look at these first.

**What you may have to change**

- **A click or a tap on a button no longer shows the tooltip at once.** It shows by hover, after `show-delay`. The focus shows it only when it matches `:focus-visible`, as in `hp-hover-card`: a dialog that closes with the mouse and gives the focus back leaves the tooltip closed. With a native `<dialog>`, Safari matches it also after the mouse, so there the tooltip shows. Browsers match it on a text field and on a native `<select>` after a click too, so there nothing changes. In a test, `element.focus()` shows it, and a `focus` event that you send to an element without the focus does not.
- **The tooltip stays while the pointer is on its text**, until the pointer leaves it (WCAG 1.4.13). Take `pointer-events: none` out of your CSS for the content, and cover the space between the two, if there is one, with a `::before` of the content.
- **The tooltip can take a click meant for what it is over.** In a vertical list of buttons, the tooltip of the lower one can stay under a pointer that moves up to the next button, and the click goes to its text. Place it at the side there. Over its own trigger, the click gets to the trigger. Inside a `<label>`, a click on the text does not activate the control.
- **One Escape closes the tooltip and what opened after it**, such as the menu of the button that it describes. Before, the first Escape closed only the tooltip. A dialog, a drawer or a popover around the tooltip still needs another one.
- **When something around the tooltip closes, such as an `hp-popover`, the tooltip closes at once** and emits `hp-close`. Before, it waited for the pointer or the focus to leave.
- A `disabled` attribute set on a visible `<hp-tooltip>`, which has no such property, closes it. The one of `<hp-tooltip-trigger>` works as before.

**Fixed**

- It no longer closes and opens again and again while the pointer moves over a trigger that the tooltip covers, and a click there gets to the trigger. This needs the `base.css` of this release.
- Moved, or removed and added again, while it is visible, it comes back closed and the first hover, focus or `show()` shows it. Before, the first one did nothing, and an `hp-close` came later. As before, the move itself emits nothing.
- Content that arrives or is replaced while the tooltip is visible is visible too. Content that is replaced under the pointer stays open if the new one is under it too, also in Safari, which reports that only when the pointer moves.
- Another window that takes the focus and gives it back neither hides nor shows it.
- The Escape that cancels a text in composition no longer closes it in Safari.
- Inside an element with `inert`, it closes with Escape and leaves the key to your page: when your page opens a modal of its own and sets `inert` on the rest, the key is for that modal.
