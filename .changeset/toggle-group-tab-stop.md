---
"@headless-primitives/toggle-group": patch
---

Give `hp-toggle-group` exactly one tab stop while at least one of its toggles can be used. Before, `Tab` skipped the whole group when nothing was pressed, and stopped at every pressed toggle with `type="multiple"`.

- With `type="single"`, `Tab` enters at the pressed toggle, else at the last focused one, else at the first.
- With `type="multiple"`, it enters at the last focused toggle, else at the first pressed one, else at the first.
- The tab stop moves to another toggle when its toggle is disabled, hidden or removed.
- The arrow keys, `Home` and `End` now skip toggles that are hidden, inert or inside a disabled `<fieldset>`.

The group overwrites any `tabindex` that the page writes on its toggles. Inside `hp-toolbar` the toolbar still manages the tab stop.
