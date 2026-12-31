---
"@headless-primitives/styles": patch
---

The opening animations of the popover, the toast, the accordion, the collapsible and the tabs leave nothing applied when they end. The backdrop of an `hp-dialog`, `hp-alert-dialog` or `hp-drawer` inside one of them now covers the page:

- Inside a popover or a toast, the backdrop was only as big as the panel, because a `transform` stayed on it.
- Inside an accordion, a collapsible or a tab panel, an element of the page with a `z-index` was above the backdrop and could be clicked, because an `opacity` stayed on the panel.

An `opacity` or a `transform` of your own CSS on one of these open panels now applies. Before, the animation overrode it. Update `@headless-primitives/utils` too.
