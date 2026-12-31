---
"@headless-primitives/carousel": minor
---

`autoplay` now waits while the user is on the carousel and respects reduced motion. Before, the slide kept changing with the pointer or the focus on it, and a focused link in a slide lost the focus when its slide was hidden.

If your page already uses `autoplay`, this changes without any change in your code:

- The rotation is held while the pointer or the focus is on the carousel, also after a click on one of its controls. It goes on, with a full interval, when both leave.
- With `prefers-reduced-motion: reduce`, `autoplay` does not start the rotation. A call to `start()` still does.
- `stop()` and `start()` say whether the rotation is wanted. A stopped carousel stays stopped when the pointer leaves, and a call to `start()` while the rotation is held takes effect when the hold ends.
- What was last asked for also survives a move in the page, or a removal and a new insertion. Before, `autoplay` started again after `stop()`, and a carousel started with `start()` and without `autoplay` stopped. Now the first stays stopped and the second keeps running: call `stop()` if you do not want that.
- Without `loop`, the rotation ends on the last slide. It goes on if the user goes back, if `loop` is turned on or if slides are added.
- `aria-live` on `hp-carousel-content` is `off` while the slides change on their own, and `polite` the rest of the time.

The page still needs a visible control to pause the rotation. The docs page has an example with a button that calls `stop()` and `start()`. Place it outside `hp-carousel`: inside, its own focus would hold the rotation.
