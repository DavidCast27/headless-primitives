---
"@headless-primitives/dialog": patch
"@headless-primitives/alert-dialog": patch
"@headless-primitives/drawer": patch
"@headless-primitives/utils": patch
---

Keep the page locked while an `hp-dialog`, `hp-alert-dialog` or `hp-drawer` is open inside a shadow root. Before, closing another one unlocked the page although the first one was still open, because open ones were looked up from the document, which does not see into shadow roots. The open ones are now counted, so the page stays locked until the last one closes or is removed, with open and closed shadow roots.

An open one that is not on the page does not keep it locked: one inside another that is closed, also when it gets there through a slot, and one that the browser no longer renders because the slot it was in was removed.
