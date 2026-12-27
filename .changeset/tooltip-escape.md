---
"@headless-primitives/tooltip": patch
---

`Escape` now closes a visible `hp-tooltip`, whether it was shown by hover or by focus. Focus does not move. Before, the key did nothing to the tooltip, so there was no way to dismiss it without moving the pointer or the focus.

While a tooltip is visible it uses the key: the `keydown` event is cancelled and does not reach other listeners. Inside an `hp-dialog`, `hp-drawer` or `hp-popover`, the first `Escape` closes only the tooltip and the next one closes the container. The same goes for a tooltip around the trigger of an `hp-dropdown-menu`, `hp-popover` or `hp-select`: if the tooltip is still visible with the menu open, because the pointer has not moved since the click, the first `Escape` closes the tooltip and the second one closes the menu. Before, one press closed the menu. A `keydown` listener of the page sees the `Escape` that closes a tooltip only if it listens in the capture phase on `window` or `document`.

If the trigger is no longer rendered when the key is pressed, for example because its container was closed while the tooltip was open, the tooltip is reset and the key is left to the page.
