---
"@headless-primitives/utils": minor
---

Add `positionOverlay()`, which places a `fixed` or `absolute` overlay below its anchor, flips it above when only that side has room, and keeps it horizontally inside the viewport. It works under transformed and scaled ancestors, but not rotated or skewed ones. `hp-popover` now uses it.
