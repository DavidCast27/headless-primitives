# Color Picker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship `@headless-primitives/color-picker`, five composable elements equivalent to a stylable `<input type="color">` panel.

**Architecture:** Pure conversion functions feed a small observable `ColorState`. A shared `ColorElement` base resolves the owner (closest picker, or itself) and is the only code that emits color events. Each primitive renders the owner's state and reports user changes to it.

**Tech Stack:** Lit 3, Light DOM, TypeScript, Vitest, happy-dom, VitePress.

**Spec:** `docs/superpowers/specs/2026-12-24-color-picker-design.md`

## Global Constraints

- Work in the `feat/color-picker` worktree. Node >= 24, pnpm only.
- Extend `HeadlessElement`; register with `@customElement` from utils; emit with `this.emit()`.
- ADR 0011: getter/setter plus `_sync()`; also call `_sync()` in `connectedCallback()` and `requestAnimationFrame`. Never use `updated()` or `willUpdate()` for state.
- Relative imports use `.js` extensions. Tests import `"./index.js"` and use type-only class imports.
- No inline `display`, `visibility` or `opacity`; no visual decisions in component code.
- No dependency on `@headless-primitives/slider` or any color library.
- Conventional Commits without attribution lines. Do not push or open a PR without the maintainer's approval.
- Code, tests and changesets in English. ADR and docs prose in Spanish, matching the existing files.

## Review Focus

1. Releasing a drag outside a surrounding `hp-popover` must not close it (Task 3).
2. Dragging to black or gray and back must keep hue and saturation (Tasks 1 and 4).
3. Moving hue on the default black must emit, although `value` stays `#000000` (Task 3).
4. A controlled consumer writing `event.detail.value` back during a drag must not lose precision (Task 2).
5. Removing a primitive mid-drag must release document listeners and emit nothing more (Task 3).

## File Structure

All under `packages/vanilla/color-picker/src/`, each source with a sibling test unless noted.

| File                                                                    | Responsibility                                                              |
| ----------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `types.ts`                                                              | Public types, no test                                                       |
| `color.ts`                                                              | Parse, format and compare colors                                            |
| `color-state.ts`                                                        | Observable channel state                                                    |
| `color-element.ts`                                                      | Owner resolution, shared properties, emission; tested through the picker    |
| `color-picker.ts`                                                       | Root and form value                                                         |
| `drag.ts`                                                               | Pointer tracking; tested through the slider                                 |
| `color-slider.ts`, `color-area.ts`, `color-swatch.ts`, `color-input.ts` | One element each                                                            |
| `index.ts`                                                              | Exports; `color-picker.js` first so the root is defined before its children |

---

### Task 1: Package and color conversion

**Files:** Create `package.json`, `tsconfig.json`, `tsconfig.build.json`, `vite.config.ts` in `packages/vanilla/color-picker/`; `src/types.ts`, `src/color.ts`, `src/color.test.ts`, `src/index.ts`.

**Produces:**

```ts
export type ColorFormat = "hex" | "rgb" | "hsl";
export type ColorChannel = "hue" | "saturation" | "brightness" | "alpha";
export interface ColorChannels {
  h: number;
  s: number;
  b: number;
  a: number;
}
export interface ColorChangeDetail {
  value: string;
  format: ColorFormat;
  channels: ColorChannels;
}
export interface ColorSelectDetail {
  value: string;
}

export const DEFAULT_CHANNELS: Readonly<ColorChannels>; // { h: 0, s: 0, b: 0, a: 1 }
export function parseColor(input: string): ColorChannels | null;
export function formatColor(c: ColorChannels, format: ColorFormat): string;
export function clampChannels(c: ColorChannels): ColorChannels;
export function channelsEqual(a: ColorChannels, b: ColorChannels): boolean;
export function preserveAchromatic(next: ColorChannels, previous: ColorChannels): ColorChannels;
```

- [ ] **Step 1: Scaffold.** Copy the four config files from `packages/vanilla/skeleton/`, changing the name to `@headless-primitives/color-picker`, the description to `Headless composable color picker primitives`, the keywords, and the library name to `HeadlessPrimitivesColorPicker`. Run `pnpm install`, then `pnpm --filter @headless-primitives/utils build`.
- [ ] **Step 2: Write failing tests.**

```ts
it.each(["#3b82f6", "#3B82F6", "rgb(59, 130, 246)", "rgb(59 130 246)", " #3b82f6 "])(
  "parses %s",
  (input) => expect(formatColor(parseColor(input)!, "hex")).toBe("#3b82f6"),
);
it.each([
  ["#f00", "#ff0000"],
  ["#f008", "#ff000088"],
  ["#ff000080", "#ff000080"],
  ["rgba(255, 0, 0, 0.5)", "#ff000080"],
  ["rgb(255 0 0 / 50%)", "#ff000080"],
  ["hsl(120, 100%, 50%)", "#00ff00"],
  ["hsl(120deg 100% 50% / 0.5)", "#00ff0080"],
  ["hsl(-240 100% 50%)", "#00ff00"],
  ["rgb(300 0 0)", "#ff0000"],
])("normalizes %s", (input, hex) => expect(formatColor(parseColor(input)!, "hex")).toBe(hex));
it.each(["", "red", "#12", "#12345", "#ggg", "rgb(1, 2)", "hsl(1 2 3 4 5)", "rgb(a b c)"])(
  "rejects %j",
  (input) => expect(parseColor(input)).toBeNull(),
);
it("formats every notation", () => {
  const c = parseColor("#3b82f6")!;
  expect(formatColor(c, "rgb")).toBe("rgb(59 130 246)");
  expect(formatColor(c, "hsl")).toBe("hsl(217 91% 60%)");
  expect(formatColor({ ...c, a: 0.5 }, "rgb")).toBe("rgb(59 130 246 / 0.5)");
  expect(formatColor({ ...c, a: 0.5 }, "hsl")).toBe("hsl(217 91% 60% / 0.5)");
});
it("uses HSB saturation", () => expect(parseColor("#ff8080")!.s).toBeCloseTo(49.8, 1));
it("treats hue 360 as 0", () =>
  expect(formatColor({ h: 360, s: 100, b: 100, a: 1 }, "hex")).toBe("#ff0000"));
it("preserves hue at gray, and hue and saturation at black", () => {
  const previous = { h: 217, s: 76, b: 96, a: 1 };
  expect(preserveAchromatic(parseColor("#808080")!, previous)).toMatchObject({ h: 217, s: 0 });
  expect(preserveAchromatic(parseColor("#000000")!, previous)).toMatchObject({
    h: 217,
    s: 76,
    b: 0,
  });
});
```

Also round-trip every combination of `[0, 1, 59, 127, 128, 254, 255]` for red, green and blue through parse and hex format, expecting identity. Assert `clampChannels({ h: 400, s: -1, b: 101, a: 2 })` equals `{ h: 360, s: 0, b: 100, a: 1 }`.

- [ ] **Step 3:** Run `pnpm -C packages/vanilla/color-picker test`. Expected: FAIL, `color.js` missing.
- [ ] **Step 4: Implement.** Out-of-range parsed values clamp, except hue, which wraps. HSL components and alpha accept percentages; alpha also accepts numbers. Rounding: RGB and HSL components to integers, alpha to two decimals in text and to 8 bits in hex. Omit alpha only when it is exactly 1.
- [ ] **Step 5:** Run tests and `pnpm -C packages/vanilla/color-picker typecheck`. Expected: PASS.
- [ ] **Step 6:** Commit `feat(color-picker): add package and color conversion (#71)`, including the lockfile.

### Task 2: State, shared element and root

**Files:** Create `src/color-state.ts`, `src/color-state.test.ts`, `src/color-element.ts`, `src/color-picker.ts`, `src/color-picker.test.ts`; modify `src/index.ts`.

**Consumes:** Task 1.

**Produces:**

```ts
export class ColorState {
  get channels(): ColorChannels; // a copy
  set(partial: Partial<ColorChannels>): boolean; // clamps; true when changed
  setFromString(value: string, format: ColorFormat): boolean;
  subscribe(listener: () => void): () => void;
  notify(): void;
}

export abstract class ColorElement extends HeadlessElement {
  value: string; // reads the owner; writes only its own state
  disabled: boolean; // own flag, reflected
  protected get owner(): ColorElement; // picker or this
  protected get isDisabled(): boolean; // own flag or picker's
  get colorState(): ColorState; // own state
  get outputFormat(): ColorFormat; // "hex" unless overridden
  applyUserChange(partial: Partial<ColorChannels>): void; // call on owner; emits hp-input
  commitUserChange(): void; // call on owner; emits hp-change
  cancelUserChange(): void; // forget the gesture, emit nothing
  protected abstract _sync(): void;
}

export class HeadlessColorPicker extends ColorElement {
  format: ColorFormat;
  name: string;
  get channels(): ColorChannels;
  setChannels(partial: Partial<ColorChannels>): void; // programmatic, no events
}
```

- [ ] **Step 1: Write failing state tests:** `set` returns `false` and does not notify for equal channels; `setFromString` ignores invalid strings, applies `preserveAchromatic`, and is a no-op for the current serialized value; unsubscribing stops notifications. Pin precision:

```ts
state.set({ h: 217.3, s: 50.4, b: 60.7 });
expect(state.setFromString(formatColor(state.channels, "hex"), "hex")).toBe(false);
expect(state.channels.h).toBe(217.3);
```

- [ ] **Step 2: Write failing picker tests:**
  - Defaults: `value` is `#000000`, `format` is `hex`, `data-hp-component` is `color-picker`.
  - The `value` attribute works both when set before connecting and when changed later. An invalid value keeps the previous color. An unknown `format` falls back to `hex`.
  - Changing `format` to `rgb` for `#ff0000` reads `rgb(255 0 0)`.
  - `value` and `setChannels` emit nothing.
  - `applyUserChange({ h: 120 })` twice emits one `hp-input`; `commitUserChange()` then emits one `hp-change` with the exact detail `{ value, format, channels }`.
  - Applying a change and reverting it before commit emits no `hp-change`; so does `cancelUserChange()` followed by commit.
  - With `name="brand"`, one `input[type=hidden]` holds the current value and `new FormData(form).get("brand")` returns it. Clearing `name` removes the input. `disabled` disables it. Reconnecting does not duplicate it.
  - Styles expose `--hp-color-value`, `--hp-color-opaque` (without alpha) and `--hp-color-hue` (a plain number).
- [ ] **Step 3:** Run tests. Expected: FAIL.
- [ ] **Step 4: Implement.** `applyUserChange` records the starting channels on the first call of a gesture. The owner is resolved with `closest("hp-color-picker")` from the parent on connect, and the subscription is released on disconnect. Changes to `disabled` or `format` on the picker call `notify()`. Mark the hidden input with `data-hp-color-picker-input`.
- [ ] **Step 5:** Run tests and typecheck. Expected: PASS.
- [ ] **Step 6:** Commit `feat(color-picker): add shared color state and root element (#71)`.

### Task 3: Color slider and drag

**Files:** Create `src/drag.ts`, `src/color-slider.ts`, `src/color-slider.test.ts`; modify `src/index.ts`.

**Consumes:** `ColorElement` from Task 2.

**Produces:**

```ts
export interface DragHandlers {
  onMove(x: number, y: number): void; // ratios 0-1 from the top left, clamped
  onEnd(): void;
}
export function startDrag(
  surface: HTMLElement,
  event: PointerEvent,
  handlers: DragHandlers,
): () => void; // cancel

export class HeadlessColorSlider extends ColorElement {
  channel: ColorChannel;
  label: string;
}
```

Structure: `[data-hp-color-slider-track]` contains `[data-hp-color-slider-thumb]`, which contains `input[type=range][data-hp-color-range]`.

- [ ] **Step 1: Write failing tests.** Mock the track's `getBoundingClientRect` as 100 by 10 at the origin.
  - Hue range is 0-360 and the other channels 0-100. The `aria-label` defaults are `Hue`, `Saturation`, `Brightness`, `Alpha`; `label` overrides. `aria-valuetext` is `217°` for hue and `50%` for the others.
  - ArrowRight/ArrowUp +1, ArrowLeft/ArrowDown -1, Shift+Arrow and PageUp/PageDown 10, Home/End limits. Each emits one `hp-input` and one `hp-change` and prevents default. A key at its limit emits nothing.
  - An alpha of 0.5 moves to 0.51 on ArrowRight.
  - Pointer down at x=50 on hue sets 180, focuses the range input and emits only `hp-input`; move to 75 gives 270; release emits one `hp-change`. `data-dragging` exists only during the drag. `pointercancel` commits.
  - Only the primary button starts a drag, and a second pointer is ignored.
  - Setting the native range value and dispatching `input` then `change` updates and commits, covering assistive technology.
  - Moving hue on default black emits `hp-input` with `value: "#000000"` and `channels.h` of 1.
  - Disabled, by itself or by its picker: the range is disabled and keys and pointers do nothing.
  - Inside a picker, a root listener receives exactly one event per action, whose `target` is the picker. The child's `value` neither seeds nor overrides the picker's. Moving the slider out restores its own value.
  - Removing the slider mid-drag: later pointer events change and emit nothing.
  - `--hp-color-x` is `50%` at hue 180.
- [ ] **Step 2: Write the failing popover regression test.** Listen for `click` on `document`. Start a drag on the track, dispatch `pointerup` on `document`, then a bubbling `click` on `document.body`: the listener is not called. A second `click` on the body calls it. A drag without a following click also lets a click in the next task through.
- [ ] **Step 3:** Run tests. Expected: FAIL.
- [ ] **Step 4: Implement.** Follow the document listener approach in `packages/vanilla/slider/src/slider.ts`, filtered by `pointerId`. On `pointerup`, install a one-shot capturing `click` listener on `window` that stops propagation when the target is outside the surface, and remove it with `setTimeout(0)`. Focus with `{ preventScroll: true }`. Key steps start from the rounded channel value.
- [ ] **Step 5:** Run tests and typecheck. Expected: PASS.
- [ ] **Step 6:** Commit `feat(color-picker): add color slider (#71)`.

### Task 4: Color area

**Files:** Create `src/color-area.ts`, `src/color-area.test.ts`; modify `src/index.ts`.

**Consumes:** `ColorElement`, `startDrag`.

**Produces:** `HeadlessColorArea extends ColorElement { saturationLabel: string; brightnessLabel: string }`, with attributes `saturation-label` and `brightness-label`.

Structure: the host is the drag surface and contains `[data-hp-color-area-thumb]` with two `input[data-hp-color-range]`, marked `data-channel="saturation"` and `data-channel="brightness"`.

- [ ] **Step 1: Write failing tests.** Mock the host rectangle as 100 by 100.
  - Labels default to `Saturation` and `Brightness`. Both inputs have `aria-valuetext` of `Saturation 50%, Brightness 60%`, using custom labels when given. The brightness input has `aria-orientation="vertical"`.
  - Pointer at (25, 10) sets `s: 25, b: 90`; positions outside clamp.
  - Dragging to y=100 and back to y=10 keeps hue and restores saturation from x. Set hue to 217 first and expect 217 after.
  - Left/Right change saturation and Up/Down brightness by 1, or 10 with Shift. Home/End change saturation by -10/+10; PageUp/PageDown brightness by +10/-10.
  - ArrowUp on the saturation input focuses the brightness input. Exactly one input has `tabindex="0"` at any time.
  - `--hp-color-x` is `25%` and `--hp-color-y` is `10%` for `s: 25, b: 90`.
  - Disabled behavior, single root emission, and an area and hue slider in one picker staying in sync.
- [ ] **Step 2:** Run tests. Expected: FAIL.
- [ ] **Step 3: Implement**, then run tests and typecheck. Expected: PASS.
- [ ] **Step 4:** Commit `feat(color-picker): add color area (#71)`.

### Task 5: Color swatch

**Files:** Create `src/color-swatch.ts`, `src/color-swatch.test.ts`; modify `src/index.ts`.

**Produces:** `HeadlessColorSwatch extends ColorElement { selectable: boolean }`. It overrides `value`: its own color when set, otherwise the picker's.

- [ ] **Step 1: Write failing tests.**
  - Default role is `img` and `aria-label` is the color string, updated with the color. A consumer `aria-label` or `aria-labelledby` is never replaced.
  - Without `value` it follows the picker; with `value` it does not.
  - Selectable in a picker: role `button`, `tabindex="0"`, `aria-pressed` and `data-state` of `true`/`on` when the 8-bit hex serialization, including alpha, matches the picker. Click, Enter and Space set the color and emit one `hp-input` and one `hp-change` from the root and no `hp-select`. Activating the current color emits nothing.
  - Space prevents scrolling; a repeated keydown does not activate again.
  - Selectable outside: no `aria-pressed` or `data-state`; activation emits only `hp-select` with `{ value }`.
  - Disabled: `aria-disabled="true"`, `tabindex="-1"`, no activation. Turning `selectable` off restores `img` and removes button attributes.
- [ ] **Step 2:** Run tests. Expected: FAIL.
- [ ] **Step 3: Implement**, then run tests and typecheck. Expected: PASS.
- [ ] **Step 4:** Commit `feat(color-picker): add color swatch (#71)`.

### Task 6: Color input

**Files:** Create `src/color-input.ts`, `src/color-input.test.ts`; modify `src/index.ts`.

**Produces:** `HeadlessColorInput extends ColorElement { format: ColorFormat | null; label: string }`. `label` defaults to `Color`.

- [ ] **Step 1: Write failing tests.**
  - Creates `input[type=text][data-hp-color-input]` with `spellcheck="false"` and `autocomplete="off"`, or adopts the consumer's child input. Reconnecting does not duplicate it.
  - `aria-label` is `Color` or `label`, and is omitted when the native input has an associated `<label>`, `aria-label` or `aria-labelledby`.
  - The format falls back from its own to the picker's to `hex`. `format="hsl"` in a hex picker shows `hsl(...)` while the root detail stays hex.
  - Typing `rgb(255 0 0)` and pressing Enter commits, rewrites the text as `#ff0000`, and emits one `hp-input` and one `hp-change`. Blur commits too. Enter followed by blur emits once.
  - Enter with unchanged text emits nothing and does not lose channel precision.
  - Invalid Enter keeps the text and sets `aria-invalid="true"`; typing clears it. Invalid blur restores the color and clears it.
  - An external color change does not overwrite text being edited, and appears after Escape.
  - Escape with a pending edit restores the text and stops propagation; without one it propagates.
  - Enter prevents implicit form submission only when there is a pending edit.
  - Disabled, by itself or by the picker, disables the native input. An adopted input that was already disabled stays disabled when the element is enabled.
- [ ] **Step 2:** Run tests. Expected: FAIL.
- [ ] **Step 3: Implement**, then run tests and typecheck. Expected: PASS.
- [ ] **Step 4:** Commit `feat(color-picker): add color input (#71)`.

### Task 7: Styles

**Files:** Modify `packages/vanilla/utils/src/base.css`, `packages/vanilla/styles/src/index.css`; create `packages/vanilla/styles/src/color-picker.css`, and changesets `.changeset/add-color-picker.md`, `utils-color-picker-css.md`, `styles-color-picker.md`.

- [ ] **Step 1: Base styles.** Block display for the picker, area, slider and input; inline-block for the swatch. Area and track are relatively positioned with `touch-action: none` and `user-select: none`. Thumbs are absolute at `left: var(--hp-color-x)`, plus `top: var(--hp-color-y)` in the area, centered with a transform. `[data-hp-color-range]` is visually hidden with the technique used for `hp-visually-hidden` and stays focusable. No colors.
- [ ] **Step 2: Optional styles.** Use existing `--hp-*` theme tokens with fallbacks.
  - Area: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, hsl(var(--hp-color-hue) 100% 50%))`.
  - Tracks by `data-channel`: hue uses stops every 60 degrees; alpha goes from transparent to `--hp-color-opaque` over a checkerboard; brightness goes from black to the full-brightness color; saturation goes from white to the pure hue.
  - Swatch: `--hp-color-value` over the same checkerboard.
  - `:focus-within` ring on thumbs, minimum 24px targets, disabled state, and `forced-color-adjust: none` on color surfaces with system-color borders in forced colors.
- [ ] **Step 3: Changesets.** All `minor`, for color-picker, utils and styles, one or two sentences each describing the addition.
- [ ] **Step 4:** Run `pnpm lint`, `pnpm build` and `pnpm check:packages`. The last one may fail only because the docs do not register the component yet; Task 8 fixes that.
- [ ] **Step 5:** Commit `feat(color-picker): add structural and optional styles (#71)`.

### Task 8: ADR, documentation and playground

**Files:**

- Create `docs/adr/0014-composable-color-picker.md`, `apps/docs/components/color-picker.md`, `apps/playground/src/demos/color-picker.demo.ts` and `.css`.
- Modify the registration files changed in commit `f1f3390`: docs `config.ts`, `LlmsTxtViewer.vue`, `register-primitives.ts` and `package.json`; playground `index.html`, `package.json` and `main.ts`; `llms.txt`; the lockfile.

- [ ] **Step 1: ADR**, in Spanish with the structure of ADR 0013: composable over monolith, owner state over event sync and Lit context, HSB over HSL, native range inputs over `role="application"`, and popover left to composition.
- [ ] **Step 2: Docs page** following ADR 0012 and an existing v2 page. Cover the composed panel, the popover composition, standalone primitives, a swatch palette, form usage, and the full property, event, CSS variable, data attribute and keyboard tables. State that gradients come from the styles package.
- [ ] **Step 3: Playground demo** with an inline panel including alpha, the same panel inside `hp-popover` opened by a button showing the current swatch, and an output of the last `hp-change`.
- [ ] **Step 4: Register** the component everywhere listed, in alphabetical position, and run `pnpm install`.
- [ ] **Step 5: Verify.** Run `pnpm format`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm check:packages` and `pnpm --filter @headless-primitives/docs run docs:build`. Expected: all pass, and formatting changes only files from this branch.
- [ ] **Step 6: Check the playground in a real browser.** Drag the area and both sliders; release a popover drag outside the panel and confirm it stays open; press Escape with and without a pending text edit; complete the flow by keyboard; confirm hue survives black; emulate touch and forced colors. Record anything that could not be checked.
- [ ] **Step 7:** Commit `docs(color-picker): add ADR, documentation and playground demo (#71)`.
