---
"@headless-primitives/toolbar": patch
---

Make `hp-switch`, and any element with `role="switch"`, an item of `hp-toolbar`. Before, the toolbar ignored it: the arrow keys, `Home` and `End` skipped the switch and did nothing while it had focus, and the switch stayed a second tab stop of the toolbar.

- The switch now takes part in the roving tabindex like `hp-checkbox`: it gets `tabindex="-1"` while another item is the tab stop, and `Space` and `Enter` still toggle it.
- A disabled switch is skipped, and a switch that leaves the toolbar gets its tab stop back.

If your CSS or tests relied on the switch keeping `tabindex="0"` inside a toolbar, note that it is now `-1` unless it is the tab stop.
