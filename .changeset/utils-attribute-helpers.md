---
"@headless-primitives/utils": minor
---

Add `mirrorAttribute()` and `removeFalse()`, which the components use for an attribute that Lit cannot reflect and for the text `"false"` that Vue writes in an attribute with a dash. They are internal: the components share them, and they can change in any version.
