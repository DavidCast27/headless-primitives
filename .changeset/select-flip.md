---
"@headless-primitives/select": patch
---

The list of `hp-select` opens above the trigger when it does not fit below and fits above. Before, it always opened below, and near the bottom of the window its options were out of view. Inside a container that would cut it above, it stays below.

A list wider than its field moves to the left when it does not fit in the window, and no longer makes the page scroll sideways. Inside a container that would cut it, it moves no further than the left edge of the container.

While it is open, `hp-select-content` has `data-side`, which is `"bottom"` or `"top"`, and `data-align`, which is `"start"`, so that CSS can follow its place.
