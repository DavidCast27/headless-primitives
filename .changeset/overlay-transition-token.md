---
"@headless-primitives/utils": patch
---

Fix the closing transition of the `hp-select`, `hp-combobox`, `hp-dropdown-menu` and `hp-context-menu` panels in `base.css`. It was invalid when `theme.css` from `@headless-primitives/styles` was loaded, so the panels disappeared at once.

These panels now take their duration from `--hp-duration` instead of `--hp-transition`. If you set `--hp-transition` to a plain duration to change their speed, set `--hp-duration` instead. Their transition is also turned off under `prefers-reduced-motion: reduce`.

The panels now become visible as soon as they open, while the opacity still fades in. With `base.css` alone, an item could not take focus from an `hp-open` handler because the panel was still hidden at that moment.
