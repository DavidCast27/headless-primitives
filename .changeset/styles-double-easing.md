---
"@headless-primitives/styles": patch
---

Fix sixteen `animation` and `transition` declarations that the browser dropped because they had two easing functions: a `--hp-transition*` token, which already contains one, followed by another. With the styles package loaded, the dialog and drawer backdrops, the popover and the toast lost the enter and exit animations of `base.css`, and the step indicator of the stepper had no transition unless `--hp-stepper-indicator-pop` was set to a duration.

The animations of `dialog.css`, `drawer.css`, `popover.css`, `toast.css` and `tooltip.css` now take their duration from `--hp-duration-fast`, `--hp-duration` and `--hp-duration-slow`, as `base.css` does.

The `scale` transition of `hp-stepper-item::before` defaults to `var(--hp-duration-slow) ease-out`, and `--hp-stepper-indicator-pop` now replaces that whole value, so it accepts `300ms` and `300ms ease-in` alike. If you set it to a duration only, the easing is now `ease` and no longer `ease-out`: add `ease-out` to the token to keep it.
