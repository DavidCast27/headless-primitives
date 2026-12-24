---
"@headless-primitives/skeleton": minor
---

**New:** `@headless-primitives/skeleton` adds `<hp-skeleton>`, a headless loading placeholder. It exposes a reflected `loading` boolean (default `true`, `loading="false"` means loaded), an optional `as` hint (`text`, `circle`, `rect`), `data-state="loading" | "loaded"` and `aria-busy`. It ships no animation; shimmer or pulse is up to the consumer.
