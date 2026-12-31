# Inventory: navigation, position, lifecycle

Source read: `origin/main` = `ce6fb7b2`. Paths are relative to `packages/vanilla/`; `x.ts:10` means `x/src/x.ts:10`.

How each claim was checked:

- **[B]** run in headless Chromium 149 with real keys and mouse, `base.css` and the `dist/index.umd.cjs` files built from this commit.
- **[C]** read in the code only.
- The scripts are in [navigation-position-parts-scripts.md](navigation-position-parts-scripts.md).
- Line counts of "replaceable" code are estimates: the length of the cited ranges, not the net result of a change.

## 0. Verdict

1. **The split in four holds for layers and position. Navigation and lifecycle are each two things.**
   - Navigation = the _list core_ (which items, order, next one, typeahead, direction) + the _focus model_ (tab stop, active descendant, recovery when the focused item leaves).
   - Lifecycle = _parts_ (late, replaced, moved, cloned, own or nested) + _properties_ (cleared or set early). Parts fits a shared class. Properties does not: it is a rule per property.
2. **A few functions are needed by more than one piece** and should come with layers: `isComposing`, `isRtl`, `canTakeFocus`, `ownParts`, `resolveOwner` (section 5).
3. **`MenuController` already is layers + navigation + position in one class** (748 lines). It should end up composed of the pieces. It is the riskiest migration.
4. **Order after layers:** position (medium), parts (medium), navigation (large, in two steps). Properties (small) at any time.
5. **Six faults found while checking have no issue** as far as I could find (section 6). The worst: in `hp-tree` the keyboard cannot move past the first child of a node.

## 1. Navigation

### 1.1 Lists of items

13 components have their own handling, plus `MenuController` for the menus. Two use `RovingTabindex`, two use `Typeahead` (`MenuController`, `menubar`).

| Component                                   | Keys                                    | Axes                               | Wrap          | Current item                                    | Tab stop                                                                                  | Shared code                                    |
| ------------------------------------------- | --------------------------------------- | ---------------------------------- | ------------- | ----------------------------------------------- | ----------------------------------------------------------------------------------------- | ---------------------------------------------- |
| tabs                                        | `tabs.ts:240-281`                       | all 4 arrows                       | yes           | the **selected** tab (246), not the focused one | selected tab, even if disabled; none if no match (173)                                    | none                                           |
| radio-group                                 | `radio-group.ts:166-205`                | all 4                              | yes           | focused                                         | checked or first enabled (138-154); radio writes its own too (246, 298)                   | none                                           |
| toggle-group                                | `toggle-group.ts:270-317`               | by `orientation`                   | yes           | focused                                         | focused, pressed or last used, first (166-195); observer, focusout, Tab capture (204-228) | none                                           |
| toolbar                                     | `toolbar.ts:499-529`                    | by `orientation`                   | yes           | focused                                         | ~400 lines for items it does not own (185-497, 531-550)                                   | `RovingTabindex`, `takeTabindexOutsideToolbar` |
| tag-group                                   | `tag-group.ts:281-309`                  | all 4                              | yes           | focused                                         | focused, last used, first (176-198); Tab capture (311)                                    | `RovingTabindex`                               |
| accordion                                   | `accordion.ts:171-199, 486-488`         | Up/Down                            | yes           | focused                                         | every trigger                                                                             | none                                           |
| stepper                                     | `stepper.ts:247-305`                    | all 4                              | yes           | the **selected** step (255)                     | follows `value` (190)                                                                     | none                                           |
| tree                                        | `tree-item.ts:98-148, 168-194, 244-266` | Up/Down; Left/Right open and close | no            | the item that has the listener                  | selected or first (`tree.ts:103-113`), never the focused one                              | none                                           |
| navigation-menu                             | `navigation-menu.ts:374-379, 460-469`   | Left/Right, no Home/End            | yes           | focused trigger                                 | every trigger (114-116)                                                                   | none                                           |
| menubar (row)                               | `menubar.ts:222-281`                    | Left/Right                         | yes           | focused                                         | last focused or first (337-346); Tab capture (284)                                        | `Typeahead`                                    |
| dropdown-menu, context-menu, menubar panels | `menu-controller.ts:307-369`            | Up/Down; Left/Right for submenus   | yes           | focused                                         | none                                                                                      | `MenuController`                               |
| select                                      | `select.ts:255-296, 480-529`            | all 4                              | yes           | `aria-activedescendant` on the trigger          | trigger                                                                                   | none                                           |
| combobox                                    | `combobox.ts:243-280, 331-399`          | Up/Down                            | yes           | `aria-activedescendant` on the input            | input                                                                                     | none                                           |
| command                                     | `command.ts:549-584`                    | Up/Down                            | `loop` option | `aria-activedescendant` on the input (435)      | input                                                                                     | none                                           |

What happens with items that cannot be used **[B]**. From the first item, one press of the key for "next"; four items, the second one changed:

| Component       | disabled        | `hidden`                              | `visibility: hidden` | `inert`          | RTL, ArrowLeft     | Alt+arrow cancelled | Typeahead |
| --------------- | --------------- | ------------------------------------- | -------------------- | ---------------- | ------------------ | ------------------- | --------- |
| tabs            | skips           | skips                                 | skips                | **stuck**        | wrong (#286)       | yes                 | no        |
| radio-group     | skips           | **stuck, and selects the hidden one** | same                 | same             | wrong              | yes                 | no        |
| toggle-group    | skips           | skips                                 | skips                | skips            | wrong              | yes                 | no        |
| toolbar         | skips           | skips                                 | skips                | **stuck** (#287) | wrong              | yes                 | no        |
| tag-group       | skips           | skips                                 | skips                | skips            | wrong (documented) | no                  | no        |
| accordion       | **stuck**       | **stuck**                             | **stuck**            | **stuck**        | n/a                | yes                 | no        |
| stepper         | n/a (1)         | **stuck**                             | **stuck**            | **stuck**        | wrong              | yes                 | no        |
| tree (flat)     | lands on it     | **stuck**                             | **stuck**            | **stuck**        | not tested         | yes                 | no        |
| navigation-menu | skips           | **stuck**                             | **stuck**            | **stuck**        | wrong              | yes                 | no        |
| menubar         | skips           | skips                                 | skips                | **stuck**        | right              | no                  | yes       |
| dropdown-menu   | skips           | skips                                 | **stuck**            | **stuck**        | right [C]          | no                  | yes       |
| select          | skips           | lands on it                           | lands on it          | lands on it      | n/a                | yes                 | **no**    |
| combobox        | **lands on it** | lands on it                           | lands on it          | lands on it      | n/a                | yes                 | filters   |
| command         | skips           | skips                                 | lands on it          | lands on it      | n/a                | no                  | filters   |

(1) `hp-stepper-item` reads `aria-disabled` (252), which `linear` writes. "Stuck" = the key is cancelled and the focus does not move, so the items after it cannot be reached in that direction.

More facts:

- **RTL**: 7 of 8 horizontal lists are wrong. In the same browser a native radio group in RTL goes to the _next_ radio with ArrowLeft [B]. Only `menu-controller.ts:427`, `menubar.ts:247` and `resizable/src/host.ts:20` read the direction.
- **When the focused item is removed**, only tag-group moves the focus to a neighbour. In tabs, radio-group, toggle-group, toolbar, accordion, stepper, tree, navigation-menu and menubar triggers it goes to `body` [B]. Tabs and stepper are also left with **no tab stop** [B] (tabs is #290).
- **Recovery is written five times**: `tag-group.ts:200-279`, `dropdown-menu.ts:406-465`, `context-menu.ts:244-266`, `select.ts:395-420`, `menubar.ts:288-311`. Four of them use the same rule: same element, then same value at the same place, then same value, then the start.
- **IME**: `command.ts:552` and `menu-controller.ts:310` check `isComposing` and code 229. Combobox does not (#272).

### 1.2 Arrows that change a value: outside the piece

| Component                | Lines                                                                  | Why it is not a list                                                                                       |
| ------------------------ | ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| slider                   | `slider.ts:277-319`                                                    | min, max, step                                                                                             |
| color-slider, color-area | `color-slider.ts:66-87`, `color-area.ts:63-88` (in `color-picker/src`) | one or two axes of a number                                                                                |
| resizable handle         | `resizable-handle.ts:8-20`                                             | sizes; has RTL                                                                                             |
| scroll-area              | `scroll-area.ts:287-341`                                               | scroll position (#285 is its own RTL fault)                                                                |
| pin-input                | `pin-input.ts:187-230`                                                 | every box is a tab stop and a text field, no wrap. The closest to a list, but it needs none of the options |
| carousel                 | `carousel.ts:148-160`                                                  | changes the slide; focus does not move                                                                     |

They should share only `isRtl`.

### 1.3 Real differences and accidents

**Real (they need an option):**

| Difference                                                                                              | Source                                                                           |
| ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Tree: no wrap, Left/Right open, close, go to the parent or first child                                  | APG Tree View; `docs/components/tree.md:245-250`                                 |
| Radio group: both axes, and selects on focus                                                            | APG Radio Group                                                                  |
| Radio group **in a toolbar**: arrows must not select                                                    | APG Radio Group, "contained in a toolbar". Not done today (section 6)            |
| Toolbar, toggle-group: one axis by orientation                                                          | APG Toolbar                                                                      |
| Accordion: every header is a tab stop                                                                   | APG Accordion. Its arrows are an extra of this library: APG no longer lists them |
| Tabs: selection follows focus; entry through the active tab                                             | APG Tabs (optional activation)                                                   |
| Select, combobox, command: focus stays on the trigger or input                                          | APG Combobox; PR #177, #243, #110                                                |
| Menus: real focus, items are never tab stops                                                            | ADR 0015; PR #239, #240                                                          |
| Toggle-group `single` enters through the pressed one, `multiple` through the last used                  | PR #94                                                                           |
| Toolbar arbitrates items it does not own                                                                | PR #86, #180, #250; `toolbar.md:1147-1160`                                       |
| Accordion in `single-panel`: an `aria-disabled="true"` trigger **must** be reachable (`data-hp-locked`) | PR #237. So "skip `aria-disabled`" cannot be a fixed rule                        |
| `loop="false"`                                                                                          | only `hp-command` offers it                                                      |

**Accident (no reason found in ADRs, docs or PRs):**

- RTL. PR #102 says why: "`RovingTabindex` does not support it".
- "Hidden" has five meanings: no check; `checkVisibility()` (`menu-controller.ts:236`, `context-menu.ts:258`); with `checkVisibilityCSS` (tabs, toolbar, menubar); plus `inert` (toggle-group); plus `[hidden]` and `inert` (tag-group). PR #176 states the intended rule: "the same check" in all of them.
- "Disabled" is read from the attribute, the property, `aria-disabled` or `:disabled`, depending on the component.
- Tabs and stepper answer all four arrows. APG says that a horizontal tab list does not listen to Up and Down, so that the page can scroll. Neither exposes this as an option.
- Alt, Ctrl and Meta with an arrow are cancelled in 10 lists. Alt+Left is "back" in Windows and Linux browsers.
- Tabs and stepper start from the selected item and not from the focused one.
- Disabled items in accordion, combobox. In tree, landing on a disabled item is allowed by APG ("Focusability of disabled controls"), but nothing says it was chosen.
- Typeahead missing in select and tree. APG recommends it for every listbox and tree.

### 1.4 Why `RovingTabindex` is not used

`utils/src/index.ts:14-66`. PR #176 kept tabs on its own code without giving a reason. What it lacks:

- axis, direction, wrap on or off, typeahead, modifier keys, `defaultPrevented`;
- any idea of which items count: the caller filters, and it writes `-1` only on the items it was given (60-62), so a filtered item can keep an old `0`;
- the tab stop itself: it writes it only after a key. Nothing on connect, on removal, on disable or after a click;
- a mode without focus (active descendant), and focus without selection or the reverse: `focus()` and the callback always go together (54-55);
- edge cases: with an empty list it throws a `TypeError`; with an unknown current item, ArrowUp goes to the one before the last [run in Vitest].

Its two users do all of this around it, so it saves each about 15 lines. The new class should replace it. It is exported from `utils`, so removing it is a breaking change.

### 1.5 Lines and issues

| Component                    | Core and tab stop    | Recovery | Stays                                  |
| ---------------------------- | -------------------- | -------- | -------------------------------------- |
| tabs                         | 40                   | -        | links between tab and panel            |
| radio-group                  | 35                   | -        | Space, form value                      |
| toggle-group                 | 100                  | -        | press ownership                        |
| toolbar                      | 40                   | -        | ~400 of arbitration                    |
| tag-group                    | 35                   | 68       | Delete, grid roles                     |
| accordion                    | 32                   | -        |                                        |
| stepper                      | 60                   | -        | `linear`                               |
| tree                         | 50                   | -        | ~45: Left/Right, walk of visible nodes |
| navigation-menu              | 16                   | -        |                                        |
| menubar                      | 50                   | 22       | open and close                         |
| select                       | 65                   | 26       | own-scroll guard (9)                   |
| combobox                     | 70                   | -        | own-scroll guard (8)                   |
| command                      | 30                   | -        | filter                                 |
| dropdown-menu / context-menu | -                    | 65 / 35  |                                        |
| `MenuController`             | ~130 move            | -        | submenus, hover                        |
| **Total**                    | **~620 + 130 moved** | **~215** |                                        |

Issues, closed: #93, #121, #133, #135, #143, #150, #153, #156, #172; shared with layers #165, #226; shared with parts #128; tabindex of a single trigger #100, #130.
Issues, open: #286, #287, #290, #293; part of #272 (IME) and #292 (stepper without a tab stop); #282 asks the same question ("can this take focus?").
Not in the piece although about focus: #157, #169, #229, #263, #274, #275, #291, #303 (layers, or what opens the panel).

### 1.6 Risk

| Component                            | Test blocks                   | What depends on its own version                                                 |
| ------------------------------------ | ----------------------------- | ------------------------------------------------------------------------------- |
| toolbar                              | 163                           | Three rounds of tab stop decisions. Move only its arrows; leave the arbitration |
| menubar, dropdown, context           | 177, 148, 157 (+ `utils` 439) | Engine tests, hover, submenus, `keepVisible`                                    |
| select                               | 148                           | #177, #195, #213, #243; highlight events at most once per task                  |
| accordion                            | 151                           | Locked trigger                                                                  |
| command                              | 131                           | Result of the filter is the list                                                |
| radio-group                          | 113                           | Synchronous sync by decision (PR #187), plus the form value                     |
| toggle-group, tag-group              | 96, 60                        | Entry order; focus recovery                                                     |
| tabs, tree, stepper, navigation-menu | 73, 58, 45, 41                | Little. **Good first users**                                                    |

happy-dom has no `checkVisibility`, so tests stub it (PR #176). The shared check must accept that it is missing.

## 2. Position

### 2.1 Today

| Component       | Code                                                | Engine                                                 |
| --------------- | --------------------------------------------------- | ------------------------------------------------------ |
| popover         | `popover.ts:96-105, 136`                            | `positionOverlay`, `startPositionLoop`                 |
| hover-card      | `hover-card.ts:488-527`                             | same, with a custom anchor                             |
| dropdown-menu   | `dropdown-menu.ts:126-148`                          | `MenuController`                                       |
| context-menu    | `context-menu.ts:100-117`                           | `MenuController`, `keepVisible`                        |
| menubar panels  | `menubar-menu.ts:136-151`, `menubar-sub.ts:117-141` | `MenuController`                                       |
| select          | `select.ts:206-216, 607`                            | own maths, shared loop                                 |
| combobox        | `combobox.ts:199-224, 487-497`                      | own maths, own loop, copy of `getScrollParents`        |
| tooltip         | `base.css` ~837, `styles/src/tooltip.css`           | CSS only                                               |
| navigation-menu | `base.css`; indicator `navigation-menu.ts:505-525`  | CSS only; indicator written on sync, not on resize [C] |

Measured [B]: window 800x600, trigger 80x20, panel 200x150.

| Component                | Gap              | No room below                | No room at the right  | RTL edge           | In a scroll box             | On page scroll | `data-side` |
| ------------------------ | ---------------- | ---------------------------- | --------------------- | ------------------ | --------------------------- | -------------- | ----------- |
| popover                  | 8                | flips                        | shifts                | **left**           | not clipped (2)             | closes         | yes         |
| hover-card               | 8                | flips                        | shifts                | **left**           | not clipped (2)             | follows        | yes         |
| dropdown-menu            | 4                | flips                        | other edge            | right              | **clipped** (#267)          | closes         | no          |
| context-menu             | 0, at the cursor | flips                        | other side            | left of the cursor | **fits, gets `max-height`** | closes         | no          |
| menubar                  | 4                | flips                        | other edge            | right              | clipped                     | follows        | no          |
| select                   | 6                | **leaves the window** (#269) | no change (1)         | **left**           | clipped                     | closes         | no          |
| combobox                 | 6                | **leaves the window** (#269) | no change (1)         | **left**           | clipped                     | closes         | no          |
| tooltip, `base.css` only | none             | **leaves the window**        | **leaves the window** | -                  | clipped                     | follows        | no          |
| navigation-menu          | 6                | **leaves the window**        | **leaves the window** | **left**           | clipped                     | follows        | no          |

(1) The panel keeps the left edge of the trigger. It was in view after opening, probably because the page scrolled sideways; I did not record that scroll.

(2) Corrected after a second check with `elementFromPoint()`: both panels are `position: fixed`, so the part outside the scroll box is seen and can be pressed. The first check asked only if the panel was inside the box.

### 2.2 The two engines

|                                | `positionOverlay` (`overlay-position.ts:73-150`) | `MenuController` (`546-649`, `684-748`)                                        |
| ------------------------------ | ------------------------------------------------ | ------------------------------------------------------------------------------ |
| Placements                     | below/above, `start`/`end`                       | `bottom-start`, `inline-end`                                                   |
| When it does not fit sideways  | shifts                                           | other edge; shifts only with `keepVisible`                                     |
| Limits                         | window                                           | window; scroll containers with `keepVisible`                                   |
| `max-height`, `max-width`      | no                                               | with `keepVisible`                                                             |
| RTL                            | no                                               | yes                                                                            |
| Scaled or transformed ancestor | yes, corrects by the measured error              | `offsetParent` maths; `keepVisible` turns itself off (`clipArea` returns null) |
| `data-side`, `data-align`      | yes                                              | no                                                                             |
| Anchor                         | anything with client rects                       | a rectangle from a callback                                                    |

Neither contains the other. The shared class is the union: the correction method of the first, the limits, sizes and direction of the second.

### 2.3 Real and accident

**Real:** anchor at the cursor (context menu); submenus at the inline end (APG Menu); hover card anchored to one line of a wrapped link (PR #116); `align` as public API of popover and hover card; popover, select, combobox and context menu close on scroll by their docs (`popover.md:145`, `select.md:211`, `combobox.md:193`, `context-menu.md:230`). Closing is a policy of **layers**, not of position.

**Accident:** no flip in select and combobox; clipping solved only for the context menu (PR #261 says that the others "do not change", as a limit of scope); RTL; `data-side` only in two; inline `min-width` in combobox (#294), which is outside the rule in `AGENTS.md:112`; its second loop (#277). For gaps of 4, 6 and 8 px I found no reason: keep them as an option. Tooltip and navigation menu have no JS position and I found no decision about it.

**Why `positionOverlay` is not used by the others:** it was made for popover and hover card (PR #106). It has no RTL, no clipping, no side placement for submenus. For select and combobox nothing blocks it: `position: absolute` is supported.

### 2.4 Lines and issues

Replaceable: combobox ~38, select ~11, popover ~5, hover-card ~10; ~170 move out of `MenuController` and merge with the ~108 of `positionOverlay`. Tooltip and navigation-menu would _gain_ code.
Issues: closed #88, #223 (#120 is CSS of closed panels). Open: #267, #269, #277, #294. Not this piece: #284, #285, #164 (scroll-area).

### 2.5 Risk

- **Context menu** first: PR #261 needed three review rounds and 330 browser cases. Move that code as it is and do not rewrite it.
- **Scroll guards.** Highlighting an item scrolls, and that scroll closes the panel. Three versions: `select.ts:451-459, 652`, `combobox.ts:378-385, 563` (two frames), `dropdown-menu.ts:357-362, 261` (one frame; fails with `scroll-behavior: smooth`). The context menu avoids it: it scrolls only the panel (`_scrollPanelTo`, 386-413). With the panel always in view, the guards may no longer be needed; not tested.
- happy-dom has no layout. Unit tests cover little here (`overlay-position` has 212 lines of tests), so browser checks are needed.

## 3. Lifecycle

### 3.1 Parts

Measured [B] unless marked. "Late" = the root connects empty and gets its parts 100 ms later. "Moved open" = `append` to another place while open.

| Component                                                     | How it learns of parts                                         | Late                                                  | New trigger     | Moved open                       | Ids of a clone                                 | Own, not nested                                 |
| ------------------------------------------------------------- | -------------------------------------------------------------- | ----------------------------------------------------- | --------------- | -------------------------------- | ---------------------------------------------- | ----------------------------------------------- |
| dialog, alert-dialog, drawer                                  | trigger reports (`dialog.ts:275-291`) + `_bindParts` (106-136) | ok                                                    | ok              | stays open                       | own (`syncId`)                                 | `ownPart`; title and description not (327-328)  |
| popover                                                       | parts report (296-299, 316, 339-347)                           | ok                                                    | ok              | **closed, but says open** (#283) | **repeated**                                   | **no** (41-51)                                  |
| tooltip                                                       | connect + two frames (119-123)                                 | **never opens**                                       | **never opens** | **same** (#283)                  | **repeated**                                   | **no** (137)                                    |
| hover-card                                                    | listeners on the root, parts call `_sync`                      | ok                                                    | ok              | stays, then closes by itself     | no ids                                         | yes (216)                                       |
| dropdown-menu, context-menu                                   | parts report + `ownPart` + observer                            | ok                                                    | ok              | stays open                       | **repeated**                                   | yes                                             |
| select                                                        | parts report + observer (155-204)                              | ok                                                    | ok              | stays open                       | **repeated**, and a second hidden input (#251) | items yes, trigger and content **no** (175-176) |
| combobox                                                      | connect + one frame; flags say "bound" (185-197)               | **never works**                                       | **never opens** | stays open                       | **repeated**                                   | **no** (177-179)                                |
| menubar                                                       | parts call `refresh()` + observer                              | ok                                                    | ok              | stays open                       | **repeated**                                   | plain lookup (`menubar-menu.ts:31, 36`)         |
| navigation-menu                                               | reads parts on each event                                      | ok                                                    | ok              | stays open                       | **repeated**                                   | direct children of the list                     |
| collapsible, accordion item                                   | trigger inherits on connect; reads on sync                     | ok                                                    | ok              | stays open                       | **repeated**                                   | yes                                             |
| tabs                                                          | parts report (`tabs.ts:12-36`)                                 | no tab selected or in the tab order without a `value` | -               | -                                | own (`ensureId`) [C]                           | yes (146)                                       |
| radio-group                                                   | radios report (251-261)                                        | ok                                                    | -               | -                                | -                                              | yes                                             |
| toggle-group, tag-group, toolbar, command, resizable, callout | `MutationObserver`                                             | ok for the first three                                | -               | -                                | command: own [C]                               | yes [C]                                         |
| stepper                                                       | connect + one frame                                            | **no tab stop**                                       | -               | -                                | -                                              | **no**: an inner stepper breaks the outer one   |
| tree                                                          | connect + one frame                                            | **no tab stop**                                       | -               | -                                | -                                              | walks the structure                             |
| carousel                                                      | parts ask for a sync on the next frame (9, 166)                | ok [C]                                                | -               | -                                | -                                              | yes                                             |
| slider, pin-input, avatar                                     | build their own nodes on connect                               | -                                                     | -               | duplicated (#266)                | duplicated (#266)                              | -                                               |
| scroll-area, field                                            | `querySelector` on demand                                      | -                                                     | -               | -                                | **repeated** [C]                               | **no** (#284; `field.ts:75-86`)                 |

**Real:** which event brings the news (a part that reports is synchronous, which PR #187 chose; an observer also sees plain elements such as `<button>`, which toolbar needs). Staying open after a move is what the dialogs decided (PR #178, #212) and what most do.

**Accident:** everything in bold; the choice between one frame, two and four (`carousel.ts:122-133`); `slotchange` listeners, which never fire in light DOM (PR #187 says so): `collapsible.ts:57`, `accordion.ts:134, 262`, `tabs.ts:119`, `radio-group.ts:87`, `toggle-group.ts:103`, `field.ts:13, 62`.

**Why `ownPart` is not used by the others:** it is `@internal` in `nested-overlays.ts:27`, made for dialogs, returns only the first match, and needs the root's tag. Nine components wrote the same `closest(...) === this` filter.

**Written many times:** the report to the root in 11 parts of 7 components (22 calls); the pattern for generated ids in 5 (`GENERATED_ID`), against 34 places in 14 packages that only check `if (!x.id)`. A clone copies the id, so those repeat it (10 components confirmed in the browser; the rest [C]).

Replaceable lines: dialog family ~180, select ~70, context-menu ~50, dropdown-menu ~45, popover ~40, tabs ~40, collapsible and accordion ~30 each, command ~25, combobox ~22, tooltip ~20, radio-group and carousel ~10 each. **Total ~570.**

Issues, closed: #97, #127, #128, #132, #139, #149, #171, #173, #227 (with ids); #167 (with layers). Open: #266, #283, #284; part of #251 and #277.

**Risk:** low per component, but many of them. The strictest are the dialogs (109, 80 and 101 test blocks; what a copy of an open dialog says) and tabs. `utils/src/tabindex-order.test.ts` and `trigger-tabindex.test.ts` fix the order in which attributes are written on connect.

### 3.2 Properties

- **The class field problem is solved.** `tsconfig.base.json:4` has `useDefineForClassFields: false`, and ADR 0011 (update of 2026-12-25) allows class fields. `CLAUDE.md` still says that the build emits native fields that shadow the accessor. #288 tested 201 properties: 2 fail, `checked` of checkbox and `value` of toggle-group, because they have no `@property`.
- **Cleared values** (#281: 14 rows; #265; #292): a missing coercion in each setter. The right value differs per property: the default, `""`, or a slide that exists. A class cannot know it. Small functions can (`toDelay` in hover-card, `toBoolean`, `oneOf(values, fallback)`).
- **Two decisions of the owner** block the rest: a Vue `0` that may be real, and `"false"` as a boolean attribute (#289, options A, B, C).
- Closed: #82, #99, #101, #151, #162, #228. Open: #265, #281, #288, #289, #292.
- The guard exists: `utils/src/reactive-properties.test.ts`. Extending it is worth more than a class.

## 4. Dependencies, order and size

```
layers ──(open signal)──> position ──(visible area)──> navigation in floating lists
   └──(what happens to an open one when it is removed)──> parts ──(own items, "the list changed")──> navigation
properties: independent
```

- **Does position need layers?** No. It needs an `AbortSignal` that lives while the panel is open, which both engines take today. Closing on scroll stays in layers.
- **Does navigation need parts?** The keys do not: every component reads its items again on each key. The tab stop and the recovery do. The two lists with no news of new items (stepper, tree) are the ones left without a tab stop.
- **Does navigation need position?** Only in floating lists, to scroll the panel and not the page.
- **Do parts need layers?** For one rule: an open element that is moved stays open and takes its listeners again. Layers must decide it, because it holds the listeners. #283 is this.
- **Do layers need parts?** They need `ownParts` and the owner of an event. So those functions come with layers.

| Step                        | Size               | Why here                                                                                                                                     |
| --------------------------- | ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Position                 | Medium             | No dependency. Both engines exist and work. Four open issues, all visible to a mouse user. First select and combobox (small), then the merge |
| 2. Parts                    | Medium, mechanical | Navigation needs it. Fixes #283, #266, late combobox and tooltip, ids of clones                                                              |
| 3a. Navigation: list core   | Medium             | First tree, stepper, tabs and navigation-menu (few tests, most faults), then radio, accordion, toggle-group, tag-group                       |
| 3b. Navigation: focus model | Large              | Active descendant (select, combobox, command), recovery, `MenuController`; the toolbar arrows last                                           |
| Any time: properties        | Small              | After the two decisions                                                                                                                      |

Parts could go before position if the date of navigation matters more than #267 and #269. Neither blocks the other.

Constraints from the ADRs: plain classes that know no tags (ADR 0015); not Lit reactive controllers, listed as rejected in ADR 0010; synchronous writes and not `updated()` (ADR 0011). The ES build shares one copy of `utils`, but each UMD bundle has its own, so state shared between components must still go through the DOM or `Symbol.for`.

## 5. Outside the four

| What                                                                                             | Where it is today                                                                                                                                | Suggestion                                                                                                           |
| ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| Functions used by several pieces: `isComposing`, `isRtl`, `canTakeFocus(el, within)`, `ownParts` | 5 meanings of "hidden", 2 checks for IME, 9 filters                                                                                              | Build with layers. `canTakeFocus` also serves #282, #287 and `FocusTrap`. `inert` counts only inside the root (#287) |
| Owner of a bubbling event                                                                        | ~150 lines, near copies: `accordion.ts:31-94`, `collapsible.ts:4-18, 78-107`, `toggle-group.ts:32-41, 230-244`; shorter in radio-group, carousel | One function: `resolveOwner` of accordion is already general                                                         |
| Forms                                                                                            | `FormAssociatedElement`, ADR 0016                                                                                                                | Already shared. Rest is #251, #252, #253                                                                             |
| Disabled that comes from a container                                                             | `isInDisabledAccordion`, `_inheritedDisabled` in accordion (item and trigger), collapsible, radio, toggle; fieldset (#264, #280)                 | A piece of its own later, small. Do not put it in navigation                                                         |
| ARIA ids and references                                                                          | `ensureId`, `setReference` in tabs are the best version                                                                                          | The id goes to parts. Which element refers to which stays in the component                                           |
| Value controls and pointer drag                                                                  | section 1.2; `color-picker/src/drag.ts`                                                                                                          | Own subject                                                                                                          |
| Tabindex of a single trigger                                                                     | `trigger-tabindex.ts`, 13 users                                                                                                                  | Already shared. Keep                                                                                                 |
| Enter and Space on `role="button"`, generated labels                                             | many                                                                                                                                             | Not worth a class                                                                                                    |
| What opens a hover panel                                                                         | tooltip against hover-card (#303)                                                                                                                | Decision, not a class                                                                                                |

Planned components: calendar (#66) needs a grid with two axes and RTL. Date and time pickers (#68, #69, #70) need position, layers and segments. The list core should allow a second axis but not implement it now.

## 6. Faults found with no issue

I searched the open and closed issues and PRs that I had. I opened nothing. All [B].

1. **`hp-tree`: the keyboard does not work in nested items.** Each item listens to keys and they bubble, so the parent also acts (`tree-item.ts:98`). ArrowDown on the first child goes to the second and back to the first: the rest cannot be reached. ArrowLeft closes the parent. Enter on a child selects and closes the **parent**. The click handler has the missing check (91-92). The tests only send ArrowDown and ArrowUp from top-level items.
2. **`hp-stepper`: arrows, Home and End typed in a field of a panel change the step.** The listener is on the root with no check of the target (247).
3. **`hp-radio-group` in `hp-toolbar`: the arrows change the value.** Moving across selects each radio, and leaving from the last one selects the **first**, because both components handle the key. APG says that the value must not change.
4. **`hp-stepper` in a panel of another one** breaks the outer one: it counts the inner items and panels (`stepper.ts:181-182`).
5. **`hp-combobox` and `hp-tooltip`** ignore parts that arrive late or are replaced.
6. **Popover, tooltip and select do not open** when the content is written before the trigger and holds another one of the same kind. Also `hp-avatar`: after a move, a new `src` never changes its state, because its listeners were on the old signal (`avatar.ts:77-88`).

Numbers 1, 2 and 3 are small fixes and do not have to wait for the shared class.

## 7. Not determined

- Firefox, Safari and screen readers: nothing was run there.
- Whether the scroll guards can go once the panel always fits.
- Why the gaps are 4, 6 and 8 px, and why tooltip and navigation menu have no JS position.
- Clones of tabs and command, and moves of a scroll-area: read, not run.
- `MenuController` inside a scaled ancestor: read, not run.
- The net number of lines saved: it depends on the options of the final class.
- How much of the toolbar arbitration could be simplified if every group told the toolbar its tab stop.
