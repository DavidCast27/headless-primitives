---
"@headless-primitives/accordion": patch
---

`hp-accordion`: with `single-panel`, only one panel stays open however it was opened, and the panel that closes emits its events.

- Opening an item from code, with the `open` property or attribute, now closes the item that was open. Before, both stayed open.
- The item that the accordion closes now emits `hp-change` (`{ open: false, value }`) and `hp-close`, as when the user closes it. Before, it emitted nothing. They come before the `hp-change` and `hp-open` of the item that the user opened, and by then both panels are in their final state. If a listener of yours takes every `hp-change` with `open: false` or every `hp-close` as a panel that the user collapsed, check it: it now also runs when another panel opens.
- An item that code opens still emits nothing itself.
- With more than one open item, the last one stays open and the others close and emit their events: the last one in the document for the initial HTML and when `single-panel` is switched on, and the new item when one is added with `open`.
