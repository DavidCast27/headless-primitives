# Shared behaviour in `utils` — Design

**Status:** Proposed. The direction (small pieces in `utils`, layers first) was approved by the owner on 2026-12-30. Nothing is built yet.
**Plan:** [`docs/superpowers/plans/2026-12-30-shared-behaviour/`](../plans/2026-12-30-shared-behaviour/README.md)

## Why

Each round of fixes ended with more open issues than it closed. The origin of the 117 issues opened between 2026-12-24 and 2026-12-30 was traced with old builds and `git blame`:

| Origin                                                         | Issues |
| -------------------------------------------------------------- | ------ |
| In the component since it was written                          | 57     |
| Fixed before in some components, not in the others that had it | 38     |
| Broken in April 2026, mostly by the Lit migration              | 7      |
| Made visible by a fix of December                              | 2      |
| Build, docs and tools                                          | 13     |

The fixes did not create the bugs. Every component has its own copy of the same behaviour, so a fix reaches one copy: 13 components handle Escape and 20 handle arrow keys. "One Escape closes two layers" was reported five times (#83, #158, #166, #170, #300).

More tests of the same kind did not stop it. The test code went from 7,300 to 52,100 lines, but each test covers the case that was just fixed.

## Goals

1. Each shared behaviour has one implementation in `packages/vanilla/utils`.
2. One contract test per behaviour runs on every component that has it. A component is not finished until it passes.
3. What fails is a finite list in the repository. It only gets shorter.
4. A new component gets the behaviour and the tests by registering itself.

## Non-goals

- New components. They wait until the pieces that they need exist.
- A way to cancel a close event. No component has it today, and it is a new public feature.
- Moving panels to the top layer (see "Native or own code").
- A visual change of any kind.

## What would make this a failure

- A fix that lands in `utils` behind an option that is off. That already happened: `keepVisible` was added for `hp-context-menu` and `hp-dropdown-menu` never turned it on (#267).
- A piece that knows components by tag name, as `nested-overlays.ts` does today.
- A long period with two systems that do not work together.

## Approaches

|                                                         | What                                                                                             | Trade-off                                                                                            |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| **A. Small classes that a component combines (chosen)** | Plain classes such as `MenuController` today. What differs per component is an option (strategy) | More design at the start. Components move one at a time                                              |
| B. One base class with everything                       | `class HpOverlay extends HeadlessElement`                                                        | JavaScript has single inheritance, and `hp-select` also has to extend `FormAssociatedElement` (#251) |
| C. Only the contract test                               | No change in the components                                                                      | Cheapest, but the 13 copies stay                                                                     |

A factory that builds the right behaviour from the name of a component was also rejected: `utils` would have to know every component, and a new one would fail until somebody adds it to a list.

ADR 0010 rejects Lit reactive controllers and ADR 0015 chose plain classes. This design follows both.

## The pieces

| Piece          | Owns                                                                                                           | Plan   |
| -------------- | -------------------------------------------------------------------------------------------------------------- | ------ |
| **Layers**     | Escape, press outside, focus leaving, scroll, nested layers, focus return                                      | Part 2 |
| **Position**   | Side, alignment, flip, limits, direction, following the anchor                                                 | Part 3 |
| **Parts**      | Late, replaced, moved, cloned and nested parts; generated nodes and ids                                        | Part 4 |
| **Navigation** | (a) list: which items, order, next one, direction, typeahead. (b) focus: tab stop, active descendant, recovery | Part 5 |
| **Properties** | Cleared or early values. Small functions and a guard test, not a class: the right value differs per property   | Part 6 |

`MenuController` is today layers, position and navigation in one class. It ends as a user of the three.

## Constraint: two copies on one page

Every package pins the exact version of `utils` that it was released with (`"@headless-primitives/utils": "1.4.0"`). An app that updates one package and not another has two copies of `utils`, also with the ES build. Each UMD file always has its own copy.

So nothing that components share can be module state. It lives on `document` under a `Symbol.for()` key, as the scroll lock does (`scroll-lock.ts`). None of the eight libraries that were studied solves this for layers. The nearest model is the landmark manager of React Aria: a `Symbol.for()` key, a `version`, and plain data whose shape never changes.

## Layers

### The shared order

```ts
// document[Symbol.for("headless-primitives.layers")]
interface LayerRegistry {
  version: 1;
  /** Open layers. The last one is on top, except that a layer is always above the one that contains it. */
  open: LayerRecord[];
  /** Events that a copy has already decided on. */
  decided: WeakSet<Event>;
  /** The press in progress: what it touched when it started and ended, and the layers that it closes. */
  press: {
    startPath: readonly EventTarget[];
    endPath: readonly EventTarget[] | null;
    closes: readonly LayerRecord[];
  } | null;
}

/** One opening. Opening again creates another record, so a late close cannot reach it. */
interface LayerRecord {
  readonly root: HTMLElement;
  readonly modal: boolean;
  readonly escape: "close" | "block";
  readonly outsidePress: "close" | "block" | "ignore";
  readonly pressEvent: "click" | "pointerdown";
  readonly closesWithOthers: boolean;
  readonly holdsParent: boolean;
  content(): HTMLElement | null;
  backdrop(): HTMLElement | null;
  isActive(): boolean;
  contains(path: readonly EventTarget[]): boolean;
  requestClose(reason: LayerCloseReason, event?: Event): void;
  /** Called by the copy that removes the last record inside, which can be another copy. */
  layersInsideClosed(): void;
}
```

Fields are only added, never changed or removed. A copy that finds a newer version uses the fields it knows.

### The class

```ts
export type LayerCloseReason =
  | "escape"
  | "outside-press"
  | "focus-out"
  | "scroll"
  | "resize"
  | "parent"
  | "disabled";

export interface LayerOptions {
  root: HTMLElement;
  /** Read on each use, so a replaced part needs no new layer. */
  content(): HTMLElement | null;
  trigger?(): HTMLElement | null;
  /** Only with `modal`. */
  backdrop?(): HTMLElement | null;
  /** The component writes its state and emits its own event here. */
  onClose(reason: LayerCloseReason, event?: Event): void;
  /** The last layer inside has closed. */
  onLayersInsideClosed?(): void;

  modal?: boolean; // false
  escape?: "close" | "block"; // "close"
  outsidePress?: "close" | "block" | "ignore"; // "close"
  pressEvent?: "click" | "pointerdown"; // "click"
  focusOut?: "close" | "ignore"; // "close"
  scroll?: "close" | "ignore"; // "close"; covers resize
  isInside?(path: readonly EventTarget[]): boolean; // content or trigger
  returnFocus?: (() => void) | null; // focuses the trigger; null moves nothing
  isActive?(): boolean; // the content is rendered
  closesWithOthers?: boolean; // false
  holdsParent?: boolean; // true; counts in hasLayersInside of the layers around
}

export class Layer {
  constructor(options: LayerOptions);
  readonly isOpen: boolean;
  /** Only the ones with `holdsParent`. */
  readonly hasLayersInside: boolean;
  /** Call it when the content is visible. With no content it does nothing: call it again when the content arrives. */
  open(): void;
  /** For a close that the component decides. Closes the layers inside and gives focus back. Does not call onClose. */
  close(): void;
  /** Runs an action whose scroll must not close the layer. */
  ignoreScroll(action: () => void): void;
  /** For disconnectedCallback and connectedCallback. An open layer keeps its state. */
  disconnect(): void;
  reconnect(): void;
}
```

| Component       | Options that are not the default                                                                                                                                                                                                    |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| dialog, drawer  | `modal`, `backdrop`, `focusOut: "ignore"`, `scroll: "ignore"`, `returnFocus: null` (the focus trap does it)                                                                                                                         |
| alert-dialog    | as dialog, `escape: "block"`, `outsidePress: "block"`                                                                                                                                                                               |
| popover         | `focusOut: "ignore"`; `returnFocus`: the button that opened it (`popover.ts:200-213`)                                                                                                                                               |
| select          | `isInside`: the whole root                                                                                                                                                                                                          |
| combobox        | `isInside`: the whole root; `returnFocus`: its own `_focusInput()`, which does not open the list again                                                                                                                              |
| dropdown-menu   | `pressEvent: "pointerdown"`                                                                                                                                                                                                         |
| context-menu    | `pressEvent: "pointerdown"`; `isInside`: also the trigger area; `returnFocus`: what had focus before                                                                                                                                |
| menubar panels  | `pressEvent: "pointerdown"`; `isInside`: also the enabled triggers; `scroll: "ignore"`                                                                                                                                              |
| submenus        | as the menu around them, `focusOut: "ignore"`, `returnFocus: null`: after Escape the engine focuses the trigger of the submenu in `onClose`, as today. The hover delay of 300 ms stays in the engine                                |
| navigation-menu | **one layer for each item**; `scroll: "ignore"`                                                                                                                                                                                     |
| hover-card      | `focusOut: "ignore"`, `scroll: "ignore"`, `onLayersInsideClosed`, `holdsParent: false` (a card inside another does not hold it, as documented); `returnFocus`: the first control in its trigger, because the trigger takes no focus |
| tooltip         | `focusOut: "ignore"`, `scroll: "ignore"`, `outsidePress: "ignore"`, `returnFocus: null`, `closesWithOthers`, `holdsParent: false`, `isActive`: the trigger is rendered                                                              |

What stays in the component: the names of the events, whether it emits when code closes it, the delays of hover-card and tooltip, the selection of `hp-select` on `Tab`, and requests such as `hp-hide`. When the delay of hover-card ends, it reads `hasLayersInside`: if there is one, it waits for `onLayersInsideClosed`, as it does today with its own list.

### Rules of the piece

**Escape**

1. **It closes the top active layer and only that one.** A layer with `escape: "block"` uses the key and stays. A layer with `closesWithOthers` also closes. A layer that is not active does not use the key.
2. **Who decides, and when.** With the focus inside the root of the top layer, its root decides while the key bubbles, so a widget inside can use it first: an Escape that is already cancelled closes nothing, except a layer with `closesWithOthers`. With the focus anywhere else, `document` decides in capture, before the page: there the page cannot cancel it.
3. **An Escape that closes a layer is cancelled and stopped.** The page and the layers around do not get it. Menus, hover-card and tooltip do this today.
4. **The key is left alone when something native is on top:** an open modal `<dialog>` (`:modal`) that neither contains the top layer nor is inside it, wherever the focus is; or an open `popover` (`:popover-open`) with the same two conditions and the focus in it. A layer inside a native `<dialog>` closes as any other. Older browsers throw on those selectors.
5. **Keys of an input method are not Escape:** `isComposing` or `keyCode` 229.

**Press**

6. **A press is one thing, from `pointerdown` until one task after its `click`.** It ends before that on `pointercancel`, or one second after `pointerup` if no click came. Every click with `detail` above 0 in that time belongs to it, also the second one that a `<label>` sends to its control. Such a click with no known press closes nothing. A click with `detail` 0 and no press in progress (keyboard, assistive technology, `element.click()`) is a press of its own. The place where it ends is the path of `pointerup`: the click of a press that starts outside and ends inside goes to an ancestor of both.
7. **It is decided against the layers that were open when it started.** So the gesture that opened a layer never closes it, also when the page opens it on `pointerdown` or the focus of the press opens it. For this, each copy listens for presses from the first `Layer` that it creates, and not only while one is open.
8. **From the top down, each layer that does not contain the press closes.** It stops at a layer that contains it, at one that blocks it, or after a modal. The whole list is decided at `pointerdown`; the click only confirms it.
9. **A modal closes only with a press on a backdrop:** its own, or the one of a layer under it (a modal inside another is held by the `transform` of the outer content, so its backdrop may not cover the window). Any other press outside it is blocked: a toast above it, or a date picker added to `<body>`.
10. **With `pressEvent: "click"` the layer closes after the click has been dispatched**, so the handler of the page runs first, and the press must start and end outside. With `"pointerdown"` it closes when the press starts, also if it is the start of a drag or a scroll.

**The rest**

11. **The listeners on `document` are on capture, and every one reads `composedPath()`**, never `target`. A `stopPropagation()` in the page hides no press and no focus from them. Only rule 2 has a listener that waits for the bubble, on the root.
12. **Focus leaving** means that the focus was last inside the layer, or inside a layer in it, and goes to an element outside. A press in progress suspends this until its click is dispatched, so a handler of the click that moves the focus does count. Whether the focus is inside is read when the layer opens, because a trigger that already has it sends no event. Losing the window, or a focused node that is removed, is not leaving. A layer that never had the focus does not close this way.
13. **Closing a layer closes the layers inside it first**, the top one first, with the reason `parent`. A record that is closing ignores everything else, so it closes once and with one reason.
14. **Focus goes back before the state changes and the event is sent, with `preventScroll`.** After `escape`: if it is inside the layer or on `<body>`. After `outside-press` with `pointerdown`, and after `focus-out`: never. After any other reason, after a press with `click`, and after a close from code: only if it is still inside (a toolbar button that cancels `mousedown` leaves it there).
15. **All listeners of one opening end together**, also when the element is removed. An open element that is moved stays open. Tooltip is the exception: it hides.
16. **`disabled` set on an open component closes it**, with the reason `disabled`.
17. **A layer with a modal open inside ignores scroll and resize** (PR #210).

### Calls made here

These settle the open points of the research. Each one can be changed before its part starts.

| Point                                                       | Call                                                                         | Reason                                                                                                                                                      |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Native or own code                                          | Own code. See below                                                          |                                                                                                                                                             |
| `click` or `pointerdown`                                    | `click`, and `pointerdown` for menus                                         | A drag or a touch scroll that starts outside does not close. `toggle()` from an outside button can close (#279). Menus chose `pointerdown` in #239 and #240 |
| A press on the trigger of another layer                     | Closes the first layer                                                       | It is a press outside. Today both stay open, because the triggers stop the click                                                                            |
| One press outside a dialog and a popover in it              | Closes both                                                                  | It does today, and native `popover` in `<dialog closedby="any">` does the same                                                                              |
| One press outside two nested modals                         | Closes only the inner one                                                    | Same reason                                                                                                                                                 |
| Dialog with no backdrop                                     | A press outside does not close it. Escape does, wherever the focus is        | Native `showModal()` does the same. Fixes #274                                                                                                              |
| Popover when `Tab` leaves it                                | Stays open                                                                   | Documented, and native `popover="auto"` does the same                                                                                                       |
| Panels that close on scroll                                 | As today, per component                                                      | Documented                                                                                                                                                  |
| Older copies of a package                                   | The checks through the DOM stay until all twelve have moved. After that, D16 | A page can mix versions during the change                                                                                                                   |
| Navigation menu, arrow to another trigger with a panel open | The panel closes, and the other one does not open by itself                  | The focus left it. Today it stays open under a trigger that is not its own                                                                                  |
| Drag, scrollbar or touch scroll that starts outside a menu  | Closes the menu                                                              | It follows from `pointerdown`, which #239 and #240 chose                                                                                                    |
| Right button                                                | Does not close layers with `pressEvent: "click"`                             | It gives no click. As today                                                                                                                                 |

### Native or own code

`popover="auto"`, `CloseWatcher` and `<dialog closedby>` were studied. Own code now, for these reasons:

- `closedby` and `CloseWatcher` have been in all browsers only since 2026-12-14. A fallback would be needed for years, so both paths would have to be kept.
- A component cannot keep a `popover="auto"` open.
- They have open problems with context menus (whatwg/html#10905) and with triggers that use JavaScript (whatwg/html#12157), which are our cases.
- None of them closes when focus leaves.

What we do not get: the Back button of Android. It reaches only close watchers. It can be added later inside `Layer`, with no change in the components.

`popover="manual"` for the top layer is the only complete answer to clipping, and works from Safari 17. It changes the containing block and brings browser styles, so it can break the CSS of consumers. It is a candidate for a major version, not part of this plan.

## Position

One class, the union of the two that exist: the correction by measured error of `positionOverlay`, and the limits, sizes and direction of `MenuController`.

```ts
export interface PositionOptions {
  panel(): HTMLElement | null;
  anchor(): { getBoundingClientRect(): DOMRect; getClientRects?(): DOMRectList } | null;
  /** Both are read on each use, because they can change while the panel is open. */
  side?(): "bottom" | "top" | "inline-end"; // "bottom"
  align?(): "start" | "end"; // "start", in the direction of the text
  gap?: number; // 4, 6 and 8 px today; each component keeps its own
}
export class Positioner {
  constructor(options: PositionOptions);
  /** Places the panel and follows the anchor until the signal ends. */
  start(signal: AbortSignal): void;
  update(): void;
  /** Scrolls only the panel. */
  scrollTo(item: HTMLElement): void;
}
```

Rules: the panel is inside the window and inside every scroll container that clips it; it flips when the other side has more room; if it fits on neither, a panel that can scroll (computed `overflow-y` other than `visible`) gets a `max-height`, and one that cannot (menubar, hover-card, popover) only stays in the window; while it is open it keeps its side as long as it fits there, so a list does not jump while the user types; `start` and `end` follow the direction of the text; it writes `data-side` and `data-align`, and `data-side` is `inline-start` when `inline-end` flips. This is on for everyone. There is no `keepVisible` option.

Closing on scroll belongs to layers.

## Parts

```ts
/** The parts named `name` that belong to `root` and not to a component of the same kind inside it. */
export function ownParts(root: HTMLElement, name: string): HTMLElement[];
/** An id that is unique. Replaces one that this library generated and a clone copied. Keeps the author's. */
export function ensureId(element: HTMLElement): string;
export class Parts {
  constructor(options: { root: HTMLElement; names: readonly string[]; onChange(): void });
  connect(): void;
  disconnect(): void;
}
/** Our own parts call it when they connect and disconnect, so their root knows at once. */
export function reportPart(part: HTMLElement): void;
```

A `MutationObserver` is only for plain elements, such as a `<button>` in a toolbar, which cannot report.

Rules: a part works whenever it arrives, also when it replaces another; a component ignores the parts of one like it that is inside; an element that is moved keeps its state; a clone works, with its own ids and with no duplicated nodes.

## Navigation

Two classes, so that a list with no tab stop of its own (menus) and one with no real focus (select) use only what they need.

```ts
export interface ListOptions {
  /** The list element: its direction is read, and `inert` counts only inside it. */
  root: HTMLElement;
  items(): HTMLElement[];
  /** Read on each use: toolbar, stepper and command change them while they run. */
  orientation(): "horizontal" | "vertical" | "both";
  wrap?(): boolean; // true
  typeahead?: boolean; // false
  isDisabled?(item: HTMLElement): boolean; // disabled, or aria-disabled="true"
}
/** Which item a key leads to. Moves nothing. */
export class ListNavigation {
  constructor(options: ListOptions);
  /**
   * `undefined`: the key is not for the list, leave it alone.
   * `null`: it is for the list, but there is nowhere to go. The component cancels the key.
   */
  next(event: KeyboardEvent, current: HTMLElement | null): HTMLElement | null | undefined;
}

export interface ListFocusOptions {
  list: ListOptions;
  mode: "tab-stop" | "active-descendant" | "focus-only";
  /** The element with aria-activedescendant, for that mode. */
  host?(): HTMLElement | null;
  entry?(): HTMLElement | null; // the item that Tab enters through
  /** The value of an item, to find it again when its element is replaced. */
  itemValue?(item: HTMLElement): string | null;
  onChange?(item: HTMLElement | null): void; // for events such as hp-highlight
}
export class ListFocus {
  constructor(options: ListFocusOptions);
  readonly current: HTMLElement | null;
  move(item: HTMLElement): void;
  /** Keeps one usable tab stop, and moves the focus when the focused item leaves. */
  sync(): void;
}
```

Rules: an item that cannot be used is never reached and never blocks the ones after it; "cannot be used" has one meaning (`disabled`, not rendered, `visibility: hidden`, `inert` inside the list); left and right follow the direction of the text; a list with an `orientation` leaves the arrows of the other axis to the page, and the ones that document the four arrows (tabs, stepper, radio-group, tag-group) keep them; Alt, Ctrl and Meta with an arrow are left to the browser; there is always one tab stop while an item can be used; a removed focused item gives the focus to its neighbour.

`RovingTabindex` has none of this, so only two components use it. It is deprecated when its last user moves, and removed in a major version.

## Decisions for the owner

None of them blocks part 1. D1, D2, D15 and D16 are inside part 2. #264 and #268 of part 0 have their own questions, in the part file. Each part file says which ones it needs and before which PR. **A recommendation is not a decision:** it is used only after the owner agrees. Write the answer in this table, in the first PR that uses it.

| #   | Decision                                                                                                                                        | Recommendation                                                                                                                                                                                                                                                                                                                                 | Part    |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| D1  | `hp-navigation-menu`: the keyboard cannot enter the open panel, because `Tab` closes it (documented)                                            | `Tab` enters the panel, and leaving the panel closes it, as in the ARIA disclosure navigation pattern. Today the links in it cannot be reached                                                                                                                                                                                                 | 2       |
| D2  | `hp-tooltip`: show it on every focus, or only on `:focus-visible` (#303)                                                                        | Only on `:focus-visible`, as hover-card                                                                                                                                                                                                                                                                                                        | 2       |
| D3  | `hp-dropdown-menu` when it fits on neither side (#267): cover the trigger, or limit the height                                                  | Limit the height to the side with more room. The trigger stays in view                                                                                                                                                                                                                                                                         | 3       |
| D4  | `"false"` in a boolean attribute, from Vue (#289): A keep HTML, B read it as false everywhere, C only for names with a dash                     | C. Those names do not exist in HTML, and no Vue setup makes them work. `disabled="false"` keeps its HTML meaning                                                                                                                                                                                                                               | 6       |
| D5  | A number cleared by Vue arrives as `0` (#281)                                                                                                   | Restore the default, as #151 did, except for the delays and `defaultSize` of `hp-resizable-panel`, where 0 is a real value: document it. For `maxSize`, 0 gives the default                                                                                                                                                                    | 6       |
| D6  | `hp-field` with a component of several boxes (#273)                                                                                             | The label names the group, and each box keeps its own name                                                                                                                                                                                                                                                                                     | 7       |
| D7  | `hp-button` and `hp-toggle` in a disabled `hp-fieldset` (#280)                                                                                  | They are disabled, as a native button is                                                                                                                                                                                                                                                                                                       | 7       |
| D8  | What `hp-select`, `hp-combobox`, `hp-pin-input` and `hp-toggle-group` send in a form (#251, #253)                                               | Select with no value: nothing. Combobox: its `value`, which is the last option chosen (typing does not change it today), and a `name` on the text input also sends the text, as HTML does. Pin input: what is written. Toggle group `multiple`: one entry per pressed toggle                                                                   | 7       |
| D9  | Typeahead in `hp-select` and `hp-tree`, which ARIA recommends                                                                                   | Yes, as a feature, after the rest of part 5                                                                                                                                                                                                                                                                                                    | 5       |
| D10 | `hp-tabs` with no `value`, or with one that matches no tab (#290)                                                                               | With no `value`, select the first enabled tab: today the panel of a disabled tab can be shown. With no match, only the tab stop moves to the first enabled tab and `value` stays, so a tab that arrives later is selected. The arrows count from the focused tab, which replaces the first criterion of #290 (it counts from the selected one) | 4, 5, 6 |
| D11 | Global name of the UMD bundle of tabs (#295): #301 left `HeadlessPrimitivestabs` on purpose, because a new name breaks who reads it             | Rename it to `HeadlessPrimitivesTabs` as a patch, as #301 did with the other five                                                                                                                                                                                                                                                              | 7       |
| D12 | `uuid` in `utils` (#297): in `devDependencies` and inside the bundle, or in `dependencies` and out of it                                        | `devDependencies`: the smallest change, and nothing changes for consumers                                                                                                                                                                                                                                                                      | 7       |
| D13 | Theme builder, export for VitePress (#298): dark mode, the two colours with no token, and tokens that share a source                            | Export the mode that the page is in, under `:root:not(.dark)` or `.dark`, and say so in the docs: with a plain `:root`, the light colours would also apply in dark mode. Derive `brand-3` and `brand-soft` from the accent. `--hp-accent` wins over the focus colour, and `--hp-bg-subtle` over `--hp-bg-muted`                                | 7       |
| D14 | Shared demo styles (#299): stop after the first three groups, and which value to keep in the second                                             | Stop there: the last 16 can stay as they are. Keep the value of the docs                                                                                                                                                                                                                                                                       | 7       |
| D15 | `Tab` in `hp-combobox` with the list open (#275): choose the option that was reached with the arrows, or only close                             | Choose it, as `hp-select` does since PR #243                                                                                                                                                                                                                                                                                                   | 2       |
| D16 | After part 2, a page can have a new package next to an old one that is not in the shared order. Keep the checks through the DOM, or remove them | Keep them, in one file marked for the next major version. Without them, a new popover closes on scroll with an old dialog open inside, and one Escape can close two layers                                                                                                                                                                     | 2       |

## What this does not promise

- It does not find every bug. It stops a fixed one from living on in a sibling.
- Nothing was tested in Firefox, Safari, with touch, a screen reader or a real input method. Part 1 adds Firefox and WebKit to the contract test. The others stay as manual checks.
