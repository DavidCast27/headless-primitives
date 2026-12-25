---
"@headless-primitives/popover": patch
---

Return focus to the trigger when `hp-popover` closes while focus is inside its content. Before, focus was lost to `<body>` on `Escape`, on `close()` and on every other way of closing.

- Focus goes back to the element inside `hp-popover-trigger` that had it when the popover opened, for example a native button the trigger wraps, or else to the trigger itself.
- Focus outside the content is left alone, so clicking another control still focuses that control.
- Focus has moved when `hp-close` fires. A listener that focuses the trigger on `hp-close` is no longer needed, and one that focuses another element still works.
