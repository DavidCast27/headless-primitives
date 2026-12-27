---
"@headless-primitives/tabs": patch
---

Make the arrow keys, `Home` and `End` skip the tabs that are not visible (`hidden`, `display: none` or `visibility: hidden`), as they skip disabled ones. A hidden tab was selected from the keyboard: `value` changed, `hp-change` was emitted and its panel was shown, while the focus stayed on the previous tab.
