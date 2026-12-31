# Part 2 — Layers

One class, `Layer`, decides what closes when: Escape, a press outside, focus leaving, scroll, and layers inside layers.

**Needs:** part 1, up to 1.9. **Decisions of the owner:** D1 (before 2.8), D2 (before 2.10), D15 (before 2.5) and D16 (before 2.11).
**Closes:** #263 #272 #274 #275 #276 #278 #279 #282 #283 #291 #293 #300 #303.
**Read:** the section "Layers" of the design, and [closing-inventory.md](research/closing-inventory.md). Section 5 of the inventory lists the tests that fix the behaviour of each component today.

## PRs

```
2.1 ───────────────────────────────── any time
2.2 ──> 2.3 (pilot) ──┬──> 2.4  select ───────────┐
                      ├──> 2.5  combobox ─────────┤
                      ├──> 2.6  the three modals ─┤
                      ├──> 2.7  the three menus ──┼──> 2.11 clean up
                      ├──> 2.8  navigation-menu ──┤
                      ├──> 2.9  hover-card ───────┤
                      └──> 2.10 tooltip ──────────┘
```

2.3 is stacked on 2.2, so that the class is reviewed with a real user. **Do not start 2.4 to 2.10 until 2.3 is merged:** if the pilot changes the class, seven PRs would have to follow. After that, the seven go at the same time.

Each PR empties its cells of `known-failures.ts`. That is its main criterion. The numbers count where each cell is expected to pass, which is not always the PR of the component that fails: when the inner layer stops its Escape, the navigation-menu around it stops failing without a change. If a cell passes earlier or later than this table says, correct the table.

| PR                  | Cells that it has to pass                                                                                                                                | Number |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| 2.1 animation       | N4 popover > dialog, alert-dialog and drawer                                                                                                             | 3      |
| 2.3 popover         | S2, S9, S11; N5 with popover outside (6); N1 navigation-menu > popover                                                                                   | 10     |
| 2.4 select          | S4, S10, S11; N1 navigation-menu > select                                                                                                                | 4      |
| 2.5 combobox        | S2, S6, S10, S11; N1 navigation-menu > combobox                                                                                                          | 5      |
| 2.6 modals          | S2 dialog and drawer; S1 dialog and drawer without a backdrop; N4 alert-dialog > dialog and drawer; N1 navigation-menu > dialog, alert-dialog and drawer | 9      |
| 2.7 menus           | S1 menubar opened from code; S10 dropdown-menu and context-menu; N5 context-menu > dropdown-menu and context-menu                                        | 5      |
| 2.8 navigation-menu | S2, S6, S11; N1 with it inside dialog, drawer and popover (3); the N1 with it outside that is left (1); N5 with it outside (9)                           | 16     |
| 2.9 hover-card      | N5 with hover-card outside (6)                                                                                                                           | 6      |
| 2.10 tooltip        | S9                                                                                                                                                       | 1      |
|                     | **Total**                                                                                                                                                | **59** |

Plus the cells of rules X that 1.9 assigned. N2 and N6 of the 7 pairs with navigation-menu outside could not be measured before. Each one can be, from the PR that makes its N1 pass: that PR has to pass them too.

### 2.1 `fix(utils): leave no transform on an open panel`

`hp-overlay-in` and `hp-overlay-in-up` run with `fill-mode: both`, so their last frame leaves a `transform` on the open content. That content becomes the containing block of a modal inside it, and the backdrop of that modal is as big as the panel and not as the window.

- **Files:** `packages/vanilla/utils/src/base.css` and `packages/vanilla/styles/src/popover.css`. Look at the other opening animations of the two packages too.
- **Do:** use `backwards` for the ones that open. The ones that close keep `both`. `hp-dialog-in` cannot lose its `transform`, which centres the content: rule 9 of the design covers a modal inside a modal.
- **Test:** in Chromium, the backdrop of a dialog inside an open popover covers the window. A test on the CSS source, as `base-css.test.ts` does.
- It does not depend on anything. If part 1 is merged, it removes the three cells N4 popover > modals: tried in Chromium, this change is enough.

### 2.2 `feat(utils): add Layer`

- **Files:** `utils/src/layer.ts` (class), `utils/src/layer-stack.ts` (registry and the listeners on `document`), `utils/src/keyboard.ts` (`isComposing`), their tests, `utils/src/index.ts`, `docs/adr/0017-shared-layers.md` (neutral Spanish) and its row in `AGENTS.md`.
- **API and rules:** the ones of the design. Each of the 17 rules has at least one unit test. Two copies of the module are tested by importing it twice.
- **Listeners on `document`:** one set for each copy of `utils`. The ones for presses stay from the first `Layer` that is created (rule 7). The rest are there only while that copy has an open layer.
- **While components move:** `close()` also calls `closeOverlaysIn()`, so that a layer closes the ones inside it that have not moved yet. A component that has not moved cancels the Escape that it uses, and rule 2 respects that. What happens to both after the part is D16.
- **An old overlay keeps its Escape**, in two cases: it is open inside the top layer, or the focus is in it, wherever it is on the page. `Layer` leaves the key to it. The lists of `nested-overlays.ts` are not enough for this: add hover-card, menubar and tooltip. Without it, a new popover would close before the old dropdown menu next to it, which has the focus (tried in Chromium).
- The contract runs on every pair in each PR of the part, so it also checks the mixed state.
- **Watch:** `focusTrap`, `scroll-lock.ts` and `trigger-tabindex.ts` stay as they are.
- `@internal` for the registry. `Layer` and its types are public, as `MenuController` is.

### 2.3 `refactor(popover): close through Layer` — pilot

- **File:** `packages/vanilla/popover/src/popover.ts`. Removes the listeners of lines 138-154, `_handleClickOutside`, `_handleEscape`, `_handleInsideEscape`, `_handleScrollOrResize` and the focus code of 191-213.
- **Keeps:** open when `Tab` leaves (documented); open on scroll while a modal is open inside (PR #210). Rule 17 covers it for the modals that have moved. **The check of `popover.ts:21, 264` stays until 2.11**, because the modals move in 2.6.
- **Tests that change:** 524 (the key reached the layers around: rule 3 stops it) and 582 (an Escape stopped by an element around the popover left it open: now its root decides first, rule 2). 589 stays as it is. Say so in the PR and in the changeset.
- **Tests that check right after a `click()`** outside, such as 71 and 496, have to wait one task: rule 10. The same happens in 2.4, 2.5, 2.6 and 2.8. This is the only reason to touch them.
- **#283, popover part:** an open popover that is moved stays open. The setter of the state and the attribute can no longer disagree.
- **At the end**, write in the PR what was missing or superfluous in `Layer`, and correct the design.

### 2.4 `refactor(select): close through Layer`

- **File:** `packages/vanilla/select/src/select.ts`: lines 285-288, 444-459, 609-658, 667-671.
- **Closes** #263. With the others: #276, #278, #279, #293.
- **Do also:** remove `aria-activedescendant` when it closes (#293). Highlighting an item goes through `ignoreScroll()`.
- **Keeps:** `Tab` selects only an option that was reached with keys (PR #243). That stays in the component: it runs before the focus leaves.
- **Tests that change:** `utils/src/disabled-triggers.test.ts:148` says that select stays open when it is disabled. #276 asks for the opposite.

### 2.5 `refactor(combobox): close through Layer`

- **File:** `packages/vanilla/combobox/src/combobox.ts`: 274-279, 373-385, 467-475, 510-569, 581-605, except what "Stays" says below.
- **Closes** #275, #291. With the others: #272, #276, #278, #279, #293.
- **Do also:** ignore every key of an input method, not only Escape: Enter must not choose an option (#272). Open on a click on the input that already has the focus, and not when the window gets the focus back (#291).
- **Needs D15** for `Tab` (#275).
- **Goes away:** the rule "the press began inside" (517-521, 527-528), which rules 6 and 7 cover for everyone. **Stays:** the list also closes with a panel of the page around it, which is a plain `div` that the shared order does not know. That is `_onPress` with its listener (155, 535-546), and the delayed check with `_isContainerClosed` (524-526, 549-554). `press-inside.test.ts` passes with no change apart from the waiting.

### 2.6 `refactor(dialog, alert-dialog, drawer): close through Layer`

One PR for the three: a modal inside another only works if both are in the shared order.

- **Files:** the three components: Escape, backdrop, `_markPath`, close, and what they do when connected and disconnected (table "The three modals" of the inventory, 289 lines).
- **Closes** #274. With the others: #272, #278.
- **Keeps:** the trap and the scroll lock; staying open when moved (PR #178); `hp-close` and `hp-hide` sent to the element as a request; the order of the events of alert-dialog (PR #208).
- **Do also:** Escape works when the focus is on `<body>`. PR #206 rejected a listener on `document` because nothing said which modal was on top. Now the shared order does.
- **Not here:** the 299 lines about opening and binding parts that the three repeat. That is 4.9.

### 2.7 `refactor(menus): close through Layer`

- **Files:** `utils/src/menu-controller.ts` (307-329, 487-515, 176-210), `dropdown-menu.ts`, `context-menu.ts`, `menubar*.ts`.
- **Closes**, with the others: #276, #278, #300.
- **Correct cause of #300:** the engine does not read `defaultPrevented`, so it handles on the panel an Escape that a select inside already used. The issue only names the listener of context-menu. `hp-dropdown-menu` has the same fault.
- **Do:** `MenuController` creates a `Layer` for each panel. A submenu is a layer inside a layer. Its options do not change for the page.
- **Keeps:** closing at `pointerdown`; `Tab` closes the whole chain; only one context menu at a time, with `_currentOpen` as today, because one that opens from code or from the keyboard has no press; `hp-select` that keeps the menubar open.
- **Submenus:** the pointer on another item moves the focus to it (`menu-controller.ts:439-441`), so a submenu that closed when the focus leaves would lose its delay of 300 ms (`menu-controller.test.ts:887, 901`). Their options are in the design. `close()` of the engine moves no focus (line 236), and `MenuController` needs the root of the component as an option.
- **Do also:** a menubar opened with `value` from code closes with Escape. `disabled` closes the three.
- **Risk:** the highest of the part. 440 tests in `utils` and about 480 in the three components fix this behaviour. If the PR is too big to review, split it: the engine with `hp-menubar`, then the other two.

### 2.8 `refactor(navigation-menu): close through Layer`

- **File:** `packages/vanilla/navigation-menu/src/navigation-menu.ts`: 366-383, 412-458, 495-530.
- **Closes**, with the others: #272, #278, #279, #300.
- **Needs D1.** With the recommendation: `Tab` on the trigger of an open panel goes into the panel; leaving the panel closes it; `ArrowDown` also goes in. Today the keyboard cannot reach the links. Update `docs/components/navigation-menu.md`.
- **One layer for each item.** With one for the whole menu, a press on trigger B with panel A open would also close B.
- **A press on trigger B with panel A open leaves no panel open today**, with mouse and with a tap: the pointer opens B when it enters, and the click closes it (`navigation-menu.ts:343-353, 389-406`). A click on a panel that the same pointer has just opened leaves it open. X6 checks it.
- **Do also:** inside is decided with the path, so that it works in a shadow root (PR #209, known limits). Escape with the focus in another field does not move it to the trigger. Rule 14 covers it.
- It has more failures than any other and few tests (41), so write the missing ones first.

### 2.9 `refactor(hover-card): close through Layer`

- **File:** `packages/vanilla/hover-card/src/hover-card.ts`: 30-38 (the list of tags), 235-237, 318-332, 404-486.
- **Closes** #282. With the others: #278.
- **Do also:** the keyboard can open the card when the trigger holds a control that takes the focus later (#282): a shared `canTakeFocus()` in `utils/src/focusable.ts`, which part 5 also uses.
- **Keeps:** the delays, waiting for the layers inside (`hasLayersInside` and `onLayersInsideClosed`, next to its own list of tags until 2.11), and being silent when code closes it. The focus moves before the state changes: in the other order the card opens again (tried in Chromium). Closing from code closes what is inside: that is the N5 of this PR. Correct `hover-card.md:189`.

### 2.10 `refactor(tooltip): close through Layer`

- **File:** `packages/vanilla/tooltip/src/tooltip.ts`: 126-134, 184-205, 261-281.
- **Closes** #303, and #283 with 2.3.
- **Needs D2.** With the recommendation: only the focus of the keyboard shows it, with the `hasFocusRing()` of hover-card, moved to `utils/src/focusable.ts`. If 2.9 is not merged, the first of the two that is ready creates the file.
- **Do also:** the pointer can move onto the text of the tooltip without hiding it (WCAG 1.4.13).
- **Keeps:** it closes on Escape also when another layer used the key (PR #182).

### 2.11 `refactor(utils): remove the old ways to close`

- **Needs D16.** With the recommendation: `closeOverlaysIn`, the lists `MODALS` and `PANELS`, `OPEN_MODAL` of popover and `OVERLAYS` of hover-card, with the `MutationObserver` that tells the card that an old overlay has closed (`hover-card.ts:396-402`), go to one file, `utils/src/old-layers.ts`, that only `Layer` calls, marked for the next major version. If the owner prefers to remove them, delete them all, and say in the changeset that the packages have to be updated together.
- Delete the other checks by tag or attribute of section 3 of the inventory that the shared order replaces. Two stay: the native `<dialog>` in `menubar.ts:199`, and the panel of the page in `combobox.ts:549`. `ownPart` stays until 4.1 moves it.
- A new page of the guide in the docs, on layers inside layers: what one Escape and one press do. `guide/events.md` too.
- Run the whole contract, and Firefox and WebKit by hand.
- Close #272, #276, #278, #279, #283, #293 and #300, after each criterion is checked on `main`.

## If a component does not fit

If a component needs something that no option gives, stop and look at section 2 of the inventory. If the difference is an accident, the component changes. If it is real, add an option to the design, with the reason and with a default that is right for the others. Never decide by the name of the component inside `utils`.

## Done when

- `known-failures.ts` has no line of rules S, N or X.
- `rg "Escape" packages/vanilla/*/src` outside `utils` finds only uses that are not about closing: `color-input`, `command`, and the ones that the PRs explained.
- The 13 issues are closed.
