---
"@headless-primitives/utils": minor
---

`Parts` tells a component when its parts arrive, leave or are replaced, also after the component connects. It is for a component of your own that is made of several elements, and no component of the library uses it yet.

- `new Parts({ root, names, observed, onChange })`, with `connect()` and `disconnect()`. The parts in `names` call `reportPart(this)` when they connect and when they leave, and `onChange` runs at once. The ones in `observed` are plain elements, such as a `<button>`, or the items of a long list: a `MutationObserver` finds them, and `onChange` runs in a microtask, once for all that changed, also if they report.
- `ownParts(root, name)`: the parts of a component, without the ones of another of the same kind inside it.
- `ensureId(element)`: gives an element an id of its own. It keeps the id that you wrote, and replaces a generated one that came with a copy of another element.
- `setReference(element, attribute, target)`: points an attribute such as `aria-controls` at the target, and corrects or removes the one that came with a copy.

Call `ensureId()` and `setReference()` only for the elements of your own component: they also replace a generated id that another component wrote, or that you made with `uid()`. And `setReference()` without a target does not bring back a reference of the author that a target replaced.

All of them work when a page has two versions of this package.

`ownPart()` is now in the same module as `ownParts()`. It is imported from `@headless-primitives/utils` as before, and gives the same result.
