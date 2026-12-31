---
"@headless-primitives/utils": patch
---

In `base.css`, the opening animations of `hp-popover-content` and `hp-toast` leave nothing applied when they end. Before, a `transform` stayed on the open panel, so the backdrop of an `hp-dialog`, `hp-alert-dialog` or `hp-drawer` inside it was only as big as the panel. The page around it could be clicked, and that click closed the popover with the modal still open. Now the backdrop covers the window, and the modal is centred in the window and not in the panel. A toast in a `top-center` or `bottom-center` container still limits it, because the container is centred with a `transform`.

**You may notice a change if your CSS sets `transform` or `opacity` on an open popover or toast.** The animation used to override both for as long as the panel was open, except with `prefers-reduced-motion: reduce`. Now they apply, and the animation ends in them. If the panel moves or looks different, remove that declaration. `hp-hover-card-content` already applied them, but jumped to them when its animation ended: now it does not.

`hp-toast` now has `position: relative`, so an absolutely positioned child, such as a close button, stays placed on the toast. Before, that depended on the `transform`, and with reduced motion it did not work.

If you use `@headless-primitives/styles`, update it too: its older version puts the `transform` back.
