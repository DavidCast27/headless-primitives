---
"@headless-primitives/alert-dialog": minor
"@headless-primitives/dialog": major
---

**New:** `@headless-primitives/alert-dialog` is now a standalone package implementing the W3C Alert Dialog pattern (https://www.w3.org/WAI/ARIA/apg/patterns/alertdialog/). It ships 8 custom elements (`hp-alert-dialog`, `hp-alert-dialog-trigger`, `hp-alert-dialog-content`, `hp-alert-dialog-backdrop`, `hp-alert-dialog-title`, `hp-alert-dialog-description`, `hp-alert-dialog-cancel`, `hp-alert-dialog-action`) with `role="alertdialog"` applied automatically, ESC and backdrop click blocked by default, and initial focus on cancel (W3C APG). New events: `hp-cancel` and `hp-action`.

**BREAKING (`@headless-primitives/dialog`):** the `data-alert` attribute is removed. Migrate to `<hp-alert-dialog>` from the new package — the consumer no longer needs to declare `role="alertdialog"`, `aria-modal`, `aria-labelledby` or `aria-describedby` manually; the component applies and links them. See ADR 0013.
