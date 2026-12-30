---
"@headless-primitives/tabs": patch
---

`hp-tabs`: `aria-controls` of an `hp-tab` and `aria-labelledby` of an `hp-tab-panel` now name the `id` that the other element has. With an `id` of your own on the panel, `aria-controls` held a generated one, which no element had.

- An `id` that you write on a tab or a panel is never replaced. One that you set, change or remove later is followed at once.
- A tab with no panel has no `aria-controls`, and a panel with no tab has no `aria-labelledby`. A value that you wrote in either attribute stays while the element has no partner.
- Tabs and panels that are added, removed or moved later, or that get another `value`, are linked again at once. A tab that is added later also gets `aria-selected`, `data-state` and `tabindex` without waiting for the next change of tab.
- With an `hp-tabs` nested in a panel, each root now manages only its own tabs and panels. Before, the outer root also wrote the ids and the selection of the inner one.
- The generated `id` no longer contains the `value`. So a `value` with a space works, and two tabs with the same `value` no longer share an `id`. Only a tab or a panel that the other one refers to gets a generated `id`. Do not rely on its format.
