---
"@headless-primitives/utils": minor
---

New function `isComposing(event)`: whether an input method uses the key of a `keydown`, for example the Enter that confirms a text in Japanese. It also knows the last key of a composition in Safari, which has `isComposing: false`.
