---
"@headless-primitives/alert-dialog": patch
---

`hp-alert-dialog` works whenever its parts arrive, leave or are replaced, also while it is open.

- A `hp-alert-dialog-content` that is added or replaced while the alert dialog is open is shown open, with its role, and takes the focus. The focus stays in another modal that is open over it, or in what the page has focused inside the new content. Before, the content had no role and stayed under the backdrop, and its buttons could not be pressed.
- A late title or description names the content, and its reference goes when it leaves. Those of a nested alert dialog no longer name the outer one. With no title or description, the `aria-labelledby` and `aria-describedby` that you write on the content are kept.
- If what had the focus when the alert dialog opened is no longer in the page when it closes, the trigger of that moment gets the focus. Before, no element had it.
- With nothing inside that can take the focus, the content itself takes it, on opening and when the focus goes to something behind it. Before, the focus stayed on the element behind it.
- The trigger has `aria-expanded="false"` from the start, and not only after the first close.
- One that is opened before it is in the page locks the scroll when it arrives, and not before.
- The generated ids are now `hp-<uuid>`, without the name of the part. An `id` of yours with that shape, which is what `uid()` returns, is replaced.
