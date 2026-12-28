# @headless-primitives/menubar

## 1.1.1

### Patch Changes

- a51a28a: Fix focus and style edge cases of `hp-menubar`.
  - A dialog opened while focus was on an item, for example with `Space` on a checkbox or radio item, returns focus to the trigger of the menu when it closes. This works with `hp-dialog`, with a native `<dialog>` and with any code that calls `focus()` on the item: `focus()` on an item of a closed menu now focuses the trigger of that menu.
  - Setting `value` while focus is on the trigger of the menu that closes moves focus to the trigger of the menu that opens. This also covers an `hp-select` handler that sets `value`.
  - An `hp-select` handler that replaces the trigger no longer loses focus: focus returns to the item when the handler keeps the menu open, and the menu closes onto the new trigger otherwise.
  - In an iframe without focus, removing the focused item no longer takes focus from the parent page.
  - `menubar.css`: checkbox and radio items inside up to two wrappers, such as `<div role="group">`, no longer overlap their mark.

- Updated dependencies [f4a2ba4]
- Updated dependencies [32e9c2c]
- Updated dependencies [3fb69e9]
- Updated dependencies [953fad1]
- Updated dependencies [ace471e]
- Updated dependencies [1f2b8ce]
- Updated dependencies [ac0af5f]
- Updated dependencies [c5f16bd]
- Updated dependencies [e94a555]
- Updated dependencies [f685abd]
- Updated dependencies [8d75d95]
- Updated dependencies [c7eb402]
- Updated dependencies [b51da60]
- Updated dependencies [bd4d96c]
  - @headless-primitives/utils@1.2.1

## 1.1.0

### Minor Changes

- e7ffa34: **New:** `@headless-primitives/menubar` adds `<hp-menubar>` and its parts, a headless desktop-style menu bar following the WAI-ARIA menubar pattern. Menus support nested submenus, checkbox and radio items, typeahead, RTL and automatic panel placement. Focus moves to the real triggers and items. It emits `hp-value-change`, `hp-select` and `hp-change`.

### Patch Changes

- Updated dependencies [5b12248]
- Updated dependencies [e7718bf]
- Updated dependencies [e7718bf]
- Updated dependencies [a0d4812]
- Updated dependencies [802af16]
- Updated dependencies [1499857]
- Updated dependencies [344f350]
- Updated dependencies [a6026ba]
- Updated dependencies [333b572]
- Updated dependencies [8b50838]
- Updated dependencies [3d562f2]
- Updated dependencies [596589b]
- Updated dependencies [333b572]
- Updated dependencies [f049030]
- Updated dependencies [e7718bf]
- Updated dependencies [3a3d739]
- Updated dependencies [a0d4812]
- Updated dependencies [ea36d9c]
- Updated dependencies [e7718bf]
- Updated dependencies [cbc17cd]
- Updated dependencies [e7ffa34]
- Updated dependencies [73c44ac]
- Updated dependencies [cbc17cd]
- Updated dependencies [f739636]
- Updated dependencies [ca1a256]
- Updated dependencies [33bc28f]
- Updated dependencies [f1f3390]
- Updated dependencies [20ec77a]
  - @headless-primitives/utils@1.2.0
