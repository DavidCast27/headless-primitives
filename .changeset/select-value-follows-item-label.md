---
"@headless-primitives/select": patch
---

Make `hp-select-value` follow the label of the selected `hp-select-item` when that label changes, for example when the page switches language or a framework renders the option text again. Before, the trigger kept the old text until the list was opened. A change of the text nodes or of the child elements of the selected item now reaches `hp-select-value` with the list open or closed, without an `hp-change`. A change in an item that is not selected changes nothing, and the placeholder is shown while no item is selected or the selected item has no text.
