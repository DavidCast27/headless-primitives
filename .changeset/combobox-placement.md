---
"@headless-primitives/combobox": patch
---

The list of `hp-combobox` is next to the field that the user sees, `hp-combobox-input` with its border, and no longer next to the `<input>` in it. It starts at the left edge of the field, is as wide as the combobox, and leaves 6px to the field. Before, with `base.css`, it was narrower than the field and covered its bottom edge.

The component no longer writes `min-width` in the `style` of `hp-combobox-content`, so a `min-width` of the page applies. The width of the field now comes from `base.css`: update `@headless-primitives/utils` too. Without `base.css`, add `min-width: 100%` to the list. In a combobox that is wider than its field, the list is as wide as the combobox: give the combobox the width of the field, or the list another `min-width`.

It opens above the field when it does not fit below and fits above, and stays on its side while the user types, as long as it fits there. A list wider than its field moves to the left to stay in the window. Inside a container that would cut it, it does not go past the start of the container.

While it is open, `hp-combobox-content` has `data-side`, which is `"bottom"` or `"top"`, and `data-align`, which is `"start"`, so that CSS can follow its place.

When the list opens again, the option that is still highlighted is in view.
