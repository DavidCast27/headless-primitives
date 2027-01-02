---
"@headless-primitives/toolbar": patch
---

When the first item that can be used is in a group of radios or toggles, `hp-toolbar` gives its first tab stop to the checked or pressed one of that group. Before, it did so only after another item lost the tab stop, and not while the toolbar was hidden.
