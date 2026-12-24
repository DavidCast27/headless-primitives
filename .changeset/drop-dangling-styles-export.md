---
"@headless-primitives/stepper": patch
"@headless-primitives/tabs": patch
---

Remove the `./styles.css` export. It pointed to a file that never existed; use `@headless-primitives/styles` instead.
