---
"@headless-primitives/toggle-group": patch
---

Give `hp-toggle-group` exactly one tab stop while at least one of its toggles can be used. Before, `Tab` skipped the whole group when nothing was pressed, and stopped at every pressed toggle with `type="multiple"`.

- With `type="single"`, `Tab` enters at the pressed toggle, else at the last focused one, else at the first.
- With `type="multiple"`, it enters at the last focused toggle, else at the first pressed one, else at the first.
- The tab stop moves to another toggle when its toggle is disabled, hidden or removed.
- The arrow keys, `Home` and `End` now skip toggles that are hidden or inert.
- A nested `hp-toggle-group` now keeps its own value and tab stop. A click, `Space` or `Enter` on one of its toggles no longer changes the outer value too, the arrow keys of the outer group no longer enter it, and setting `value` on the outer group no longer affects its toggles. Disabling the outer group still disables them, and enabling it again enables them unless they or their own group are disabled. Its `hp-toggle-press` and `hp-change` events still bubble.

The group overwrites any `tabindex` that the page writes on its toggles. The only exception is a group inside `hp-toolbar`, where the toolbar manages the tab stop.
