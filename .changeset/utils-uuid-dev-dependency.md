---
"@headless-primitives/utils": patch
---

Installing the package no longer installs `uuid`. The published files already contain the code that they use from it, so nothing loaded the installed copy. The ids do not change, and they still work on pages without HTTPS.
