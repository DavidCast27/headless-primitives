---
"@headless-primitives/navigation-menu": patch
---

Fix `TypeError: getTrigger is not a function` when the markup is inserted after the elements are already defined, for example on client-side navigation.
