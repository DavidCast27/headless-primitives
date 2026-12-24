---
"@headless-primitives/styles": minor
---

Take over the look of the `hp-select`, `hp-combobox`, `hp-dropdown-menu`, `hp-context-menu` and `hp-navigation-menu` panels, which `base.css` no longer provides: background, text color, border, radius and shadow. `select.css` and `combobox.css`, empty until now, also round the corners of the options.

Those panels, `hp-accordion-content`, `hp-collapsible-content` and `hp-tab-panel` now animate when they open, except with `prefers-reduced-motion: reduce`. The panel animations keep any `transform` you set on the panel. `theme.css` adds the `--hp-duration-fast`, `--hp-duration`, `--hp-duration-slow`, `--hp-ease` and `--hp-ease-out` tokens.

`tree.css` no longer sets `display` on `hp-tree-group`, because `base.css` controls it.
