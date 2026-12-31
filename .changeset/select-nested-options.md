---
"@headless-primitives/select": patch
---

`hp-select` no longer takes the options of another `hp-select` inside one of its items as its own. Before, when the outer select opened, the option selected in the inner one lost its `aria-selected="true"`, the arrow keys of the outer list stopped on the inner options, and one of them could become the value of the outer select.
