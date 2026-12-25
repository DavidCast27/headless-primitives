---
"@headless-primitives/accordion": patch
"@headless-primitives/alert-dialog": patch
"@headless-primitives/aspect-ratio": patch
"@headless-primitives/avatar": patch
"@headless-primitives/badge": patch
"@headless-primitives/breadcrumb": patch
"@headless-primitives/button": patch
"@headless-primitives/callout": patch
"@headless-primitives/carousel": patch
"@headless-primitives/checkbox": patch
"@headless-primitives/collapsible": patch
"@headless-primitives/color-picker": patch
"@headless-primitives/combobox": patch
"@headless-primitives/context-menu": patch
"@headless-primitives/dialog": patch
"@headless-primitives/drawer": patch
"@headless-primitives/dropdown-menu": patch
"@headless-primitives/field": patch
"@headless-primitives/fieldset": patch
"@headless-primitives/label": patch
"@headless-primitives/meter": patch
"@headless-primitives/navigation-menu": patch
"@headless-primitives/pin-input": patch
"@headless-primitives/popover": patch
"@headless-primitives/progress": patch
"@headless-primitives/radio-group": patch
"@headless-primitives/resizable": patch
"@headless-primitives/scroll-area": patch
"@headless-primitives/select": patch
"@headless-primitives/separator": patch
"@headless-primitives/skeleton": patch
"@headless-primitives/slider": patch
"@headless-primitives/stepper": patch
"@headless-primitives/switch": patch
"@headless-primitives/tabs": patch
"@headless-primitives/toast": patch
"@headless-primitives/toggle": patch
"@headless-primitives/toggle-group": patch
"@headless-primitives/toolbar": patch
"@headless-primitives/tooltip": patch
"@headless-primitives/tree": patch
"@headless-primitives/utils": patch
"@headless-primitives/visually-hidden": patch
---

Fix properties set from JavaScript, which is how React 19 and Vue pass them. In 39 elements, `value`, `checked`, `disabled` and other properties were hidden by class fields, so assigning them updated and reflected nothing. The most visible case was `hp-tabs`, which selected no tab in React 19 or Vue.

Properties and attributes changed after the element is on the page now take effect too:

- `value`, `disabled`, `required` and `orientation` in `hp-radio-group`;
- `disabled`, `name` and `placeholder` in `hp-select`, and `disabled` and `placeholder` in `hp-combobox`;
- `disabled` in `hp-accordion`, `hp-dropdown-menu` and the items of every menu and list;
- `selected` in a single-select `hp-tree`, and `src` and `alt` in `hp-avatar-image`.

Default values are not written as attributes, so existing markup renders the same. What can change for existing code:

- `<hp-checkbox disabled>` no longer toggles on click or `Space`, and its `disabled` and `required` properties match the attributes.
- `<hp-combobox-input disabled>` now disables the input.
- `hp-radio-group`, `hp-toggle-group` and `hp-accordion` enable their items again when they stop being disabled. An item that you disabled, by property or attribute and at any time, stays disabled. Meanwhile, `item.disabled` is `true` if the item or its group is disabled, and setting it to `false` takes effect when the group is enabled. The exception is a grouped `hp-toggle` with a `disabled` attribute that you wrote: remove the attribute, because the property does not. With `hp-toggle-group`, all this needs the `@headless-primitives/toggle` of this release: an older one installed separately forgets that it was disabled while its group was.
- A disabled `hp-accordion` now also disables the items of the accordions nested in it.
- `hp-toggle-group` keeps a `value` assigned before it is connected.
- The triggers of select, dropdown menu, popover, tooltip and navigation menu enter and leave the tab sequence when `disabled` changes. These and the triggers of dialog, alert dialog, drawer, collapsible and accordion get back the `tabindex` they had, instead of always `0`. In `hp-toolbar` they come back with `-1`, because the toolbar chooses the tab stop.
- The triggers of select and dropdown menu have `aria-disabled="true"` when they are disabled on their own, so `hp-toolbar` skips them.
- With nothing checked, the tab stop of `hp-radio-group` is the first enabled radio instead of the first one.
- `aria-required` in `hp-toggle-group` follows `required`.
- Selecting another item right after a `hp-tree` is connected no longer leaves two items selected.
- In the properties fixed here, removing a reflected attribute restores the default value instead of `null`, and assigning `null` or `undefined` to a text property clears it instead of showing that word.
