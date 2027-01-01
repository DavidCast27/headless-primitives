---
"@headless-primitives/utils": minor
---

`Layer` has `hasModalInside`: whether a modal is open inside the layer. It is `true` for a layer with `modal: true`, and for an element of your page with `aria-modal="true"` and `data-state="open"`. Read it before you close a layer because the pointer left it: what opens over a modal takes the pointer too.

`closeOverlaysIn()` and `dismissOverlayOnTopIn()` are deprecated, and the next major version removes them. Nothing changes in them until then, because the published versions of `hp-dialog`, `hp-alert-dialog` and `hp-drawer` import them. In a component of your own, use `Layer`: it closes what it has inside, and decides which layer a press closes.
