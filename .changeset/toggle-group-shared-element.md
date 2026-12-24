---
"@headless-primitives/toggle-group": minor
---

`<hp-toggle>` is now the same element that `@headless-primitives/toggle` publishes, built into this package. Markup, events, `setPressed()` and the `HeadlessToggle` and `ToggleOptions` exports keep working, importing `toggle-group` still registers both tags, and the published files still load without a bundler.

A `<hp-toggle>` **outside** a group is now a standalone toggle. Compared with 1.1.0 it:

- flips on click, `Space` or `Enter`, and emits `hp-change` in addition to `hp-toggle-press`;
- has `tabindex="0"` instead of `-1`;
- reflects the `pressed` and `disabled` attributes.

Inside a group, `toggle()` behaves like a click and assigning `pressed` is ignored (it used to throw).
