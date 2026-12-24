---
"@headless-primitives/toggle": minor
---

**New:** `@headless-primitives/toggle` is now a standalone package implementing a pressable button with on/off state (`role="button"` + `aria-pressed`). Distinct from `hp-switch` (setting interruptor) and `hp-toggle-group` (grouped toggles). Ideal for password toggle, formatting toolbars, active filters and similar patterns. The element registers `<hp-toggle>`, exposes a `pressed` boolean property/attribute, a `toggle()` method, and emits `hp-change` with `{ pressed: boolean }`. Keyboard: `Space` and `Enter`. State exposed via `data-state="on" | "off"`.

If `@headless-primitives/toggle-group` is also installed, it must be 1.2.0 or later. Older versions register the same `hp-toggle` tag, and whichever package loads first takes it.
