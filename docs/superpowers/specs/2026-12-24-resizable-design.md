# Resizable Design

**Issue:** [#65](https://github.com/DavidCast27/headless-primitives/issues/65)
**Status:** Approved (2026-12-24)

Items marked _(call)_ were chosen by the author of this document, not by the maintainer.

## Intent

Add `@headless-primitives/resizable`: an unstyled, accessible group of panels whose shared space the user redistributes by dragging a handle or with the keyboard, as in a code editor layout.

## Goals

- Three elements in one package: `hp-resizable`, `hp-resizable-panel`, `hp-resizable-handle`.
- Horizontal and vertical groups, any number of panels, and nested groups.
- Limits per panel and collapsible panels.
- Full mouse, touch, keyboard and screen reader operation.

## Non-goals

- Persistence. The consumer owns it (maintainer decision); the component never touches `localStorage`.
- Pixel limits, animated resizing, `collapse()` / `expand()` methods, dedicated collapse events, and moving panels beyond the two next to the handle _(call)_. All can be added later without breaking the API.

## Anti-goals

- An outer group reacting to the panels, handles or events of a group nested inside it.
- Sizes that stop adding up to 100.
- Invisible content of a panel at size 0 staying in the tab order.
- Visual decisions inside the component code.

## Approaches

1. **Flexbox with one variable per panel (chosen by the maintainer).** The root writes `--hp-resizable-size` on each panel, which uses it as its flex-grow factor. Handles keep their own size and the panels share the rest. Trade-off: padding or borders set directly on a panel skew its proportion, so the docs recommend an inner element.
2. **CSS Grid template on the root.** One place holds every size and padding does not skew it, but the template depends on the exact order and number of children and breaks until JavaScript recalculates it.
3. **Percentage widths.** Rejected: the percentages add up to 100 without counting the handles, so content overflows.

`hp-slider` and `hp-separator` are not dependencies. The slider's property and sync patterns are followed.

## Structure

- The root owns all sizes and all resize logic. Panels hold configuration; handles report input to the root directly, not through bubbling internal events.
- Panels and handles must be direct children of the root _(call)_. This is what isolates nested groups: a nested `hp-resizable` goes inside a panel.
- A handle resizes the closest panel before it and the closest panel after it. Without a panel on both sides it behaves as disabled.
- Moving a handle changes only those two panels; their combined size stays constant.

## Elements

### `hp-resizable`

- `orientation`: `horizontal` (default) or `vertical`. Any other value means `horizontal`.
- `sizes`: property only, `number[]`, one percentage per panel in DOM order. Reading returns a copy.
- Writing `sizes` fits the values to the limits and emits nothing. Writing the current rounded values is a no-op, so controlled usage does not lose precision. Arrays with negative or non-finite values are ignored.
- If the array length does not match the panels yet, it is kept and applied when it matches. A user resize or a newer assignment discards it. This lets a consumer restore sizes before the panels render _(call)_.
- Sizes written while the group is not connected are kept until it connects and applied then with the final configuration. Template engines set the parent's properties before the children's, so the order of `sizes` and the limits must not matter. Reading `sizes` before that returns them fitted to the configuration at the time of the write.

### `hp-resizable-panel`

- `default-size`, `min-size` (default 0), `max-size` (default 100), `collapsible`, `collapsed-size` (default 0). Sizes are percentages from 0 to 100.
- `default-size` is used by the initial layout, when a panel is added, and as a fallback when restoring a collapsed panel (see Size rules and Keyboard). In the initial phase, a change to any of these attributes recomputes the initial layout. After it, changes to the limits refit the group and a new `default-size` moves nothing.
- `data-state="collapsed|expanded"`. Collapsed is remembered state, not derived from the size. `collapsible` has no effect unless `collapsed-size` is below `min-size`.
- Gets a generated `id` when it has none, also if the consumer removes it later. `aria-controls` follows any change of the `id`.

### `hp-resizable-handle`

- `disabled`: no drag, no keyboard, not focusable. Assigning `sizes` still works.
- `role="separator"`, `tabindex="0"`, and `aria-controls` with the ids of both panels.
- `aria-orientation` describes the bar, not the group: a horizontal group has `vertical` handles.
- `aria-valuenow` is the size of the panel before the handle. `aria-valuemin` and `aria-valuemax` are the sizes that panel can really reach given both panels' limits, including `collapsed-size` when it applies. All three are rounded to integers.
- `aria-label` falls back to `Resize` only when the consumer provides neither `aria-label` nor `aria-labelledby`, also if they are removed later. A name the consumer wrote is never replaced _(call)_. Docs ask for a descriptive label.

## Size rules

- Sizes are stored unrounded and always add up to 100. Events and `sizes` round to 4 decimals.
- Initial layout: panels without `default-size` share what the others leave. If the total is not 100, all sizes are scaled proportionally.
- The initial phase lasts until the first user resize or applied `sizes` write. During it, the initial layout is recomputed from the defaults whenever the panels or any of their attributes change. Panels that render one at a time therefore end up as if they had arrived together, and a changed limit or `default-size` can move, collapse or expand panels _(call)_.
- When none of the current panels was in the group before, as when all are replaced, the group returns to the initial phase _(call)_.
- Fitting keeps expanded panels within their limits and collapsed panels at `collapsed-size`, and gives the difference to expanded panels that still have room.
- After the initial phase, refitting because of a limit change, an addition or a removal never collapses or expands a panel. There are two exceptions: a collapsed panel that can no longer collapse expands, and if every remaining panel is collapsed, the last one expands to fill the space _(call)_.
- A requested size, from `sizes` or `default-size`, collapses a collapsible panel when it is below the midpoint between `collapsed-size` and `min-size`. Otherwise it is raised to `min-size`. This is the same rule as dragging _(call)_.
- A panel does not collapse if the panel on the other side of the handle cannot take the space within its `max-size`.
- When limits cannot be satisfied together, adding up to 100 wins over the limits _(call)_.
- After the initial phase, when a panel is added it takes `default-size`, or an equal share, and the others shrink proportionally. When one is removed the others grow proportionally. Neither emits events.
- Reordering panels keeps each panel's size.
- A panel with the `hidden` attribute still counts and keeps its entry in `sizes`; only its rendering changes. Docs recommend collapsing or removing the panel instead _(call)_.

## Interaction

### Pointer

- Only the primary button starts a drag. It focuses the handle without showing the focus ring.
- The drag ends when the primary button is up, even if another button is still held.
- Movement is measured from the start of the drag against the space the rendered panels take, excluding handles. That space stands for the sum of their sizes, which is below 100 while a panel is not rendered, so the bar always follows the pointer.
- Uses pointer capture so a drag continues over an `iframe` inside a panel. This differs from `hp-slider`, which listens on `document`.
- Dragging a collapsible panel below the midpoint between `collapsed-size` and `min-size` collapses it. Dragging back past the midpoint restores it to `min-size`.
- `pointercancel`, disabling the handle or removing it ends the drag and keeps the last size. Each still emits `hp-resize-end` if the size changed, so consumers do not miss a layout to save. Disconnecting the root ends the drag silently.
- If `sizes`, limits or panels change during a drag, the drag continues, measured from the new sizes and the current pointer position. It ends if either of its two panels is removed _(call)_.

### Keyboard

| Key                                             | Action                                                                              |
| ----------------------------------------------- | ----------------------------------------------------------------------------------- |
| Left / Right (horizontal), Up / Down (vertical) | Move the bar 1%. Shift moves it 10%                                                 |
| Home / End                                      | Smallest / largest size of the previous panel without collapsing either panel       |
| Enter                                           | Collapse or restore the previous panel if it is collapsible, otherwise the next one |

- Arrow keys stop at `min-size` and never collapse a panel. An arrow key that grows a collapsed panel takes it to `min-size` _(call)_.
- Holding Enter toggles once; held arrow keys repeat.
- A key that triggers an action shows the focus ring if a pointer had focused the handle without it. The browser does not do this by itself, so the handle is blurred and focused again after the action. Consumers see one extra `blur` and `focus`, only in that case.
- Restoring returns to the last expanded size, fitted to the current limits. If there is none, to `default-size`, then `min-size`.
- Home, End and Enter follow the WAI-ARIA Window Splitter pattern. This replaces the issue's collapse on Home/End.

In right-to-left horizontal groups, pointer and arrow keys follow the visual direction, because flexbox mirrors the panels.

## Events

| Event           | When                                                                              |
| --------------- | --------------------------------------------------------------------------------- |
| `hp-resize`     | Every user-driven size change, including each drag move                           |
| `hp-resize-end` | A user change is complete: key press, pointer release, or any other end of a drag |

- Detail: `{ sizes: number[] }`. Both are emitted by the root.
- Programmatic changes and initial layout never emit.
- A key press or drag that changes nothing emits nothing. A drag that ends where it started emits no `hp-resize-end`.
- Events bubble, as every event in the library does. Groups ignore events from nested groups, and the docs show the `event.target === event.currentTarget` check for consumers who nest them.

## Consumer responsibilities

- A single-pointer alternative to dragging, required by WCAG 2.2 SC 2.5.7 (Dragging Movements, AA). The keyboard does not count as one. The component renders no extra controls, so the consumer provides them, for example buttons that assign `sizes`. The docs include a recipe.
- A descriptive name for each handle, a height for vertical groups, and persistence.

## Styling contract

- `--hp-resizable-size` on each panel. Consumers can also set it inline in server-rendered HTML to avoid a layout shift before upgrade.
- State hooks: `data-orientation` on all three elements (the group's orientation), `data-state` on panels, `data-disabled` and `data-dragging` on handles, `data-dragging` on the root.
- `utils/src/base.css`: flex layout, `min-width` / `min-height: 0`, `overflow: hidden` on panels, `touch-action: none`, resize cursors, and no text selection while dragging. The `hidden` attribute must keep working.
- Any panel at size 0, collapsed or not, gets `data-empty`, and `base.css` applies `visibility: hidden` so its content leaves the tab order. A panel collapsed to a visible size stays interactive.
- `styles/resizable.css`: handle thickness, hit area, hover, focus ring and forced-colors support.
- A vertical group needs a height from the consumer. The docs say so.

## Lifecycle constraints

- The root must work whether it upgrades before or after its children, and when children are parsed or rendered later.
- Direct children are observed for additions, removals and reordering.
- Follow ADR 0011: getter/setter plus `_sync()`, called on connect and again in `requestAnimationFrame`.
- Listeners and observers are released on disconnect. Reconnecting keeps the sizes.

## Deliverables

- Package, Vitest tests, base and optional styles, changesets.
- Premium v2 docs page with a persistence recipe (`sizes` plus `hp-resize-end`), a recipe for resizing without dragging, a nested example and a vertical example.
- Playground demo, and the registrations made in the skeleton PR (#77).
- One pull request to `main`.

Tests cover initial sizes, fitting, conflicting limits, keyboard, drag with a mocked `getBoundingClientRect`, collapse and restore, right-to-left, nested groups, panels rendered one at a time, later additions and removals, early `sizes` assignment, changes during a drag, abnormal drag ends, single emission and reconnection. The playground demo is also checked in a real browser because happy-dom has no layout.

## Left to the builder

File split, internal names, the exact fitting algorithm within the rules above, example layouts and test organization.
