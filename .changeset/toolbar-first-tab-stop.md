---
"@headless-primitives/toolbar": patch
---

`hp-toolbar`: the first tab stop is the first item again when the toolbar holds a component that makes itself focusable.

`hp-button`, `hp-switch`, `hp-checkbox` and the triggers of `hp-dropdown-menu`, `hp-select`, `hp-dialog`, `hp-popover`, `hp-collapsible` and `hp-accordion` write `tabindex="0"` on themselves. The toolbar took that value as a choice, so Tab entered the toolbar at the trigger instead of at the first item, or the toolbar had two tab stops. An `hp-dialog` that starts with a toolbar also gave its initial focus to that trigger.

- The toolbar now gives `tabindex="-1"` to those components, like to any other item. Another item is the tab stop when the author wrote its `tabindex="0"`, in the markup or before the element is inserted for the first time, or when the page moves it later: in one step, it gives `tabindex="0"` to the new item and `tabindex="-1"` to the one that had it. The pressed or checked item of `hp-toggle-group` and `hp-radio-group` keeps its `tabindex="0"`, as before.
- Until an item takes focus, the tab stop goes to an item that is added before the first one, and to the next item when the first one is disabled, hidden or removed. Reordering the items does not move it. Before, a component that was added or enabled later became a second tab stop.
- Items that are disabled and enabled again, such as a toolbar that is disabled during a request, leave the tab stop where it was. If its own item was disabled meanwhile, the tab stop ends on that item, on the last one used or on the first one that stayed usable meanwhile. Before, an `hp-button` that was enabled again became a second tab stop, and so did the item that the user had left.
- A toolbar that is not shown, such as one in a closed `hp-dialog`, has its tab stop on the first enabled item that does not have `display: none`, from the `hidden` attribute or from a style, on itself or on an element around it inside the toolbar. Before, a toolbar that started with a disabled trigger could be shown with no tab stop at all. One limit remains: the toolbar checks its items once per frame, so when the item with the tab stop is disabled or hidden and a toolbar that was shown before is shown again before the next frame, an `hp-dialog` puts its initial focus on the element after the toolbar. The tab stop is right one frame later.
- A toolbar that is defined after one of its items took focus leaves the tab stop on that item.
- A component gets its `tabindex="0"` back when it leaves the toolbar, and when the toolbar is removed from the document.
- An `<input type="hidden">`, such as the one of `hp-select`, is no longer an item. It takes no focus, and it counted for the `index` of `hp-focus-change`.
