# Part 5 — Navigation

Two classes for every list: `ListNavigation` says which item a key leads to, and `ListFocus` keeps the tab stop or the active descendant.

**Needs:** part 4 (4.1 and the component of each PR), and 0.1, 0.4 and 0.5 for toggle-group, tree and stepper. 5.12 to 5.15 also need part 3. **Decisions of the owner:** D10 (before 5.3) and D9 (before 5.17).
**Closes:** #286 #287 #290.
**Read:** the section "Navigation" of the design, and section 1 of [navigation-position-parts-inventory.md](research/navigation-position-parts-inventory.md). Its second table is what fails today, for each component.

## PRs

```
5.1 rules ──> 5.2 classes ──> 5.3 tabs (pilot) ──> 5.4 to 5.11, at the same time
                                              └──> 5.12 active descendant ──> 5.13 to 5.15 ──> 5.16 ──> 5.17
```

### 5.1 `test: check the keyboard of every list`

Rules K in `tests/browser/navigation.spec.ts`, with `subjects/lists.ts`. Port `matrix.mjs`, `nested.mjs` and `extra.mjs` from the [scripts](research/navigation-position-parts-scripts.md).

| Rule |                                                                                                       |
| ---- | ----------------------------------------------------------------------------------------------------- |
| K1   | A disabled item is skipped, and the ones after it can be reached                                      |
| K2   | The same for an item that is `hidden`, not rendered, `visibility: hidden` or `inert`                  |
| K3   | Right to left: ArrowLeft goes to the next one in a horizontal list                                    |
| K4   | A list with an `orientation` leaves the arrows of the other axis to the page                          |
| K5   | Alt, Ctrl or Meta with an arrow is left to the browser                                                |
| K6   | Home and End go to the first and last item that can be used                                           |
| K7   | The end leads to the start, except in a tree, and in a command with `loop="false"`                    |
| K8   | There is one tab stop while an item can be used, whatever is selected, disabled or removed            |
| K9   | The focused item is removed: the focus goes to its neighbour and not to `<body>`                      |
| K10  | The next one is counted from the focused item, not from the selected one                              |
| K11  | A list ignores the keys of a list, field or control inside its items or panels                        |
| K12  | Typeahead, where the component declares it                                                            |
| K13  | Keys of an input method move nothing                                                                  |
| K14  | `aria-activedescendant` names an item that is there and can be seen, and is gone when the list closes |

K4 is only for lists that have an `orientation` (toolbar, toggle-group) or that are vertical by nature (accordion, menus, listbox). Tabs, stepper, radio-group and tag-group answer the four arrows and their docs say so.

Real differences, for `expects`: a tree does not wrap; every accordion header is a tab stop; a locked accordion trigger (`data-hp-locked`) can be reached although it has `aria-disabled` (PR #237); menu items are never tab stops; a radio group selects as it moves, except in a toolbar.

Not lists, with the reason in the list of packages that do not apply: slider, color-picker, resizable, scroll-area, pin-input, carousel. Arrows change a value there.

### 5.2 `feat(utils): add ListNavigation and ListFocus`

- **Files:** `utils/src/list-navigation.ts`, `utils/src/list-focus.ts`, their tests, and `isRtl()` in `utils/src/keyboard.ts`. `ListFocus` starts with the modes `tab-stop` and `focus-only`: in accordion and navigation-menu every trigger is a tab stop.
- "Can be used" is `canTakeFocus()` of `utils/src/focusable.ts`, from part 2. It has to work without `checkVisibility()`, which happy-dom does not have. `inert` counts only inside the list, because a whole list can be inert behind a modal.
- `next()` tells apart "this key is not for a list" from "there is nowhere to go": the component cancels the key only in the second case.
- Move `Typeahead` out of `menu-controller.ts`.
- The keys of the second axis (calendar, #66) are not built now, but `orientation` leaves room for them.

### 5.3 `refactor(tabs): move with ListNavigation` — pilot

`tabs.ts:240-281` and 173. Closes #286 and #290.

- The four arrows stay, as #286 and the docs say. ARIA asks a horizontal tab list to leave Up and Down to the page, but `hp-tabs` cannot say that it is vertical, so a vertical one would lose its keys.
- With D10: a selected tab that is disabled or missing does not take the tab stop from the others.
- The arrows count from the focused tab (K10), where #290 counts from the selected one. Because of that, Enter and Space have to select the focused tab, which `hp-tab` does not do today (`tabs.ts:310-358`).

### 5.4 to 5.11 The rest of the lists

| PR   | Component                 | Lines today                                                | Besides rules K                                                                                                                                                                  |
| ---- | ------------------------- | ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 5.4  | stepper                   | `stepper.ts:190, 247-305`                                  | Keeps `linear`. Say in `stepper.md:224-225` that Left and Right follow the direction of the text                                                                                 |
| 5.5  | tree                      | `tree-item.ts:98-148, 168-194, 244-266`, `tree.ts:103-113` | Keeps ArrowLeft and ArrowRight, which open, close and go to the parent. They follow the direction of the text                                                                    |
| 5.6  | navigation-menu, triggers | `navigation-menu.ts:374-379, 460-469`                      | Home and End are new                                                                                                                                                             |
| 5.7  | radio-group               | `radio-group.ts:138-205`                                   | Inside `hp-toolbar`, arrows move and do not select; Space selects (ARIA). Today they change the value, and there is no issue for it. Delete the `slotchange` listener of line 87 |
| 5.8  | accordion                 | `accordion.ts:171-199, 486-488`                            | A locked trigger can be reached                                                                                                                                                  |
| 5.9  | toggle-group              | `toggle-group.ts:166-317`                                  | Where `Tab` enters: PR #94. Delete the `slotchange` listener of line 103                                                                                                         |
| 5.10 | tag-group                 | `tag-group.ts:176-311`                                     | It leaves `RovingTabindex`. Its recovery is the model for 5.12. Correct `tag-group.md:244`, which says that the arrows are not reversed                                          |
| 5.11 | menubar, the row          | `menubar.ts:222-346`                                       |                                                                                                                                                                                  |

### 5.12 `feat(utils): follow the active item without moving the focus`

`ListFocus` gets the mode `active-descendant` and the recovery when the current item leaves. The rule that four of the five versions of today share: the same element; if not, the same value in the same place; then the same value; then the start.

### 5.13 to 5.15

| PR   | Component                 | Watch                                                                                                                                                                                                                                                                                                                                                                                                                |
| ---- | ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 5.13 | select                    | `select.ts:255-296, 395-420, 480-529`. The highlight event is sent at most once for each task (PR #177, #195, #213, #243)                                                                                                                                                                                                                                                                                            |
| 5.14 | combobox, command         | `combobox.ts:243-399`, `command.ts:549-584`. The list of `hp-command` is the result of its filter                                                                                                                                                                                                                                                                                                                    |
| 5.15 | `MenuController`, toolbar | `menu-controller.ts:307-369`, `dropdown-menu.ts:406-465`, `context-menu.ts:244-266`, `toolbar.ts:499-529`. Closes #287. **In the toolbar, move only the arrows and replace `isUsable()` (`toolbar.ts:68-69`) with `canTakeFocus()`**, which is what #287 needs. The 400 lines that share the tab stop with the components inside it took three rounds (PR #86, #180, #250): leave the rest. Two PRs if it is too big |

### 5.16 `refactor(utils): deprecate RovingTabindex`

It is exported, so it is marked `@deprecated` and goes in the next major version. Correct the Tier 0 of `docs/ROADMAP.md`, which asked for this helper, and the utilities named in `CLAUDE.md`.

### 5.17 `feat(select, tree): find an item by typing`

Only with D9. ARIA recommends it for every listbox and tree.

## Done when

No line of rules K is in `known-failures.ts`, the three issues are closed, and no list has its own `case "ArrowDown"`, apart from the arrows of the tree and of the submenus.
