---
"@headless-primitives/popover": patch
"@headless-primitives/select": patch
"@headless-primitives/dropdown-menu": patch
"@headless-primitives/context-menu": patch
"@headless-primitives/combobox": patch
---

Keep `hp-popover`, `hp-select`, `hp-dropdown-menu`, `hp-context-menu` and `hp-combobox` open on a click inside them when they are used in a shadow root. Before, every click inside the open panel counted as a click outside and closed it: a field in a popover could not be used, a click on `hp-combobox-input` opened the list and closed it at once, and a right-click inside an open context menu closed it. A click outside still closes them, both elsewhere in the same shadow root and in the page.

The components now read where the click happened from the path of the event, so a click on content that is slotted into the panel, or on an element that its own click handler removes from the panel, also counts as a click inside.

A closed shadow root (`attachShadow({ mode: "closed" })`) around the component still hides the path from the page, and a click inside the panel closes it there as before.
