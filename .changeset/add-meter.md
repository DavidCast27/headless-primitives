---
"@headless-primitives/meter": minor
---

**New:** `@headless-primitives/meter` implements the WAI-ARIA Meter pattern with `<hp-meter>`, `<hp-meter-track>` and `<hp-meter-fill>`. It manages `role="meter"`, `aria-valuenow`, `aria-valuemin`, `aria-valuemax` and `data-range="optimum | sub-optimum | even-less-good"` (resolved from `low`, `high` and `optimum` like the native `<meter>` element), and exposes the fill size through `--hp-meter-percentage`. `max` defaults to `100`.
