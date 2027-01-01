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

- One Escape closes only the layer on top, wherever the focus is. With the focus in the layer, the key goes on, cancelled, up to `window`, and the layer closes there. To keep the layer open, an element inside it can cancel the key. A handler above it has to call `stopPropagation()`, because there the key is already cancelled.
- A layer whose content is inside an element with `inert` leaves the Escape to your page, and so does a layer that has one of those open inside. When your page opens a modal of its own and sets `inert` on the rest, the key is for that modal. A layer with `modal: true` leaves it also without `inert`, while the focus is in another element with `aria-modal="true"`.
- A press outside closes it after the click handlers of your page. The press that opens a layer does not close it, and neither does a drag that starts or ends inside.
- It works the same in a closed shadow root: a press inside the layer does not close it, and a field in it can use the Escape first.
- A layer that closes also closes the ones inside it, and gives the focus back if it would be lost.

With `pressEvent: "pointerdown"`, as in a menu, a press outside closes the layer when it starts. `layer.isClosedByPress` is then `true` until the click of that press is over. Read it in a method that toggles, and do nothing if it is `true`: otherwise a button of the page that calls the method opens the layer again with every click.

Call `layer.disconnect()` and `layer.reconnect()` from `disconnectedCallback` and `connectedCallback`: an open layer that is moved stays open.

`FocusTrap` no longer takes the Tab key while its container is not rendered.

This class changes nothing in your page by itself. A component of the library that closes through it says so in its own changelog.
