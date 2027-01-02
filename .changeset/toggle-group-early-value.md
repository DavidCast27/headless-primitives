---
"@headless-primitives/toggle-group": patch
---

`hp-toggle-group` applies a `value` that is set before the package loads, and the changes that come after it from code. Before, it pressed no toggle and always returned that first value.

An `orientation` that does not exist is now `"horizontal"`, the default. Before, it was written in `aria-orientation`, and the arrows of both directions moved the focus.
