---
"@headless-primitives/utils": patch
---

Add `toBoolean()`, `toNumber()` and `oneOf()`, which turn any value that a framework assigns to a property into one that the component can store. They are internal: the components share them, and they can change in any version.
