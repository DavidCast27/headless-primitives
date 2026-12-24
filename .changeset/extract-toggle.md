---
"@headless-primitives/toggle": minor
---

**New:** `@headless-primitives/toggle` is now a standalone package implementing a pressable button with on/off state (`role="button"` + `aria-pressed`). Distinct from `hp-switch` (setting interruptor) and `hp-toggle-group` (grouped toggles). Ideal for password toggle, formatting toolbars, active filters and similar patterns. The element registers `<hp-toggle>`, exposes a `pressed` boolean property/attribute, a `toggle()` method, and emits `hp-change` with `{ pressed: boolean }`. Keyboard: `Space` and `Enter`. State exposed via `data-state="on" | "off"`.

`@headless-primitives/toggle-group` 1.1.x and earlier register their own `hp-toggle`, which collides with this package: whichever loads first takes the tag. Use `toggle-group` 1.2.0 or later with it. The same element also works inside `hp-toggle-group`, where the group owns the state.
