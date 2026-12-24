---
"@headless-primitives/utils": minor
---

**Breaking for consumers that only load `base.css`:** the panels of `hp-select`, `hp-combobox`, `hp-dropdown-menu`, `hp-context-menu` and `hp-navigation-menu` no longer have a default background, text color, border, radius or shadow. They are transparent until you style them. `base.css` keeps their position, layout and visibility.

To get the previous look back, do one of the following:

- Load `@headless-primitives/styles/index.css`, or `theme.css` plus the file of each component (`select.css`, `combobox.css`, `dropdown-menu.css`, `context-menu.css`, `navigation-menu.css`). If you already use `@headless-primitives/styles`, update it together with this package: older versions relied on `base.css` for these properties.
- Add the rule to your own CSS:

  ```css
  hp-select-content,
  hp-combobox-content,
  hp-dropdown-menu-content,
  hp-context-menu-content,
  hp-navigation-menu-content {
    background-color: Canvas;
    color: CanvasText;
    border: 1px solid color-mix(in srgb, currentColor 25%, transparent);
    border-radius: 0.5rem;
    box-shadow:
      0 8px 32px rgb(0 0 0 / 0.12),
      0 2px 8px rgb(0 0 0 / 0.08);
  }
  ```

The `.hp-badge` class, used only by the documentation site, is also gone from `base.css`.
