---
"@headless-primitives/utils": minor
---

New class `Positioner`, for a component that opens a panel next to something. It keeps the panel where the user can see it: inside the window, and inside every container that scrolls or cuts it.

```ts
import { Positioner } from "@headless-primitives/utils";

const positioner = new Positioner({
  panel: () => this.querySelector("my-panel-content"),
  anchor: () => this.querySelector("my-panel-trigger"),
  gap: 8,
});

const opened = new AbortController();
positioner.start(opened.signal); // when the panel is visible
opened.abort(); // when it closes
```

- **Side.** `side` is `bottom` (the default), `top` or `inline-end`. Without room there, the panel goes to the opposite side, and it stays on it while it fits.
- **Edge.** `align` is `start` (the default) or `end`, in the direction of the text. If the panel does not fit from that edge of the anchor, it lines up with the other one, or else moves as far as it needs.
- **Height.** When the panel fits neither below nor above, it gets a `max-height` for the side with more room, and does not cover its anchor. This needs a panel that can scroll: one with `overflow: visible` keeps its size and moves over the anchor.
- **Width.** The panel keeps the width that it has next to its anchor, also when it moves to another edge. It gets a `max-width` only if it is wider than the window or its container, and it can scroll or its anchor is a point.
- **Margins.** A margin that your CSS gives the panel is more distance, as anywhere in CSS: `margin-top` when the panel is below, `margin-bottom` when it is above, and the other two at the sides. It is added to `gap`, and it counts to know if the panel fits.
- **Anchor.** It can be anything with `getBoundingClientRect()`. For a panel at the pointer, return a rectangle without size and use `inline-end`.
- **Your CSS.** `data-side` (`bottom`, `top`, `inline-end` or `inline-start`) and `data-align` on the panel say where it is.
- **Items.** `positioner.scrollTo(item)` scrolls only the panel, and returns whether the item is in view then.

The panel must be `position: absolute` or `fixed`. While it is open it has inline `left` and `top`, and `right`, `margin-right`, `max-width` and `max-height` if it needs them. Once it has closed, all of them but `left` and `top` have again the value that your page gave them.

This class changes nothing in your page by itself. A component of the library that uses it says so in its own changelog.
