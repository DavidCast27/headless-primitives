---
"@headless-primitives/utils": minor
---

**Breaking for consumers that only load `base.css`:** the panels of `hp-select`, `hp-combobox`, `hp-dropdown-menu`, `hp-context-menu` and `hp-navigation-menu` no longer have a default background, text color, border or radius. All of them except `hp-navigation-menu`, which had none, also lose their shadow. They are transparent until you style them. `base.css` keeps their position, layout and visibility.

To get the previous look back, do one of the following:

- Load `@headless-primitives/styles/index.css`, or `theme.css` plus the file of each component (`select.css`, `combobox.css`, `dropdown-menu.css`, `context-menu.css`, `navigation-menu.css`). If you already use `@headless-primitives/styles`, update it together with this package: older versions relied on `base.css` for these properties.
- Add the removed rules to your own CSS:

  ```css
  hp-select-content,
  hp-combobox-content,
  hp-dropdown-menu-content,
  hp-context-menu-content {
    background-color: var(--hp-surface, Canvas);
    color: var(--hp-text, CanvasText);
    border: 1px solid var(--hp-border, color-mix(in srgb, currentColor 25%, transparent));
    border-radius: var(--hp-radius, 0.5rem);
    box-shadow: var(--hp-shadow-lg, 0 8px 32px rgb(0 0 0 / 0.12), 0 2px 8px rgb(0 0 0 / 0.08));
  }

  hp-navigation-menu-content {
    background-color: var(--hp-surface, Canvas);
    color: var(--hp-text, CanvasText);
    border: 1px solid var(--hp-border, color-mix(in srgb, currentColor 20%, transparent));
    border-radius: var(--hp-radius, 0.375rem);
  }
  ```

The `.hp-badge` class, used only by the documentation site, is also gone from `base.css`.

`base.css` also adds the `hp-floating-in` and `hp-floating-out` keyframes, which `@headless-primitives/styles` uses to animate these panels.
