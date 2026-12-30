# @headless-primitives/menubar

## 1.1.3

### Patch Changes

- Publish the current build. The previous version was published by mistake with the build of the version before it, so it had none of the changes that its changelog lists. This version has them.
- Updated dependencies
  - @headless-primitives/utils@1.3.1

## 1.1.2

### Patch Changes

- b859c96: Controls inside a menu of `hp-menubar`, or of any `MenuController`, now get the keys they need. Before, the menu took them, so nothing could be typed in a filter and Space did not press a button.
  - In a text `input`, a `textarea`, a `select` or a `contenteditable` element, the menu keeps only Escape and Tab. From an `input` with a single line of text, ArrowUp and ArrowDown without Shift still move to the items, but in a number, date, time or range `input`, or one with a `list`, they change the value. ArrowLeft and ArrowRight in such a field no longer change the menu.
  - Space and Enter press a button that is not an item, Space toggles a checkbox, a radio or a switch, and Enter follows a link. Inside an item, these keys no longer activate the item directly.
  - While one of those fields has focus, moving the pointer over the items does not take it away, and does not close the submenu that has the field. No item is highlighted on hover during that time.
  - The menu ignores the keys of an input method that is composing text, and does not let them reach the elements around it. So Escape cancels the composition without closing the menu or a dialog that contains it.

- 5fece64: `hp-menubar`: a click on an item now selects it also when a `click` listener on that item calls `stopPropagation()`, replaces the child that was clicked or removes the item. Before, the menu stayed open and no `hp-select` was emitted. The same applies to checkbox and radio items, and to a click on a submenu trigger. A listener on the item that calls `stopImmediatePropagation()` still keeps it from being selected.
  - When a `click` listener or an `hp-change` handler removed the item, `hp-select` is emitted on the item and also on its panel, so that listeners on the menubar get it once. `detail.item` is the item.
  - When a `click` listener removed a checkbox item, its `hp-change` is emitted only on that item. When it removed a radio item, the group does not change.
  - An item is now activated right after its own `click` listeners. A listener inside the item, such as one on a button, can still prevent that with `stopPropagation()`. A listener on an element between the item and its panel no longer can. The same applies to `MenuController`.

- Updated dependencies [7b84c32]
- Updated dependencies [65d8c34]
- Updated dependencies [65d8c34]
- Updated dependencies [b859c96]
- Updated dependencies [5fece64]
  - @headless-primitives/utils@1.3.0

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
