---
"@headless-primitives/utils": patch
---

In `base.css`, the opening animation of `hp-popover-content` leaves nothing applied when it ends. Before, a `transform` stayed on the open popover, so the backdrop of an `hp-dialog`, `hp-alert-dialog` or `hp-drawer` inside it was only as big as the popover. The page around it could be clicked, and that click closed the popover with the modal still open. Now the backdrop covers the window, and the modal is centred in the window and not in the popover.

**Check your CSS if it sets `transform` or `opacity` on `hp-popover-content`.** The animation used to override both for as long as the popover was open, except with `prefers-reduced-motion: reduce`. Now they apply:

- A popover moves if it has a `transform` of yours. Remove it if you do not want that.
- **A popover can become invisible.** If a rule of yours that wins over `base.css` sets `opacity: 0` in every state, the open popover was visible before and now it is not. Set `opacity: 1` for `[data-state="open"]`, or remove the rule.
- If you redefine `@keyframes hp-overlay-in` or `hp-overlay-in-up`, or set only `animation-name`, and rely on the last frame to place the open popover, it loses that position. Put it in the style of the panel, or set `animation-fill-mode: both`.

`hp-hover-card-content` already applied its own `transform` and `opacity`, but jumped to them when its animation ended. Now it does not.

If you use `@headless-primitives/styles`, update it too: its older version puts the `transform` back.
