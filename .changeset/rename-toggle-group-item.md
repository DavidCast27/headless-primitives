---
"@headless-primitives/toggle-group": minor
---

**BREAKING (`@headless-primitives/toggle-group`):** the inner element renamed from `<hp-toggle>` to `<hp-toggle-item>` to free the `hp-toggle` tag for the new standalone package, and to align with the repo's composite naming convention (`hp-accordion-item`, `hp-dropdown-menu-item`, `hp-select-item`). Migrate `<hp-toggle value="x">` → `<hp-toggle-item value="x">` inside any `<hp-toggle-group>`. The exported class `HeadlessToggle` is now `HeadlessToggleItem`; the type `ToggleOptions` is now `ToggleItemOptions`. The item's `data-hp-component` attribute changed from `toggle` to `toggle-item` (`toggle` now identifies the standalone element), so update selectors such as `[data-hp-component="toggle"]`. Public events (`hp-change` on the group, `hp-toggle-press` on the item) are unchanged.
