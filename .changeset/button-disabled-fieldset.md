---
"@headless-primitives/button": patch
---

`hp-button` is disabled inside a disabled `hp-fieldset` or `<fieldset>`, as a native button is: it does not react to the mouse or the keyboard, `Tab` skips it, and it has `aria-disabled="true"`. It works again when the fieldset is enabled. Its own `disabled` does not change, and a button in the first legend stays enabled. Before, it ignored the fieldset.

While the button is disabled, in any of these ways, a click on it no longer runs the `click` listeners that are on the button itself. The exception is a capture listener added before the element is upgraded (the package loads later, or the element comes from a `<template>` and is not in the document yet). When it is enabled again, it gets back the `tabindex` that it had, and not always `0`.

A control inside the button, such as a checkbox or a link, is not disabled: it works with the mouse and the keyboard, and its clicks reach the page. Before, a button with `disabled` stopped the clicks and the keys `Enter` and `Space` of what it has inside.
