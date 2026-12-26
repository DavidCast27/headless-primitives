---
"@headless-primitives/radio-group": patch
---

Make a nested `hp-radio-group` independent of the group around it. Each group now checks, reads and moves focus only among its own radios. A click or an arrow key on a radio of the inner group no longer changes the value of the outer one or makes it emit `hp-change`, the arrow keys, `Home` and `End` of the outer group no longer enter the inner one, and setting `value` on one group no longer checks or unchecks the radios of the other. Each group keeps its own tab stop. Disabling the outer group still disables the radios of the inner one. The `hp-radio-select` and `hp-change` events of the inner group still bubble.
