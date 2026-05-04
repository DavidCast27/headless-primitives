---
"@headless-primitives/toggle": minor
"@headless-primitives/toggle-group": minor
---

**New:** `@headless-primitives/toggle` is now a standalone package implementing a pressable button with on/off state (`role="button"` + `aria-pressed`). Distinct from `hp-switch` (setting interruptor) and `hp-toggle-group` (grouped toggles). Ideal for password toggle, formatting toolbars, active filters and similar patterns. The element registers `<hp-toggle>`, exposes a `pressed` boolean property/attribute, a `toggle()` method, and emits `hp-change` with `{ pressed: boolean }`. Keyboard: `Space` and `Enter`. State exposed via `data-state="on" | "off"`.

**BREAKING (`@headless-primitives/toggle-group`):** the inner element renamed from `<hp-toggle>` to `<hp-toggle-item>` to free the `hp-toggle` tag for the new standalone package, and to align with the repo's composite naming convention (`hp-accordion-item`, `hp-dropdown-menu-item`, `hp-select-item`). Migrate `<hp-toggle value="x">` → `<hp-toggle-item value="x">` inside any `<hp-toggle-group>`. The exported class `HeadlessToggle` is now `HeadlessToggleItem`; the type `ToggleOptions` is now `ToggleItemOptions`. Public events (`hp-change` on the group, `hp-toggle-press` on the item) are unchanged.
