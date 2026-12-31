# Part 3 — Position

One class, `Positioner`, places every floating panel so that it can be seen: it flips, it fits in the window and in the scroll boxes around it, and it follows the direction of the text.

**Needs:** 2.4, 2.5, 2.7 and 2.9, which change the same files. 3.8 needs all of part 2. **Decisions of the owner:** D3 (before 3.4).
**Closes:** #267 #269 #277 #294.
**Read:** the section "Position" of the design, and section 2 of [navigation-position-parts-inventory.md](research/navigation-position-parts-inventory.md).

## PRs

```
3.1 rules ──┬──> 3.2 select ─────┐
            ├──> 3.3 combobox ───┤
            └──> 3.4 class ──> 3.5 menus (pilot) ──┬──> 3.6 popover, hover-card ──┬──> 3.8 clean up
                                                   └──> 3.7 select, combobox ─────┘
```

3.7 also needs 3.2 and 3.3.

### 3.1 `test: check where panels are placed`

Rules P in `tests/browser/placement.spec.ts`, with `subjects/panels.ts`. Port `pos.mjs` from the [scripts](research/navigation-position-parts-scripts.md), but check what can be seen with `elementFromPoint()`: the script asks if the panel is inside the box, and a `position: fixed` panel is seen outside it. What fails goes to `known-failures.ts`.

| Rule |                                                                                                                                                                |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P1   | No room below: it opens above                                                                                                                                  |
| P2   | No room on either side: it stays in the window. A panel that can scroll gets a `max-height`; `expects` says which ones do (not menubar, hover-card or popover) |
| P3   | In a scroll box: every item can be seen, or reached by scrolling the panel and not the page                                                                    |
| P4   | Right to left: `start` is the right edge                                                                                                                       |
| P5   | No room at the side: it moves or changes edge, and stays in the window                                                                                         |
| P6   | The page scrolls or changes size: a panel that stays open follows its anchor                                                                                   |
| P7   | Moving through the items keeps the highlighted one in view and scrolls only the panel, also with `scroll-behavior: smooth`                                     |
| P8   | Inside a scaled or transformed ancestor it is next to its anchor                                                                                               |
| P9   | After it closes, or is removed while open, no `requestAnimationFrame` loop goes on                                                                             |
| P10  | It writes `data-side` and `data-align`                                                                                                                         |
| P11  | After it closes, the inline styles of the page are back                                                                                                        |

Tooltip and navigation-menu are placed with CSS only. They are in the list of packages that do not apply. Giving them this class would be a feature, and is not in this plan.

### 3.2 `fix(select): flip the list when it does not fit` and 3.3 `fix(combobox): place the list with the shared code`

Small, with `positionOverlay` and `startPositionLoop` as they are today, so that #269 does not wait for the new class.

- **Files:** `select.ts:206-216`; `combobox.ts:199-224` and `487-497` (its own maths, its own loop and its copy of `getScrollParents`).
- 3.3 closes #277 and #294: the list has the width and the edge of the field, and `min-width` is not written inline (`AGENTS.md`, rule of inline styles). Both say `Refs #269`: what happens when the list fits on neither side comes in 3.7. Cover also a combobox that has only an `<input>`, and the `right: 0` and the margin of the demos, which #294 names. `min-width: 100%` goes in `base.css`.
- The gap stays at 6 px.

### 3.4 `feat(utils): add Positioner`

- **Files:** `utils/src/positioner.ts` and its test. It replaces `overlay-position.ts` and the lines 546-649 and 684-748 of `menu-controller.ts`.
- **Do:** move the code of `keepVisible` **as it is**. It took three review rounds and 330 browser cases (PR #261). Take from `positionOverlay` the correction by measured error, which works inside scaled ancestors.
- **What changes:** when the panel fits on neither side, the height is limited to the side with more room (D3). Today it covers the anchor. A panel at the pointer has no side, so context-menu does not change.
- **Only a panel that can scroll gets a `max-height`**: write it only if the computed `overflow-y` of the panel is not `visible`. Menubar has no `overflow` on purpose, because it would clip its submenus (`base.css:1677`, `docs/components/menubar.md`), hover-card would lose the bridge for the pointer (`base.css:854`), and popover would clip a select inside it. Those three flip and move, and nothing else. Measured in Chromium with 12 items in a window of 260 px: with `max-height` the last item stays out of reach, and with `overflow: auto` the submenu does.
- `align` and `side` can change while it is open: read them on each use. When `inline-end` flips, `data-side` is `inline-start`.
- happy-dom has no layout: the unit tests cover the maths, and rules P cover the rest.

### 3.5 `refactor(menus): place the panels with Positioner` — pilot

- **Files:** `menu-controller.ts`, `dropdown-menu.ts`, `context-menu.ts`, `menubar-menu.ts`, `menubar-sub.ts`.
- **Do:** delete the option `keepVisible`: it is how every panel works. It is public in the types of `utils`, so leave it in the interface, marked `@deprecated` and with no effect.
- **Closes** #267, and gives the same to menubar, which the issue lists as not checked.
- Correct `AGENTS.md:112`, which names `keepVisible`, and the limit about scrolling in `dropdown-menu.md`. The changeset of `utils` tells users of `MenuController` that the panel gets new inline styles.
- Run the browser cases of PR #261 again.

### 3.6 `refactor(popover, hover-card): place the panel with Positioner`

- Right to left is new for both. They are `position: fixed`, so a scroll box does not clip them today: P3 already passes. The gap stays at 8 px. hover-card keeps its anchor to one line of a link that wraps (PR #116).
- `align` is public and does not change its meaning in left to right.

### 3.7 `refactor(select, combobox): place the list with Positioner`

Clipping, right to left and `max-height`. While the user types in a combobox, the list keeps its side unless it stops fitting: `positionOverlay` chooses again on every call. Closes #269. Two PRs if they are easier to review.

### 3.8 `refactor(utils): remove the old placement`

- `positionOverlay`, `startPositionLoop` and `getScrollParents` are exported. Mark them `@deprecated`, and write in the changeset that they go in the next major version.
- The guards that ignore the scroll caused by highlighting an item (`ignoreScroll` in `Layer`): with rule P7 only the panel scrolls, so they may not be needed. Try to remove them. If a rule fails, leave them and write why.

## Done when

No line of rules P is in `known-failures.ts`, and the four issues are closed.
