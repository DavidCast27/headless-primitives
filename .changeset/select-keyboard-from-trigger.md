---
"@headless-primitives/select": patch
---

Make the keyboard work in `hp-select` while focus is on the trigger, which is where it stays when the list opens. With the list open, `ArrowDown` and `ArrowUp` now move the highlight one option at a time, `Home` and `End` go to the first and the last option, and `Enter` or `Space` select the highlighted option, close the list and emit `hp-change`. Before, the arrows only reached the first or the last option, `Enter` put the highlight back on the first one, and nothing could be selected without pressing `Tab` first. `aria-activedescendant` on the trigger follows the highlight, and disabled options are skipped. `Enter` or `Space` held down on the trigger acts once: it does not select after it opened the list, and does not open the list again after it selected.
