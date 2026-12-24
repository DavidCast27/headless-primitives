---
"@headless-primitives/toggle": patch
---

`hp-toggle` takes its default `tabindex="0"` when it leaves an `hp-toolbar`, where its default is `-1`. A `tabindex` set by the consumer is kept.
