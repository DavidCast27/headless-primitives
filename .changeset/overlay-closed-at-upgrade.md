---
"@headless-primitives/utils": patch
---

The closed content of `hp-dialog`, `hp-alert-dialog`, `hp-drawer`, `hp-popover` and `hp-tooltip` no longer stays visible and able to take focus for one transition after the components are set up. When the content had been rendered before it got its state, which happens when the page is shown before the definitions load, the closed state ran the closing transition: the content faded out for 150 ms (100 ms in the tooltip), a Tab in that time landed on a control inside it, and with the styles package the backdrop dimmed the page for as long.

`base.css` now gives `display: none` to the content and the backdrop of the dialog, the alert dialog and the drawer, and to the content of the popover and the tooltip, while they have no `data-state`. That content is no longer shown as plain content before its component is set up, and a page that loads `base.css` without the component never shows it.

If you give one of these elements a `display` of your own, keep it to the open state or use a selector that does not win over `hp-dialog-content:not([data-state])`, such as a single class.
