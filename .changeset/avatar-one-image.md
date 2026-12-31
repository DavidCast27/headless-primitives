---
"@headless-primitives/avatar": patch
---

A copy of `hp-avatar` made with `cloneNode(true)` or `innerHTML` has one image. Before, it had two. It starts in the state of its own image: `loading` until the image is ready, or `loaded` if the browser already has it. The image that `hp-avatar-image` creates now has a `data-hp-avatar-img` attribute, which tells it from an `<img>` of yours.

After `hp-avatar` is moved, or removed and added again, it still follows its image: a new `src`, or an image that was loading, changes `data-state`. Before, it stayed as it was. An avatar whose image has loaded also keeps its fallback hidden when it is moved.

The fallback is now visible whenever the image fails: `--hp-avatar-fallback-opacity` is `1`. Before, it stayed at `0` if the image failed before `delay` ended, or if another image had loaded first.
