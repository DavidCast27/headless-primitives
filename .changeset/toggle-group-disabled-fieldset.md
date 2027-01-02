---
"@headless-primitives/toggle-group": patch
---

Inside a disabled `hp-fieldset` or `<fieldset>`, `hp-toggle-group` skips its toggles with `Tab` and with the keyboard, as `hp-toggle` is now disabled there. Its value does not change, and its tab stop comes back when the fieldset is enabled.
