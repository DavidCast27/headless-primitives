---
"@headless-primitives/styles": patch
---

The opening animations of the popover, the accordion, the collapsible and the tabs leave nothing applied when they end. The backdrop of an `hp-dialog`, `hp-alert-dialog` or `hp-drawer` inside one of them now covers the page:

- Inside a popover, the backdrop was only as big as the popover, because a `transform` stayed on it.
- Inside an accordion, a collapsible or a tab panel, an element of the page with a `z-index` was above the backdrop and could be clicked, because an `opacity` stayed on the panel.

**You may notice a change in what is above what.** That `opacity` also made each open accordion, collapsible and tab panel a stacking context, and now it is not one:

- A list that opens in an accordion panel, such as an `hp-select`, is above the next open panel. Before, it was under it.
- A child with a `z-index` is above a sticky header of the page that has a lower one. Before, it was under it.
- A `::before` or another child with `z-index: -1` goes behind the background of the panel, or of what is around it, and can stop being visible. In the accordion this happens with the background that this package gives it.

To get the old behaviour of the last two, set `isolation: isolate` on the panel. The modals and lists inside it are then limited again.

**An `opacity` or a `transform` of your own CSS on one of these open panels now applies.** Before, the animation overrode the `opacity`, and in the popover also the `transform`. A panel that your CSS leaves with `opacity: 0` was visible when open and now it is not.

Update `@headless-primitives/utils` too.
