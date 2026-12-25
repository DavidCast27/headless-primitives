---
"@headless-primitives/carousel": patch
---

Keep the automatic `aria-label` of `hp-carousel-dot` ("Go to slide N") in step with `index` when it changes after mount, as a property or as an attribute. A numeric string assigned as a property, as Vue and React do, is read as a number. An `aria-label` written by the author is no longer replaced, not even when the dot connects, and the automatic label returns when the author removes theirs.
