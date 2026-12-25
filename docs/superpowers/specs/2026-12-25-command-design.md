# Command Design

**Issue:** [#64](https://github.com/DavidCast27/headless-primitives/issues/64)
**Status:** Approved on 2026-12-25

Items marked _(call)_ were chosen by the author of this document, not by the maintainer.

## Intent

Add `@headless-primitives/command`: an unstyled, accessible command palette (Cmd-K) with a search input, filtered and grouped items, and keyboard selection. It runs actions; it does not store a choice.

## Goals

- Eight elements in one package: `hp-command`, `hp-command-input`, `hp-command-list`, `hp-command-group`, `hp-command-item`, `hp-command-separator`, `hp-command-empty`, `hp-command-loading`.
- Focus stays in the input. The active item is exposed with `aria-activedescendant`.
- Items can be added, removed or edited at any time, including async results.
- Works inline and inside `hp-dialog`, without a package dependency on it.

## Non-goals _(call)_

Popup, trigger or global Cmd-K shortcut (the consumer owns them), nested pages, virtualization, match highlighting and a `keywords` attribute. A custom filter receives the item, so consumers can match aliases today.

## Anti-goals

- Moving consumer nodes. Reordering Light DOM can break React and Vue rendering.
- Visual decisions inside the component code.

## Approaches

1. **Root coordinator with a separate pure filter (chosen by the maintainer).** The root owns the query, visible items and active item. Scoring lives in `src/filter.ts` with no DOM dependency. Every change walks all items, which is acceptable without virtualization.
2. **Self-registering items.** Avoids a `MutationObserver`, but registration order is not DOM order, and groups, empty state and active item still need a coordinator.
3. **Shared listbox base in `utils`, migrating `hp-combobox`.** Removes duplication, but mixes a new component with a refactor of a published one. Can follow once both exist.

## Elements

### `hp-command`

- `value` (string): value of the **active** item, not the last executed one (decided by the maintainer). Navigation and pointer movement update it. Setting it activates the matching visible, enabled item. If there is no match yet, the request stays pending until one appears or the user types or navigates, so an initial `value` works before children or async items exist. Meanwhile the default activation applies and the getter returns the item that is really active _(call)_.
- `filter`: `"fuzzy"` (default), `"exact"`, `"none"` or a function. A function can only be set as a property. `"none"` shows every item and is meant for server results.
- `loop` (boolean, default `true`). `loop="false"` turns it off, following the converter in `hp-skeleton` _(call)_.
- `search` (string property) _(call)_: the current query. Set it to `""` to reset the palette, for example when a dialog closes. It is needed because assigning a native input's value fires no event.
- `loading` (boolean) _(call)_: shows `hp-command-loading`, hides `hp-command-empty` and sets `aria-busy` on the list.
- `label` (string) _(call)_: accessible name for the input and list when the consumer provides none.

### `hp-command-input`

Uses the consumer's child `<input>` when present, otherwise creates one.

### `hp-command-list`

The scrollable listbox. `hp-command-empty` and `hp-command-loading` go beside it, not inside, because a listbox may only contain options and groups _(call)_.

### `hp-command-group`

- `label`: creates a heading and names the group.
- Hidden when it has no visible items.

### `hp-command-item`

- `value`: defaults to the trimmed text content when missing _(call)_.
- `disabled`: stays visible when it matches, but cannot be activated or executed.
- `hidden`, on the item or on anything around it inside the palette: the item is skipped and does not count as visible. `data-hidden` is not written on it for this reason, because it belongs to the filter _(call)_.

### `hp-command-separator`

Hidden while the query is not empty, as in cmdk _(call)_.

### `hp-command-empty` and `hp-command-loading`

Empty shows when no item is visible and `loading` is off. The root keeps one visually hidden `role="status"` region and copies the text of the visible message into it, because a live region that appears together with its text is not announced reliably _(call)_.

## Filtering

- Matching uses the item's text content, trimmed, case-insensitive and accent-insensitive _(call)_: `creacion` finds `Creación`.
- `exact` means a contiguous substring, not full equality _(call)_.
- `fuzzy` means all query characters appear in order. Contiguous runs, word starts and earlier matches score higher.
- A custom filter is `(text, query, item) => number | boolean`. `0` and `false` hide the item; higher numbers rank better.
- An empty query shows every item and never calls the filter.
- **Items keep their DOM order.** When the query changes, the best-scoring enabled item becomes active; ties go to the first one. With an empty query or `filter="none"`, the first enabled item becomes active.
- When items change but the query does not, the active item is kept if it is still visible and enabled. Otherwise the same rule applies.

## Interaction

- ArrowDown/ArrowUp move through visible, enabled items and wrap when `loop` is on.
- Home/End go to the first/last item, as the issue specifies. This replaces caret movement in the input. Combinations with modifier keys keep their native behavior _(call)_.
- Enter executes the active item. Enter during IME composition is ignored.
- Click executes an item. Pointer movement activates it, and pressing an item does not take focus from the input _(call)_.
- Escape is not handled, so a surrounding dialog can close.
- The active item is scrolled into view whenever it changes, including while typing, and whenever the visible items before it change (which ones or their order), because they can push it away, so Enter never runs an item the user cannot see. Pointer activation does not scroll. Other changes, such as results added after it or an edited message, do not scroll either, to respect a manual scroll. Changes made by code while the focus is elsewhere wait until the palette is focused, because scrolling an item into view also moves the page. It is skipped when `scrollIntoView` does not exist _(call)_.

## Events

| Event          | When                                                                                     | Detail      |
| -------------- | ---------------------------------------------------------------------------------------- | ----------- |
| `hp-select`    | An item is executed with Enter or click                                                  | `{ value }` |
| `hp-highlight` | The active item changes by navigation, pointer, typing or a change in the items _(call)_ | `{ value }` |

The root emits both. `hp-highlight` matches the name used by `hp-combobox`. A different `value` in the same active element also counts as a change, because frameworks can reuse the node for another item. Initial activation and property assignment never emit. Consumers fetching results listen to the native `input` event, which bubbles in Light DOM. `value` is `""` when nothing is active.

## Accessibility

- Input: `role="combobox"`, `aria-autocomplete="list"`, `aria-controls`, `aria-activedescendant`, and `aria-expanded`, which is `true` while any item is visible.
- List: `role="listbox"`. Group: `role="group"`, named by its label.
- Item: `role="option"`, `aria-selected="true"` only on the active one, `aria-disabled`.
- Separator: hidden from assistive technology, since a listbox cannot contain one.
- Consumer-provided ARIA labels win over `label`.

## Styling contract

- `data-state="active|inactive"` on items.
- Filtered items, groups, separators, empty and loading use `data-hidden` and are hidden by `utils/src/base.css`, never by inline styles _(call)_. That rule and the one for the `hidden` attribute use `!important`, so a `display` set by the consumer does not show them. Items need both states independently, so visibility does not share `data-state`.
- `base.css` holds structure only. `styles/src/command.css` holds the optional theme.

## Lifecycle constraints

- Getter/setter plus `_sync()`, called on connect and again in `requestAnimationFrame` (ADR 0011). No reactive class fields.
- A `MutationObserver` on the root tracks added, removed and edited items, and must not react to the component's own writes. It is disconnected with the element.
- Parts belong to their closest `hp-command`, so a nested palette is ignored by the outer one.

## Deliverables

- Package, Vitest tests, base and optional styles, changesets.
- Premium v2 docs page and playground demo, including a variant inside `hp-dialog` with a Cmd-K shortcut, plus the registrations made for the color picker (#81).
- One pull request to `main`.

Tests cover scoring, each filter mode, navigation, looping, selection, disabled items, groups, empty and loading states, async items, ARIA, properties set from JavaScript and reconnection. The dialog variant is also checked in a real browser because happy-dom has no layout.

## Left to the builder

File split, internal names, exact scoring weights, example layouts and test organization.
