# Closing behaviour of the 12 layers: what fails today

Chromium 149.0.7827.55 (headless shell, macOS), the packages built from `581bd5ba`, `base.css`, real mouse and keyboard through Playwright. IME keys through the DevTools protocol. The scripts are in [closing-matrix-scripts.md](closing-matrix-scripts.md); the raw output (`matrix.tsv`, `raw/`, `hand*.mjs`) was not kept.

## Totals

|                                               | Cells judged | PASS    | FAIL   | OPINION | SKIP                |
| --------------------------------------------- | ------------ | ------- | ------ | ------- | ------------------- |
| Single component, S1-S12                      | 132          | 109     | 19     | 4       | 12                  |
| Nested pairs, N1-N6 (78 pairs)                | 442          | 400     | 38     | 4       | 26 cells + 66 pairs |
| Variant: dialog and drawer without a backdrop | 6            | 0       | 2      | 4       | 0                   |
| **Total**                                     | **580**      | **509** | **59** | **12**  |                     |

A second run of 30 pairs (all pairs with navigation-menu, popover or context-menu outside, and 3 with alert-dialog) gave the same result in every cell. Every kind of failure was also reproduced in separate scripts (`hand2.mjs` to `hand5.mjs`) with other markup and default sizes.

14 of the skipped cells are hidden failures and not passes: N2 and N6 of 7 pairs cannot be reached, because in N1 the outer layer is already closed.

## Failures per rule

| Rule                            | FAIL           | Where                                                                                     |
| ------------------------------- | -------------- | ----------------------------------------------------------------------------------------- |
| S1 Escape                       | 1 (+2 variant) | menubar opened from code; dialog and drawer without a backdrop, after a press on the page |
| S2 IME                          | 5              | dialog, drawer, popover, combobox, navigation-menu                                        |
| S4 press on a control           | 1              | select                                                                                    |
| S6 Tab out                      | 2              | combobox, navigation-menu                                                                 |
| S9 moved while open             | 2              | popover, tooltip                                                                          |
| S10 disabled while open         | 4              | select, combobox, dropdown-menu, context-menu                                             |
| S11 opened by an outside button | 4              | popover, select, combobox, navigation-menu                                                |
| N1 one Escape, one layer        | 10             | navigation-menu outside (7), navigation-menu inside dialog, drawer, popover (3)           |
| N4 press outside both           | 5              | popover > dialog, alert-dialog, drawer; alert-dialog > dialog, drawer                     |
| N5 outer closed from code       | 23             | navigation-menu 9, popover 6, hover-card 6, context-menu 2                                |
| S3, S5, S7, S8, S12, N2, N3, N6 | 0              | N2 and N6: see the 14 cells above                                                         |

## Failures per component

| Component       | Single         | As the outer one | As the inner one |
| --------------- | -------------- | ---------------- | ---------------- |
| navigation-menu | 3              | 16               | 4                |
| popover         | 3              | 10               | 4                |
| hover-card      | 0              | 6                | 0                |
| combobox        | 4              | -                | 4                |
| select          | 3              | -                | 4                |
| dialog          | 1 (+1 variant) | 1                | 6                |
| drawer          | 1 (+1 variant) | 1                | 6                |
| alert-dialog    | 0              | 2                | 5                |
| context-menu    | 1              | 2                | 2                |
| dropdown-menu   | 1              | 0                | 2                |
| menubar         | 1              | 0                | 1                |
| tooltip         | 1              | -                | 0                |

A nested failure is counted once as outer and once as inner. The cause is nearly always in the outer one.

## Groups by likely cause

"None" means that no open issue found by title and search describes it. The causes come from reading the source, except where a test is named.

| #   | Group                                                                                                                                                                                                                     | Cells              | Open issue                                                                                                                                                                                                       |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A   | **The outer one closes and leaves the inner one open.** popover, navigation-menu, hover-card and context-menu do not call `closeOverlaysIn()`. The three modals do, and all 36 of their N5 cells pass.                    | 23 (N5)            | #278 reproduces 4 (popover and navigation-menu with select and combobox). Its first criterion ("closes the panels open inside") would reach the 15 cells of those two. hover-card (6) and context-menu (2): none |
| B   | **Escape in navigation-menu.** Its listener is on `document`. As the outer one it ignores `defaultPrevented`; as the inner one it runs after the container already closed (it passes only with the focus on its trigger). | 10 (N1)            | #300 covers 2 (select, combobox inside it). The other 8: none                                                                                                                                                    |
| C   | **Keys of an input method.** No check of `isComposing`.                                                                                                                                                                   | 5 (S2)             | #272, all 5                                                                                                                                                                                                      |
| D   | **The click that opens also closes.** The `click` listener is added to `document` during that click.                                                                                                                      | 4 (S11)            | #279 covers select and combobox. popover and navigation-menu: none                                                                                                                                               |
| E   | **`disabled` does not close an open layer**, and its items still act.                                                                                                                                                     | 4 (S10)            | #276 covers select and combobox. dropdown-menu and context-menu: none                                                                                                                                            |
| F   | **A press on the page closes a popover that has an open modal inside.** The modal stays open and hidden.                                                                                                                  | 3 (N4)             | None                                                                                                                                                                                                             |
| G   | **alert-dialog outside, dialog or drawer inside:** the press lands on the outer backdrop, which has no listener, so nothing closes.                                                                                       | 2 (N4)             | None open. A row of the closed #175 describes it                                                                                                                                                                 |
| H   | **The focus leaves and the layer stays open.**                                                                                                                                                                            | 2 (S6)             | #275 covers combobox. navigation-menu: none                                                                                                                                                                      |
| I   | **State after a move in the DOM.**                                                                                                                                                                                        | 2 (S9)             | #283, both                                                                                                                                                                                                       |
| J   | **The layer hears Escape only inside itself.**                                                                                                                                                                            | 1 (S1) + 2 variant | #274 covers dialog and drawer without a backdrop. menubar opened with `value` from an outside button: none                                                                                                       |
| K   | **select takes the focus back.**                                                                                                                                                                                          | 1 (S4)             | #263                                                                                                                                                                                                             |

Covered by the steps of an open issue: 21 of 59. Not covered: 38, or 27 if #278 is done as its first criterion says.

## The worst ones

After these, the page cannot scroll, nothing is visible, and the modal is still open:

- popover > dialog, alert-dialog or drawer: **one press on the page**. Tab and Escape did nothing after it (checked with dialog).
- navigation-menu > alert-dialog: **one Escape**.
- popover, navigation-menu or hover-card with any of the three modals inside, closed from code (9 cells of group A).

Group F has a second cause, in the CSS and tested: `hp-overlay-in` runs with `fill: both`, which leaves a `transform` on the popover content. The backdrop of the modal inside is then as big as the popover (96x131 px) and not as the window, so the page can be pressed. With `animation: none` or `prefers-reduced-motion` the backdrop covers the window and the rule passes. A shared closing class alone does not repair that backdrop.

## Decisions (OPINION)

| Cell                                       | What happens                                                                                                          | Native, same Chromium                                  |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| S6 popover                                 | Tab leaves it open. **By the wording of S6 this is a FAIL.** It is OPINION here because `popover.md:241` documents it | `popover=auto` also stays open                         |
| N4 dialog or drawer > dialog or drawer (4) | One press closes only the inner one                                                                                   | `<dialog closedby=any>` twice: also only the inner one |
| S1 alert-dialog                            | Escape never closes it (documented)                                                                                   | -                                                      |
| S5 tooltip                                 | A press on its text hides it; so does moving the pointer onto the text, which WCAG 1.4.13 does not allow              | -                                                      |
| S10 menubar                                | Stays open and its items act. The docs say only that `disabled` stops menus from opening                              | -                                                      |
| Variant, S3 and S4 (4)                     | A press outside a dialog or drawer with no backdrop does not close it                                                 | `showModal()` also stays open                          |

For the other pairs, one press outside closes both layers (PASS). Native does the same for `popover > popover` and `dialog[closedby=any] > popover`. In N5 native is not a model: a `<dialog>` or popover that closes leaves an inner `<dialog>` with `open` set.

## Seen on the way, not judged

- **The keyboard cannot enter the panel of navigation-menu.** Tab on the trigger closes it (documented) and ArrowDown does nothing. No issue found.
- A mouse that rests on the trigger of navigation-menu for more than 50 ms opens it, and the click then closes it.
- With navigation-menu opened by hover and the focus in a field elsewhere, Escape moves the focus from the field to the trigger.
- After Tab leaves an open combobox, popover or navigation-menu, one Escape closes it and the layer around it, in dialog, drawer, popover and navigation-menu (12 of 18 pairs, `raw/notes.tsv`). It is a result of the S6 behaviour.
- combobox removed while open: no listener left, but its `requestAnimationFrame` loops go on (#277).

## Pairs not run (66)

- select or combobox outside (24): the content is a listbox of options.
- tooltip outside (12): the content is a description.
- dropdown-menu, context-menu or menubar outside (30): a menu holds menu items. Run: a tooltip on an item in the three, dropdown-menu in dropdown-menu, and dropdown-menu or context-menu in context-menu. Not run: the modals, popover, navigation-menu, hover-card, select, combobox, menubar, context-menu in dropdown-menu, and the others in menubar, which has `hp-menubar-sub`.

Checked once by hand outside the matrix: select and combobox inside context-menu close together with it on one Escape (#300), and **also inside dropdown-menu, which #300 does not name**. `hp-menubar-sub` closes one level per Escape and leaves nothing open.

## How to read some cells

- An inner alert-dialog never closes with Escape or a press outside. N1, N3 and N4 pass when both layers stay open.
- S4 is skipped for the modals: the backdrop covers the control. S10 is skipped where only the trigger has `disabled`.
- hover-card and tooltip were opened by hover and by keyboard; popover, menubar and navigation-menu also with the focus inside them. One bad way makes the cell FAIL, and the observation lists each way.
- N5 waits 1.2 s before it judges. The select, combobox, popover, dropdown-menu and context-menu left open there close at the next scroll of the page, and the menubar when the outer layer opens again. The modals stay open.

## Not checked

Firefox, Safari, touch, screen readers, a real input method, `@headless-primitives/styles`, shadow roots, three levels of nesting, two layers side by side, a press that starts inside and ends outside, closing by scroll or resize, IME keys with nested layers, `disabled` on a trigger while open. N5 was closed only from code, not with the trigger or a close button.
