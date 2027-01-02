---
"@headless-primitives/scroll-area": patch
---

The horizontal scrollbar works from right to left, as with `dir="rtl"`. There, `scrollLeft` goes from 0 at the right to a negative number.

- Pressing the track, `End`, `PageDown` and `PageUp` go to the right place. Before, the track did nothing and the keys went to the other end.
- `aria-valuenow` counts from the start of the text, so it stays between `aria-valuemin` and `aria-valuemax`. Before, it was negative.
- `data-overflow-x-start`, `data-overflow-x-end`, `--scroll-area-overflow-x-start` and `--scroll-area-overflow-x-end` are the start and the end of the text: from right to left, the start is the right side. Before, they had negative sizes and the wrong attributes.
- The thumb is in its place when the viewport has another direction than the page, as with a block of code in an Arabic page.

- Vertical text that starts at the right, as with `writing-mode: vertical-rl`, gets the same.

`aria-valuenow`, the `x` properties and the thumb no longer go out of their range, as they did by up to 1px with fractional sizes, in any direction. Nothing else changes from left to right.

If you change the direction of the page or of a mounted area, call `syncScrollbars()` of its viewport afterwards: the component does not watch the direction.
