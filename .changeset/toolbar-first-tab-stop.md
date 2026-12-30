---
"@headless-primitives/toolbar": patch
---

`hp-toolbar`: the first tab stop is the first item again when the toolbar holds a component that makes itself focusable.

`hp-button`, `hp-switch`, `hp-checkbox` and the triggers of `hp-dropdown-menu`, `hp-select`, `hp-dialog`, `hp-popover`, `hp-collapsible` and `hp-accordion` write `tabindex="0"` on themselves. The toolbar took that value as a choice, so Tab entered the toolbar at the trigger instead of at the first item, or the toolbar had two tab stops. An `hp-dialog` that starts with a toolbar also gave its initial focus to that trigger.

- The toolbar now gives `tabindex="-1"` to those components, like to any other item. Only a `tabindex="0"` that the author wrote, in the markup or before the element is inserted, makes another item the tab stop. The pressed or checked item of `hp-toggle-group` and `hp-radio-group` keeps its `tabindex="0"`, as before.
- Until an item takes focus, the tab stop goes to an item that is added before the first one, and to the next item when the first one is disabled, hidden or removed. Before, a component that was added or enabled later became a second tab stop.
- An `<input type="hidden">`, such as the one of `hp-select`, is no longer an item. It takes no focus, and it counted for the `index` of `hp-focus-change`.
