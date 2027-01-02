---
"@headless-primitives/label": patch
---

`hp-label` no longer replaces the `aria-labelledby` that its target already has, as its docs say. It still takes the focus there on a click. What it wrote goes when the label leaves the page or its `for` changes: before, the old target kept it.
