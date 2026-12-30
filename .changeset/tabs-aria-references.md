---
"@headless-primitives/tabs": patch
---

`hp-tabs`: `aria-controls` of an `hp-tab` and `aria-labelledby` of an `hp-tab-panel` now name the `id` that the other element has. With an `id` of your own on the panel, `aria-controls` held a generated one, which no element had.

- An `id` that you write on a tab or a panel is never replaced. One that you set, change or remove later is followed when you change it.
- A tab with no panel has no `aria-controls`, and a panel with no tab has no `aria-labelledby`.
- An `aria-controls` or an `aria-labelledby` that you write yourself stays only while the element has no partner. When a partner appears, the component replaces it, as it did before. When that partner leaves, the component removes the attribute and does not restore your value.
- Tabs and panels that are added, removed or moved later, or that get another `value`, are linked again when that happens, without waiting for the next change of tab. This includes a tab or a panel that gets its `value` right after it is appended. A tab that is added later also gets `aria-selected`, `data-state` and `tabindex` then.
- With an `hp-tabs` nested in a panel, each root now manages only its own tabs and panels. Before, the outer root also wrote the ids and the selection of the inner one.
- Every tab and panel without an `id` of yours still gets a generated one, but it no longer contains the `value`. So a `value` with a space works, and two tabs with the same `value` no longer share an `id`. Do not rely on the format of that `id`.
- A tab, a panel or a whole `hp-tabs` copied with `cloneNode` or `outerHTML` gets generated ids of its own. Before, the copy kept the ids of the original.
