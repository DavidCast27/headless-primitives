---
"@headless-primitives/styles": minor
---

Take over the look of the `hp-select`, `hp-combobox`, `hp-dropdown-menu`, `hp-context-menu` and `hp-navigation-menu` panels, which `base.css` no longer provides: background, text color, border, radius and shadow. `select.css` and `combobox.css` were empty until now and also style the options and the select trigger.

Those panels, `hp-accordion-content`, `hp-collapsible-content` and `hp-tab-panel` now animate when they open, except with `prefers-reduced-motion: reduce`. `theme.css` adds the `--hp-duration-fast`, `--hp-duration`, `--hp-duration-slow`, `--hp-ease` and `--hp-ease-out` tokens.

`tree.css` no longer sets `display` on `hp-tree-group`, because `base.css` shows and hides it.
