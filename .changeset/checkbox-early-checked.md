---
"@headless-primitives/checkbox": patch
---

`hp-checkbox` works when `checked` is set before the package loads, as a script of the page or the `.prop` modifier of Vue can do. The value, `"mixed"` included, now shows on screen and goes with the form, and clicks and Space change it. Before, the checkbox stayed as it was in the markup and never changed on screen. A reset of the form still returns to the markup.
