---
"@headless-primitives/accordion": patch
---

`hp-accordion`: with `single-panel`, only one panel stays open however it was opened, and a user who opens a panel also gets the events of the panel that closes.

- Several open items in single-panel mode are now reduced to one. Opening an item from code, with the `open` property or attribute, closes the item that was open. Before, both stayed open. The last item to open stays: the last one in the document for the initial HTML and when `single-panel` is switched on, and the new item when one is added with `open`.
- When the user opens a panel (click, `Enter` or `Space`), the panel that closes now emits `hp-change` with `{ open: false, value }` and `hp-close`, before the `hp-change` and `hp-open` of the panel that opens. Before, it emitted nothing. A listener that takes every `hp-change` as "this is the open panel" must now read `detail.open`.
- Changes from code still emit nothing. That includes the items that the accordion closes because code opened another one, because `single-panel` was switched on, or because the initial HTML had several open.
- If you keep the open panel in your own state, set it from the events that have `detail.open === true`. The close comes first, while your state still has the old value.
  - A handler like `setState(detail.open ? detail.value : null)` works when the render is batched and runs after the events, in a microtask or later. With a render that runs inside the listener, it empties the state and every panel ends closed.
  - A listener that writes `open` to the items on every event, also when its state did not change, opens the old panel again and the click has no effect. Write only when the state changes.
- A listener of these events can write `open` again. Its value stays, and the events of that item that were still to come are not emitted.
