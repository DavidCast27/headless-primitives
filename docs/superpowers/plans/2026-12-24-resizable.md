# Resizable Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship `@headless-primitives/resizable`, a headless group of panels resized by dragging handles or with the keyboard.

**Architecture:** All size math lives in a pure module (`layout.ts`) with no DOM access. `hp-resizable` owns the layout and events; panels hold configuration and handles forward input to the root through an internal `ResizeHost` interface. The root writes `--hp-resizable-size` on each panel and flexbox does the rest.

**Tech Stack:** Lit 3, TypeScript, Vitest + happy-dom, Vite, VitePress, pnpm, Oxlint, Oxfmt.

**Spec:** `docs/superpowers/specs/2026-12-24-resizable-design.md`

## Global Constraints

- Work only in the worktree `.claude/worktrees/resizable`, branch `feat/resizable`. Node >= 24, pnpm.
- Extend `HeadlessElement`, register with `@customElement` from utils, emit with `this.emit("name")` (no `hp-` prefix).
- Getter/setter plus `_sync()`; never `updated()` or `willUpdate()`. Sync on connect and again in `requestAnimationFrame`. Never `Promise.resolve().then()`.
- Never set inline `display`, `visibility` or `opacity`. Setting the custom property inline is fine.
- Relative imports in `src` end in `.js`.
- Code, comments and tests in English. Docs page and playground copy in Spanish, like their neighbors.
- Sizes are stored unrounded, add up to 100, and are rounded to 4 decimals in `sizes` and events.
- Conventional commits, with no `Co-Authored-By` or AI attribution.

## Review Focus

- `defaultSize`, `minSize` or `sizes` assigned as JavaScript properties, as Vue and React 19 do, must behave exactly like attributes (Task 2).
- Keys pressed in an input inside a panel, or in a control inside a handle, must not resize (Task 3).
- A second finger on another handle during a drag must not hijack or end the first drag (Task 4).
- A group with no rendered size, such as one in a closed tab, must never produce `NaN` sizes (Task 4).
- Invalid limits (`abc`, negative, above 100, `min-size` above `max-size`) must still give a usable layout (Task 1).

## File Structure

| File in `packages/vanilla/resizable/`                                   | Responsibility                                           |
| ----------------------------------------------------------------------- | -------------------------------------------------------- |
| `src/layout.ts`                                                         | Pure size rules. Not exported from the package           |
| `src/types.ts`                                                          | Public types: `ResizableOrientation`, `ResizeDetail`     |
| `src/host.ts`                                                           | Internal `ResizeHost` interface; avoids circular imports |
| `src/resizable-panel.ts`, `src/resizable-handle.ts`, `src/resizable.ts` | One element each                                         |
| `src/index.ts`                                                          | Re-exports, in the order panel, handle, root, types      |
| `src/layout.test.ts`, `src/resizable.test.ts`                           | Tests                                                    |

---

### Task 1: Package and size rules

**Files:**

- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `tsconfig.build.json`, `src/layout.ts`, `src/types.ts`, `src/index.ts` in `packages/vanilla/resizable/`
- Test: `packages/vanilla/resizable/src/layout.test.ts`

**Interfaces — Produces:**

```ts
// types.ts
export type ResizableOrientation = "horizontal" | "vertical";
export interface ResizeDetail {
  sizes: number[];
}

// layout.ts
export interface PanelConfig {
  min: number;
  max: number;
  collapsedSize: number | null; // null: the panel cannot collapse
  defaultSize: number | null;
}
export interface PanelLayout {
  size: number;
  collapsed: boolean;
  restore: number | null; // last expanded size
}
export interface Pair {
  prev: PanelLayout;
  next: PanelLayout;
  prevConfig: PanelConfig;
  nextConfig: PanelConfig;
}
export type PairResult = [PanelLayout, PanelLayout] | null; // null: nothing changes

export function createConfig(raw: {
  minSize: number;
  maxSize: number;
  collapsible: boolean;
  collapsedSize: number;
  defaultSize: number | null;
}): PanelConfig;
export function initialLayout(configs: PanelConfig[]): PanelLayout[];
export function requestLayout(sizes: number[], configs: PanelConfig[]): PanelLayout[];
export function joinLayout(known: (PanelLayout | null)[], configs: PanelConfig[]): PanelLayout[]; // null: new panel
export function fitLayout(layout: PanelLayout[], configs: PanelConfig[]): PanelLayout[];
export function dragPair(start: Pair, target: number): PairResult; // target: wanted size of prev
export function stepPair(pair: Pair, delta: number): PairResult; // delta: signed change of prev
export function edgePair(pair: Pair, edge: "min" | "max"): PairResult;
export function togglePair(pair: Pair): PairResult;
export function pairRange(pair: Pair): { min: number; max: number };
```

- [ ] **Step 1: Scaffold the package.** Copy the four config files from `packages/vanilla/skeleton`, changing the name to `@headless-primitives/resizable`, the UMD name to `HeadlessPrimitivesResizable`, the description to `Headless resizable panels primitive`, and the keywords to match. `index.ts` exports only `types.js` for now. Run `pnpm install`.

- [ ] **Step 2: Write the failing tests.** Use `cfg(o)` = `createConfig({ minSize: 0, maxSize: 100, collapsible: false, collapsedSize: 0, defaultSize: null, ...o })` and `sizes(l)` = sizes rounded to 4 decimals. One `it` per row, named after the behavior.

`createConfig`:

| Input                                            | Expected             |
| ------------------------------------------------ | -------------------- |
| `minSize: NaN`, `maxSize: NaN`                   | `min 0`, `max 100`   |
| `minSize: -5`, `maxSize: 140`                    | `min 0`, `max 100`   |
| `minSize: 60`, `maxSize: 40`                     | `min 60`, `max 60`   |
| `collapsible`, `minSize: 15`, `collapsedSize: 5` | `collapsedSize 5`    |
| `collapsible`, `minSize: 5`, `collapsedSize: 5`  | `collapsedSize null` |
| `defaultSize: NaN`                               | `defaultSize null`   |

Whole layouts:

| Call                                                       | Expected sizes                     |
| ---------------------------------------------------------- | ---------------------------------- |
| `initialLayout`, defaults `25, –, –`                       | `25, 37.5, 37.5`                   |
| `initialLayout`, defaults `50, 50, 100`                    | `25, 25, 50`                       |
| `initialLayout([])`                                        | `[]`                               |
| `initialLayout`, one panel with `max 40`                   | `100`                              |
| `requestLayout([10, 90])`, first `min 20`                  | `20, 80`                           |
| `requestLayout([50, 50])`, first `max 30`                  | `30, 70`                           |
| `requestLayout([50, 50])`, both `min 60`                   | `50, 50`                           |
| `requestLayout([5, 95])`, first `min 20`, collapsible to 0 | `0, 100`, first collapsed          |
| `requestLayout([12, 88])`, same configs                    | `20, 80`, none collapsed           |
| `requestLayout([0, 0])`                                    | `50, 50`                           |
| `joinLayout([50, 50, null])`, new default `20`             | `40, 40, 20`                       |
| `joinLayout([50, 50, null])`, no default                   | `33.3333` each                     |
| `joinLayout([5 collapsed, 95, null])`, new default `20`    | `5, 75, 20`, first still collapsed |
| `fitLayout([25, 25])`                                      | `50, 50`                           |
| `fitLayout([0 collapsed, 0 collapsed])`                    | `0, 100`, only the first collapsed |

Pairs, with `A` = `min 15`, collapsible to 0, and `B` = `min 30`, starting at `25 / 75`:

| Call                                                                           | Expected                               |
| ------------------------------------------------------------------------------ | -------------------------------------- |
| `dragPair` to `40` / `10` / `90`                                               | `40, 60` / `15, 85` / `70, 30`         |
| `dragPair` to `5`                                                              | `0, 100`, prev collapsed, `restore` 25 |
| `dragPair` to `5`, `B` with `max 80`                                           | `20, 80`, none collapsed               |
| `dragPair` to `25`                                                             | `null`                                 |
| `dragPair` to `10` from `0 collapsed / 100`                                    | `15, 85`, none collapsed               |
| `stepPair` `-1` / `+10`                                                        | `24, 76` / `35, 65`                    |
| `stepPair` `-1` from `15 / 85`                                                 | `null`                                 |
| `stepPair` `+1` / `-1` from `0 collapsed / 100`                                | `15, 85` / `null`                      |
| `edgePair` `min` / `max`                                                       | `15, 85` / `70, 30`                    |
| `togglePair`, then `togglePair` again                                          | `0, 100`, then `25, 75`                |
| `togglePair` from `0 collapsed / 100`, no `restore`, default `35` / no default | `35, 65` / `15, 85`                    |
| `togglePair`, only next collapsible (`min 30` to 0)                            | `100, 0`, next collapsed               |
| `togglePair`, neither collapsible                                              | `null`                                 |
| `pairRange`                                                                    | `{ min: 0, max: 70 }`                  |
| `pairRange`, `B` with `max 80`                                                 | `{ min: 20, max: 70 }`                 |

- [ ] **Step 3: Run `pnpm -C packages/vanilla/resizable run test`.** Expected: FAIL, `./layout.js` not found.

- [ ] **Step 4: Implement `layout.ts`.** Every function returns new objects. The rules that the tests do not fully determine:
  - **Fitting:** collapsed panels stay at `collapsedSize`. The rest is distributed with the CSS flexbox freeze loop: scale the unfrozen panels proportionally to the free space, clamp them, and add up the clamping differences. If the sum is positive freeze those clamped to `min`, if negative those clamped to `max`, if zero stop. Panels whose sizes are all 0 scale as equals. If the result does not add up to 100, scale the expanded panels proportionally and ignore the limits.
  - **Joining:** give new panels their default or `100 / n`, scale the known expanded panels to the remaining space, then fit.
  - **Requested sizes** (`initialLayout`, `requestLayout`, new panels): below the midpoint between `collapsedSize` and `min` means collapsed.
  - **Pairs:** the total of the pair never changes. The expanded range of prev is `[max(prev.min, total - next.max), min(prev.max, total - next.min)]`; when it is empty, only collapsing is possible. A panel collapses only if the other one ends within its limits. When a drag could collapse both, prev wins.
  - **`stepPair`:** if the growing panel is collapsed it goes to its `min`; if the shrinking panel is collapsed, or already at its limit, return `null`.
  - **`restore`:** collapsing stores the size at the start of the operation; a panel that was already collapsed keeps its value. Restoring uses `restore`, then `defaultSize` if it is at least `min`, then `min`, clamped to the expanded range.
  - **`pairRange`:** the expanded range, extended to each collapsed position that is reachable, and always containing the current size.

- [ ] **Step 5: Run the tests again.** Expected: PASS.

- [ ] **Step 6: Commit** `feat(resizable): add package and size rules (#65)`, including `pnpm-lock.yaml`.

---

### Task 2: Elements, layout and ARIA

**Files:**

- Create: `src/host.ts`, `src/resizable-panel.ts`, `src/resizable-handle.ts`, `src/resizable.ts`
- Modify: `src/index.ts`
- Test: `src/resizable.test.ts`

**Interfaces**

- Consumes: Task 1.
- Produces:

```ts
// host.ts (internal)
export type HandleAction =
  | { type: "step"; delta: number } // signed change of the previous panel
  | { type: "edge"; edge: "min" | "max" }
  | { type: "toggle" };
export interface ResizeHost extends HTMLElement {
  orientation: ResizableOrientation;
  refresh(): void; // a child connected or its configuration changed
}

// Elements
HeadlessResizable; // hp-resizable: orientation, sizes
HeadlessResizablePanel; // hp-resizable-panel: defaultSize, minSize, maxSize, collapsible, collapsedSize; get config(): PanelConfig
HeadlessResizableHandle; // hp-resizable-handle: disabled
```

- [ ] **Step 1: Write the failing tests.** Helper `mount(html)` sets `document.body.innerHTML` and returns the root; clean up after each test. Base markup: panel A (`default-size="25" min-size="15" collapsible`), handle, panel B (`min-size="30"`).

| Test                                   | Assertion                                                                                                                                               |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| applies default sizes                  | `root.sizes` equals `[25, 75]`; A's `--hp-resizable-size` is `"25"`                                                                                     |
| rounds public sizes                    | three plain panels give `[33.3333, 33.3333, 33.3333]`                                                                                                   |
| returns a copy                         | mutating `root.sizes` does not change the next read                                                                                                     |
| exposes the separator                  | handle has `role="separator"`, `tabindex="0"`, `aria-valuenow="25"`, `aria-valuemin="0"`, `aria-valuemax="70"`, and `aria-controls` with both panel ids |
| describes the bar orientation          | handle `aria-orientation` is `vertical`, then `horizontal` after `orientation="vertical"`; `data-orientation` on all three elements is the group's      |
| falls back for a bad orientation       | `orientation="diagonal"` gives `data-orientation="horizontal"`                                                                                          |
| keeps consumer ids and labels          | existing `id`, `aria-label` and `aria-labelledby` are untouched; without a name, `aria-label` is `Resize`                                               |
| fits written sizes silently            | `sizes = [10, 90]` gives `[15, 85]`, with no `hp-resize` or `hp-resize-end`                                                                             |
| collapses through sizes                | `sizes = [0, 100]` gives A `data-state="collapsed"` and `data-empty`; B `data-state="expanded"`                                                         |
| marks any empty panel                  | a non-collapsible panel written to 0 has `data-empty` and `data-state="expanded"`                                                                       |
| ignores bad arrays                     | `[NaN, 100]`, `[-1, 101]` keep `[25, 75]`                                                                                                               |
| ignores the current value              | after three equal panels, `sizes = sizes` keeps the stored values unrounded (their custom properties do not change)                                     |
| holds early sizes                      | on an empty root, `sizes = [40, 60]`, then append panel, handle, panel: `[40, 60]`                                                                      |
| treats properties like attributes      | panels built with `createElement` and `defaultSize = 30`, `minSize = 20`, set before and after append, give the same result as attributes               |
| lays out panels rendered one at a time | appending defaults 25, 50, 25 separately gives `[25, 50, 25]`                                                                                           |
| adds after the first write             | after `sizes = [50, 50]`, appending a `default-size="20"` panel gives `[40, 40, 20]`                                                                    |
| removes a panel                        | after `sizes = [25, 25, 50]`, removing the last and waiting a macrotask gives `[50, 50]`                                                                |
| reorders                               | after `sizes = [40, 60]`, moving B before A gives `[60, 40]`                                                                                            |
| refits on limit change                 | `min-size="50"` on A gives `[50, 50]`                                                                                                                   |
| disables the handle                    | `disabled` removes `tabindex`, sets `aria-disabled="true"` and `data-disabled`                                                                          |
| handles without two panels             | a trailing handle is treated as disabled                                                                                                                |
| isolates nested groups                 | an inner group in B leaves the outer `sizes` with length 2, and writing the inner `sizes` does not change the outer                                     |
| counts hidden panels                   | `hidden` on A keeps `[25, 75]`                                                                                                                          |
| survives reconnection                  | sizes stay after removing and appending the root                                                                                                        |

- [ ] **Step 2: Run the tests.** Expected: FAIL, `hp-resizable` is not registered.

- [ ] **Step 3: Implement the elements.**
  - Declare every public property with `@property`; `sizes` uses `attribute: false`. Lit then recovers properties assigned before upgrade.
  - Match direct children by `localName`. Children keep their parent in `_host` only when it is an `hp-resizable`, and call `_host.refresh?.()` on connect and on configuration changes; the root may not be upgraded yet.
  - The root stores a `Map<HeadlessResizablePanel, PanelLayout>`. `refresh()` compares it with the current children, which makes additions synchronous. A `MutationObserver` with `childList` on the root also calls it, which covers removals. A moved panel is already in the map, so it keeps its size.
  - An `_initial` flag starts true: while it holds, `refresh()` uses `initialLayout`. An applied `sizes` write or a user resize clears it. Afterwards use `joinLayout` when there are new panels, otherwise `fitLayout`.
  - Pending `sizes` are applied inside `refresh()` when the panel count matches.
  - Disconnect the observer with the root and observe again on connect.

- [ ] **Step 4: Run the tests and `pnpm -C packages/vanilla/resizable run typecheck`** (build utils first with `pnpm -C packages/vanilla/utils run build`). Expected: PASS.

- [ ] **Step 5: Commit** `feat(resizable): add elements with sizes and ARIA (#65)`.

---

### Task 3: Keyboard and events

**Files:**

- Modify: `src/host.ts`, `src/resizable.ts`, `src/resizable-handle.ts`
- Test: `src/resizable.test.ts`

**Interfaces**

- Consumes: `HandleAction`, `stepPair`, `edgePair`, `togglePair`.
- Produces: `ResizeHost.act(handle: HTMLElement, action: HandleAction): void`; events `hp-resize` and `hp-resize-end` with `ResizeDetail`, emitted by the root.

- [ ] **Step 1: Write the failing tests.** Same base markup, starting at `[25, 75]`; helper `press(handle, key, init?)` dispatches a cancelable, bubbling `keydown`.

| Test                          | Assertion                                                                                                               |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| moves with arrows             | `ArrowRight` gives `[26, 74]`, `ArrowLeft` gives `[24, 76]`, with Shift `[35, 65]` and `[15, 85]`                       |
| uses only its own axis        | `ArrowDown` in a horizontal group changes nothing and is not default-prevented; in a vertical group it gives `[26, 74]` |
| mirrors right-to-left         | with `root.style.direction = "rtl"`, `ArrowRight` gives `[24, 76]`; vertical groups are unaffected                      |
| jumps to the limits           | `Home` gives `[15, 85]`, `End` gives `[70, 30]`                                                                         |
| collapses and restores        | `Enter` gives `[0, 100]`, again `[25, 75]`                                                                              |
| emits once per key            | one `hp-resize`, then one `hp-resize-end`, both with `{ sizes: [26, 74] }` and the root as target                       |
| stays silent without a change | `ArrowLeft` at `[15, 85]` emits nothing but is default-prevented                                                        |
| ignores foreign keys          | keydown from an `<input>` in a panel and from a `<button>` in the handle change nothing                                 |
| ignores modifiers             | `ArrowRight` with Ctrl, Alt or Meta changes nothing                                                                     |
| respects disabled             | a disabled handle changes nothing                                                                                       |
| updates ARIA                  | after `ArrowRight`, `aria-valuenow` is `26`                                                                             |
| only the inner group reacts   | a key on a nested handle leaves the outer `sizes` unchanged; the event target is the inner root                         |

- [ ] **Step 2: Run the tests.** Expected: FAIL on every new keyboard test that expects a change.

- [ ] **Step 3: Implement.** The handle translates keys to a `HandleAction` only when `event.target === this`, and reads the direction from `getComputedStyle(host).direction`. The root applies the state first and emits after it.

- [ ] **Step 4: Run the tests.** Expected: PASS.

- [ ] **Step 5: Commit** `feat(resizable): add keyboard support and events (#65)`.

---

### Task 4: Pointer dragging

**Files:**

- Modify: `src/host.ts`, `src/resizable.ts`, `src/resizable-handle.ts`
- Test: `src/resizable.test.ts`

**Interfaces — Produces:**

```ts
// added to ResizeHost
startDrag(handle: HTMLElement, event: PointerEvent): boolean; // false: the drag did not start
moveDrag(event: PointerEvent): void;
endDrag(): void;
```

- [ ] **Step 1: Write the failing tests.** Mock `getBoundingClientRect` on the panels as 250 and 750 px wide, so 10 px is 1%.

| Test                                                   | Assertion                                                                                                |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| drags                                                  | down at 250, move to 300 gives `[30, 70]`; `hp-resize` fires per change, `hp-resize-end` once on release |
| measures from the start                                | move to 300, then back to 250 gives `[25, 75]`, and release emits no `hp-resize-end`                     |
| snaps to collapsed                                     | move by -200 px gives `[0, 100]`; moving back to -150 px gives `[15, 85]`                                |
| mirrors right-to-left                                  | with `direction: rtl`, +50 px gives `[20, 80]`                                                           |
| drags vertically                                       | uses `clientY` and heights                                                                               |
| starts only with the primary button                    | `button: 2` does nothing                                                                                 |
| focuses and marks                                      | on down the handle has focus and `data-dragging`, as does the root; both are removed on release          |
| keeps the first drag                                   | a second `pointerdown` with another `pointerId`, and its move and release, are ignored                   |
| ends on `pointercancel`, `disabled` and handle removal | each keeps the size, removes `data-dragging` and emits one `hp-resize-end`                               |
| ends silently with the root                            | removing the root emits nothing                                                                          |
| continues after a write                                | during a drag at 300, `sizes = [50, 50]`, then moving to 310 gives `[51, 49]`                            |
| tolerates controlled usage                             | writing `event.detail.sizes` back on each `hp-resize` gives the same result as not writing               |
| ends when its panel is removed                         | later moves change nothing                                                                               |
| never yields NaN                                       | with 0 px panels, moving keeps `[25, 75]`                                                                |

- [ ] **Step 2: Run the tests.** Expected: FAIL on the drag tests.

- [ ] **Step 3: Implement.**
  - Listen on the handle and call `setPointerCapture`, tolerating environments where it is missing or throws. Ignore events whose `pointerId` is not the active one.
  - The root keeps the pair, its sizes at the origin, the origin and last pointer positions, and the sizes when the drag began. Each move calls `dragPair` from the origin with `origin size + delta * 100 / sum of panel sizes in px`; when the result is `null`, return the pair to its origin sizes.
  - Any layout change from outside the drag moves the origin to the current sizes and last pointer position.
  - The handle keeps its host reference until after `endDrag()` in `disconnectedCallback`. The root stays silent when it is itself disconnected.

- [ ] **Step 4: Run tests and typecheck.** Expected: PASS.

- [ ] **Step 5: Commit** `feat(resizable): add pointer dragging (#65)`.

---

### Task 5: Styles

**Files:**

- Modify: `packages/vanilla/utils/src/base.css` (new section after Skeleton), `packages/vanilla/styles/src/index.css`, `packages/vanilla/styles/package.json`
- Create: `packages/vanilla/styles/src/resizable.css`, `.changeset/add-resizable.md`, `.changeset/utils-resizable-css.md`, `.changeset/styles-resizable-css.md`

- [ ] **Step 1: Add the structural CSS** to `base.css`:

```css
/* --- Resizable --- */
hp-resizable {
  display: flex;
  width: 100%;
  height: 100%;
}
hp-resizable[orientation="vertical"]:not(:defined),
hp-resizable[data-orientation="vertical"] {
  flex-direction: column;
}
hp-resizable-panel {
  display: block;
  flex: var(--hp-resizable-size, 1) 1 0;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}
hp-resizable-panel[data-empty] {
  visibility: hidden;
}
hp-resizable-handle {
  display: block;
  flex: none;
  touch-action: none;
  user-select: none;
  cursor: col-resize;
}
hp-resizable-handle[data-orientation="vertical"] {
  cursor: row-resize;
}
hp-resizable-handle[data-disabled] {
  cursor: default;
}
hp-resizable[data-dragging] {
  user-select: none;
}
hp-resizable[hidden],
hp-resizable-panel[hidden],
hp-resizable-handle[hidden] {
  display: none;
}
```

- [ ] **Step 2: Write `resizable.css`** following the header and token conventions of `slider.css`: `--hp-resizable-handle-size` (default 1px line) and `--hp-resizable-handle-hit-area` (default 12px, a `::before` centered over the line), hover and `data-dragging` color, `:focus-visible` ring that `overflow: hidden` does not clip, disabled state, and `@media (forced-colors: active)`. Import it in `index.css` and export `./resizable.css`.

- [ ] **Step 3: Write the changesets**, all `minor`, in the style of the skeleton ones: the new package, the `base.css` rules, and the new stylesheet.

- [ ] **Step 4: Run `pnpm lint && pnpm format:check && pnpm -C packages/vanilla/utils run test`.** Expected: PASS.

- [ ] **Step 5: Commit** `feat(styles): add resizable styles (#65)`.

---

### Task 6: Playground demo and browser check

**Files:**

- Create: `apps/playground/src/demos/resizable.demo.ts`, `apps/playground/src/demos/resizable.css`
- Modify: `apps/playground/package.json`, `apps/playground/index.html`, `apps/playground/src/main.ts` (import, demo import and map entry, next to `skeleton`)

- [ ] **Step 1: Write the demo** with five sections: horizontal with a collapsible sidebar and live sizes, vertical with a fixed height, nested groups, a disabled handle, and right-to-left. Include an `iframe` with `srcdoc` in one panel.

- [ ] **Step 2: Run `pnpm install`, then `pnpm run dev`, and check in a real browser:** the bar follows the pointer exactly, also over the iframe and in right-to-left; touch emulation drags without scrolling; Tab skips the content of a panel at 0; the nested group does not move the outer one; the focus ring is fully visible. Fix what fails and add a unit test whenever happy-dom can express it.

- [ ] **Step 3: Commit** `feat(playground): add resizable demo (#65)`.

---

### Task 7: Documentation and final checks

**Files:**

- Create: `apps/docs/components/resizable.md`
- Modify: `apps/docs/package.json`, `apps/docs/.vitepress/config.ts`, `apps/docs/.vitepress/theme/register-primitives.ts`, `apps/docs/.vitepress/theme/components/LlmsTxtViewer.vue`, `llms.txt` (next to `skeleton` in each)

- [ ] **Step 1: Write the page** with the Premium v2 template (ADR 0012), using `skeleton.md` as the current reference. Beyond the template it must cover: the persistence recipe below, a nested example with the `event.target === event.currentTarget` check, a vertical example that states the height requirement, padding on an inner element, inline `--hp-resizable-size` for server-rendered HTML, `hidden` versus collapsing, descriptive handle labels, and the keyboard table from the spec.

```js
const group = document.querySelector("hp-resizable");
const saved = localStorage.getItem("layout");
if (saved) group.sizes = JSON.parse(saved);
group.addEventListener("hp-resize-end", (event) => {
  if (event.target !== event.currentTarget) return;
  localStorage.setItem("layout", JSON.stringify(event.detail.sizes));
});
```

- [ ] **Step 2: Run `pnpm install`, then `pnpm build && pnpm check:packages && pnpm typecheck && pnpm test && pnpm lint && pnpm format:check`.** Expected: all PASS, including the docs build.

- [ ] **Step 3: Open the page with `pnpm run docs:dev`** and confirm that the demos resize, the persistence example survives a reload, and the console has no errors.

- [ ] **Step 4: Commit** `docs(resizable): add documentation page (#65)`.
