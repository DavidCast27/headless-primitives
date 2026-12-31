# Part 4 — Parts

A component works whenever its parts arrive, and after it is moved, cloned or nested in another of its kind.

**Needs:** part 2, because both change the connection of the overlays. 4.3 needs nothing. **Decisions of the owner:** D10 (before 4.8).
**Closes:** #266.
**Read:** the section "Parts" of the design, and section 3.1 of [navigation-position-parts-inventory.md](research/navigation-position-parts-inventory.md).

## PRs

```
4.3 ───────────────────────── any time
4.1 class ──> 4.2 rules ──┬──> 4.4 tooltip, combobox
                          ├──> 4.5 popover, select
                          ├──> 4.6 stepper, tree
                          ├──> 4.7 menus, navigation-menu
                          ├──> 4.8 collapsible, accordion, tabs, field
                          └──> 4.9 the three modals
```

### 4.1 `feat(utils): add Parts`

- **Files:** `utils/src/parts.ts` with `ownParts`, `ensureId` and `Parts`, and its test. `ownPart` moves here from `nested-overlays.ts` and is `ownParts(...)[0]`.
- Start from what works today: `ensureId` and `setReference` of `tabs.ts`, and `syncId` of the dialogs.
- A part that is one of our elements reports to its root when it connects, at once (PR #187 chose this). Only for plain elements, such as a `<button>` in a toolbar, does it need a `MutationObserver`. So there is also `reportPart(part)`, which our own parts call when they connect and disconnect.
- `closeOverlaysIn`, `dismissOverlayOnTopIn` and `ownPart` are in the published types, although they are marked `@internal`. Name what is removed or moved in the changeset.
- `slotchange` never fires in Light DOM. 4.8 deletes the listeners in `collapsible.ts:57`, `accordion.ts:134, 262`, `tabs.ts:119` and `field.ts:13, 62`. The ones in `radio-group.ts:87` and `toggle-group.ts:103` go in 5.7 and 5.9.

### 4.2 `test: check late, moved and cloned parts`

Rules M in `tests/browser/parts.spec.ts`, for every component that has parts. Port `life.mjs` from the [scripts](research/navigation-position-parts-scripts.md).

| Rule |                                                                                                                               |
| ---- | ----------------------------------------------------------------------------------------------------------------------------- |
| M1   | The root connects empty and gets its parts later: it works                                                                    |
| M2   | A trigger that replaces another works                                                                                         |
| M3   | Moved while closed and while open: it keeps its state and answers                                                             |
| M4   | A clone works, with its own ids. The id of the author is kept                                                                 |
| M5   | Moving or cloning does not duplicate generated nodes. Moving keeps the value. A clone has the value that its attributes carry |
| M6   | One of the same kind inside: the outer one takes no part of the inner one, also when the content comes before the trigger     |
| M7   | Removed and added again: each action has one effect                                                                           |

### 4.3 `fix: keep one set of generated parts` (#266)

`hp-slider`, `hp-pin-input` and `hp-avatar`: before creating their nodes, they look for the ones that they already have. **It does not need 4.1 and can start any day**: it is one of the serious faults, because a moved pin input loses its value.

- **Files:** `slider.ts:195, 240`, `pin-input.ts:97, 128`, `avatar.ts:77-88`.
- In `hp-avatar`, a new `src` after a move also has to change its state: its listeners were on the old signal.
- One PR, or one for each component. The last one closes the issue.

### 4.4 to 4.8 Components, two or three in each PR

| PR  | Components                                            | What fails today                                                                      |
| --- | ----------------------------------------------------- | ------------------------------------------------------------------------------------- |
| 4.4 | tooltip, combobox                                     | They ignore parts that arrive late or are replaced. Clones repeat ids                 |
| 4.5 | popover, select                                       | They take the trigger or the content of a nested one. Clones repeat ids               |
| 4.6 | stepper, tree                                         | No tab stop when the items arrive late. A stepper inside a panel breaks the outer one |
| 4.7 | dropdown-menu, context-menu, menubar, navigation-menu | Clones repeat ids. Menubar uses a plain lookup                                        |
| 4.8 | collapsible, accordion, tabs, field                   | Clones repeat ids. Late tabs with no `value`: none is selected                        |

Each one removes its own version: see the table "Replaceable lines" of the inventory.

### 4.9 `refactor(modals): share how they open and bind their parts`

The three modals repeat 299 lines that open them, bind their parts and write their ids. Move them to one internal class in `utils`. No change in behaviour. The tests of the three are strict about what a copy of an open dialog does (PR #212): they stay as they are.

## Done when

No line of rules M is in `known-failures.ts`, except the ones that name a PR of another part (nested scroll areas: 7.5), #266 is closed, and no component of the part has its own `closest(...) === this` filter.

4.2 runs the rules on every component with parts, also on the ones with no PR here (hover-card, command, carousel, toolbar, tag-group, resizable, callout). If one of them fails, 4.2 adds it to the nearest PR of 4.4 to 4.8, in this file.
