---
"@headless-primitives/command": patch
"@headless-primitives/utils": patch
---

Leave `hidden="until-found"` to the browser on the parts of `hp-command`, so that find in page can reveal them. `base.css` gave `display: none` to `hp-command-input`, `-list`, `-group`, `-item`, `-separator`, `-empty` and `-loading` with that value, and the palette also hid a group whose items had it.

A group now keeps its box, and its heading, while one of its items that match the search has `hidden="until-found"`. Those items are still skipped by the keyboard until the browser reveals them. A plain `hidden` and the search filter hide as before.
