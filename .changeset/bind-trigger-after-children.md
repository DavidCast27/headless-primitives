---
"@headless-primitives/popover": patch
"@headless-primitives/select": patch
"@headless-primitives/dropdown-menu": patch
"@headless-primitives/context-menu": patch
"@headless-primitives/utils": patch
---

Make the trigger of `hp-popover`, `hp-select`, `hp-dropdown-menu` and `hp-context-menu` work when it connects after the root. With the element definitions loaded before the markup, for example from a `<script>` in `<head>`, or with the root appended to the document before its children, the trigger never opened the component, by pointer or by keyboard, and the keys of the content did nothing. The trigger and the content now report to the root when they connect and when they leave it: one that replaces the first is followed, and one that moves to another root stops acting on the root it left.

`hp-popover-content` is no longer shown as plain content in those cases, nor before its definition loads: `base.css` hides it until it is defined, as it does for `hp-hover-card-content`. A page that loads `base.css` and never loads the popover therefore never shows that content. A popover with content and no `hp-popover-trigger` now has its content hidden until `open()` or `toggle()` is called. A trigger or a content that arrives while the popover is open takes the open state.
