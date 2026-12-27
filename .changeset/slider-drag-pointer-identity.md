---
"@headless-primitives/slider": patch
---

Keep an `hp-slider` drag on the pointer that started it, and end the drag when the slider is disabled.

- The moves, releases and cancels of any other pointer are ignored. Before, a second finger anywhere on the page, or a touch during a mouse drag, moved the value, and lifting it ended the drag with `hp-change`.
- Another pointer that presses the slider during a drag is ignored too: it does not move the value or take the drag over.
- Setting `disabled` during a drag, as a property or as an attribute, ends the drag: the pointer capture is released and the `document` listeners are removed. This also holds when a listener of the slider's own `hp-input` disables it, on the press or on a move. Before, the release emitted `hp-change` from the disabled slider, and enabling the slider before the release resumed the drag with no new press.
- The value the drag reached is committed with one `hp-change`, emitted when `disabled` is set and not on the later release. The slider emits it before it applies the change: in the listener `slider.disabled` is still `false` and `aria-disabled` is not set yet. When the slider is disabled through the attribute, `hasAttribute("disabled")` is already `true` in that listener.
