---
"@headless-primitives/radio-group": minor
---

**Inside `hp-toolbar`, the arrow keys no longer select a radio of `hp-radio-group`.** They only move the focus, and `Space` or `Enter` selects the focused radio, as WAI-ARIA says for a radio group in a toolbar. Before, the value changed while the user went past the group to another item.

- In a horizontal toolbar, Left and Right go through all its items, and Up and Down only through the radios of the group. In a vertical one it is the other way around. `Home` and `End` go to the ends of the toolbar.
- The group no longer adds a tab stop to the toolbar. If the one of the toolbar is in the group, it is the checked radio.
- In a popup of a toolbar, such as a dialog, the group works as outside, and its arrows no longer take the focus out of the popup.

Outside a toolbar the arrows still select. The keys that the group handles, there and in a toolbar, change too:

- They skip a radio that is hidden or `inert`. Before, they selected it, and the focus did not go past it.
- In a page from right to left, the left arrow goes to the next radio. In a horizontal toolbar, that key is the one of the toolbar.
- An arrow with Alt, Ctrl or Meta is left to the browser, and one that the page cancels first does nothing.
- A key that leads to the radio that is already checked, such as `Home` on the first one, no longer emits `hp-change`.

When the focused radio is removed, hidden or disabled, the focus goes to the next one, or to the one before if there is none. That one is not selected, and there is no `hp-change`. Before, the focus was lost.

`Tab` can enter the group while a radio can be used. Before, it could not if the checked one was hidden or `inert`.
