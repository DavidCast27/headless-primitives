---
"@headless-primitives/tree": patch
---

Properties that a framework clears now go back to their default.

- `expanded` of `hp-tree-item` is always stored as a boolean. Before, `null` or `undefined` from React wrote `aria-expanded="null"` or `"undefined"`, and Chromium exposes the first one as expanded.
- Clearing `value` of `hp-tree-item` gives the generated value again, which the events report. Before, it stayed empty.
- The number `0` as `value` of `hp-tree-item` and as `selected` of `hp-tree` works as any other. Before, a generated value replaced the first one, and the second one selected nothing when the tree connected with it.
- `multi-select="false"` is now false, and the attribute is removed. Vue writes that text for `:multi-select="false"`, and it turned the multiple selection on.

`selected` of `hp-tree` now finds its item when one of the two values is a number and the other its text, such as `selected={7}` and `value="7"`.

The `value` attribute of `hp-tree-item` is now written at once when you set the property, and it is removed when you clear it.
