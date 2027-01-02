---
"@headless-primitives/toggle": patch
---

`hp-toggle` is disabled inside a disabled `hp-fieldset` or `<fieldset>`, as a native button is, also as part of an `hp-toggle-group`: it does not react to the mouse or the keyboard, `Tab` skips it, and it has `aria-disabled="true"`. It works again when the fieldset is enabled. Its own `disabled`, property and attribute, does not change, and a toggle in the first legend stays enabled. Before, it ignored the fieldset.

A control inside the toggle, such as a checkbox or a link, is not disabled: it still works, and its clicks still reach the page.

While the toggle is disabled, in any of these ways, a click on it no longer runs the `click` listeners on it or on the elements around it. The exceptions are the capture listeners of those elements, and one added to the toggle before it is upgraded (the package loads later, or it comes from a `<template>` and is not in the document yet).
