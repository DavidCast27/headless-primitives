---
"@headless-primitives/toggle-group": minor
---

`<hp-toggle>` is now defined by `@headless-primitives/toggle`, a new dependency. Markup, events, `setPressed()` and the `HeadlessToggle` and `ToggleOptions` exports keep working, and importing `toggle-group` still registers both tags.

- A `<hp-toggle>` outside a group is now a standalone toggle: it is reachable with `Tab`, flips on click, `Space` or `Enter`, and emits `hp-change` in addition to `hp-toggle-press`.
- Inside a group, `toggle()` behaves like a click and assigning `pressed` is ignored (it used to throw).
- The ESM build imports `@headless-primitives/toggle`. To load it in a browser without a bundler, map that specifier with an import map or use the UMD build, which is still self-contained.
