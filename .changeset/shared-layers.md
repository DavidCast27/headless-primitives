---
"@headless-primitives/utils": minor
---

New class `Layer`, for a component that opens something over the page. It decides when that closes: with Escape, a press outside, the focus leaving, a scroll or a resize. The component gives it its elements and an `onClose(reason)`, where it writes its state and emits its event.

```ts
import { Layer } from "@headless-primitives/utils";

const layer = new Layer({
  root: this,
  content: () => this.querySelector("my-panel-content"),
  trigger: () => this.querySelector("my-panel-trigger"),
  onClose: (reason) => this.hide(reason),
});

layer.open(); // when the content is visible
layer.close(); // before you hide it
```

All the open layers of the page share one order, also when two packages bring different versions of `@headless-primitives/utils`:

- One Escape closes only the layer on top, wherever the focus is, and nothing around it gets the key.
- A press outside closes it after the click handlers of your page. The press that opens a layer does not close it, and neither does a drag that starts or ends inside.
- A layer that closes also closes the ones inside it, and gives the focus back if it would be lost.

Call `layer.disconnect()` and `layer.reconnect()` from `disconnectedCallback` and `connectedCallback`: an open layer that is moved stays open.

No component of the library uses it yet, so nothing changes in your page.
