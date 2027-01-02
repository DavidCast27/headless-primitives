---
"@headless-primitives/fieldset": patch
---

`hp-fieldset` is named by the legend that it has now. Before, when a legend with an `id` of yours left or was replaced, the fieldset still pointed at it, and the new legend did not name it. Two legends with no `id` no longer get the same one.
