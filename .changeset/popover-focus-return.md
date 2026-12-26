---
"@headless-primitives/popover": patch
---

Return focus to the trigger when `hp-popover` closes while focus is inside its content. Before, focus was lost to `<body>` on `Escape`, on `close()` and on every other way of closing.

- Focus goes back to the element inside `hp-popover-trigger` that had it when the popover opened, for example a native button the trigger wraps. If that element cannot take focus any more, or nothing inside the trigger had focus, it goes to the trigger itself.
- Focus outside the content is left alone, so clicking another control still focuses that control.
- Focus has already moved when `hp-close` fires, so a listener that focuses the trigger on `hp-close` is no longer needed. A listener that always focuses another element still works.

A listener that moves focus only while it is inside the content, `if (content.contains(document.activeElement)) other.focus()`, no longer does anything: focus has left the content by then and stays on the trigger. To keep sending focus elsewhere, check the trigger instead: `if (trigger.contains(document.activeElement)) other.focus()`.
