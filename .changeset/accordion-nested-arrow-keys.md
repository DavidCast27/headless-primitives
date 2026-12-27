---
"@headless-primitives/accordion": patch
---

Keep ArrowDown, ArrowUp, Home and End among the triggers of the accordion that owns the focused trigger. Before, an accordion counted the triggers of the accordions nested in its items as its own: with the nested accordion visible, focus left the outer accordion for the inner one, and with it hidden in a closed item the key did nothing, so the next outer trigger could not be reached with the arrows. Home and End went to a nested trigger when it was the first or the last in the document.

The keys inside a nested accordion stay in it, at any depth, and an accordion that is not nested behaves as before.
