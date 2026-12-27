---
"@headless-primitives/dialog": patch
"@headless-primitives/alert-dialog": patch
"@headless-primitives/drawer": patch
"@headless-primitives/utils": patch
---

Give `<body>` back its inline `overflow` when an `hp-dialog`, `hp-alert-dialog` or `hp-drawer` closes. Before, closing one removed the value that the page had set, for example `<body style="overflow: clip">` or `<body style="overflow-y: scroll">`. With several of them open, nested or not, the value given back is the one from before the first one opened, in any closing order. The same value is given back when an open one is removed from the DOM.

An overflow that the page writes on `<body>` while one of them is open is kept when it closes. If the page writes only `overflow-x` or `overflow-y`, the other axis gets back the value it had. An overflow that comes from a stylesheet is not copied to the `style` attribute.
