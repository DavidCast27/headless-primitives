---
"@headless-primitives/utils": patch
---

`FocusTrap` skips hidden inputs. Focusing one does nothing, so `Tab` stopped advancing in a dialog or drawer that contained one, such as the one `hp-select` creates when it has a `name`.
