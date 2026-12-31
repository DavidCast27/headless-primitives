# Part 0 — Bugs that do not wait

Five faults with their own cause. The shared classes would not fix them, or would fix them much later. All five are independent: start them at the same time, from `main`.

**Needs:** nothing. **Decisions of the owner:** the ones of #264 and #268, below. None for 0.1, 0.4 and 0.5.

**0.1, 0.2 and 0.3 were started on 2026-12-30 in another session**, before this plan was merged, so their PRs may not have the `Plan:` line. Look for the PRs of #265, #264 and #268 first. If they exist, only 0.4 and 0.5 are left to start. If they do not, #264 has one question for the owner (is a control in the first legend left enabled, as in HTML?) and #268 has three (does the rotation start again when the focus leaves? does reduced motion also stop `start()`? is there a part for a pause button?). Ask them before 0.2 and 0.3.

| PR  | What                                                                            | Issue |
| --- | ------------------------------------------------------------------------------- | ----- |
| 0.1 | `hp-toggle-group`: clearing `value` throws and unmounts a React app             | #265  |
| 0.2 | `hp-fieldset`: one that starts disabled never enables its native controls again | #264  |
| 0.3 | `hp-carousel`: autoplay does not pause, and ignores `prefers-reduced-motion`    | #268  |
| 0.4 | `hp-tree`: the keyboard does not work in nested items                           | none  |
| 0.5 | `hp-stepper`: arrows typed in a field of a panel change the step                | none  |

## 0.1 `fix(toggle-group): accept a cleared or text value`

- **File:** `packages/vanilla/toggle-group/src/toggle-group.ts`, setter of `value` and `_syncToggles()`.
- **Do:** turn what arrives into an array in the setter: `null` and `undefined` give an empty one, text is split by commas as the attribute is, a number becomes text.
- **Watch:** `value="10"` set as a property presses the toggles `1` and `10` today, because `includes` runs on text.
- **Test:** every case of the issue, and a React 19 app that sets the value to `undefined` and stays mounted.
- **Also:** #265 asks that the guard test (`utils/src/reactive-properties.test.ts`) covers accessors that Lit does not know. If this PR leaves it for 6.2, it says `Refs #265`.
- **Not here:** declaring `value` with `@property` is 6.3 (#288).

## 0.2 `fix(fieldset): enable again only what the fieldset disabled`

- **File:** `packages/vanilla/fieldset/src/fieldset.ts`, `_sync()`.
- **Do:** keep, once for each control and shared by all fieldsets, whether the author disabled it. A control is disabled while the author says so or any `hp-fieldset` around it is disabled. Today a second run finds the `disabled` written by the first and takes it for the author's. A mark for each fieldset is not enough: with two nested ones, the second takes the work of the first for the author's.
- **Test:** starts disabled and is enabled; the setter runs twice with the same value; nested fieldsets; a control that the author disabled stays so; a control added, or moved in or out, while it is disabled.
- **Not here:** `hp-button`, `hp-toggle`, `hp-slider` and `hp-select` inside it (#280, part 7).

## 0.3 `fix(carousel): pause the autoplay on hover, focus and reduced motion`

- **File:** `packages/vanilla/carousel/src/carousel.ts`, `start()`.
- **Do:** pause while the pointer or the focus is inside, and do not start with `prefers-reduced-motion: reduce`. Resume when both have left. A stop asked for by the page is not undone by the pointer leaving. The criteria of the issue rule.
- **Test:** real mouse and keyboard in Chromium, with `emulateMedia({ reducedMotion: "reduce" })`.

## 0.4 `fix(tree): make the keyboard work in nested items`

No issue. Reproduced twice in Chromium on `581bd5ba`: with `docs > a, b, c`, ArrowDown stays on `a` however many times it is pressed, and Enter on `a` selects and closes `docs`. The docs promise full keyboard navigation.

- **File:** `packages/vanilla/tree/src/tree-item.ts`. Every item listens to `keydown` (line 98) and the key bubbles, so each parent acts too. The `click` handler already has the check that is missing (lines 91-92).
- **Do:** only the item that is closest to the target handles the key. The keys that move have to work on a disabled item too: `tree-item.ts:99` returns early there, and the focus can land on one, so today only the parent that also handles the key gets it out. Enter, Space and opening do nothing on a disabled item.
- **Test:** three levels, all keys of `docs/components/tree.md`, sent to the element that has the focus. The tests of today only send ArrowUp and ArrowDown from items of the first level.

## 0.5 `fix(stepper): leave the keys of a panel to the panel`

No issue. ArrowRight, Home and End typed in an `<input>` inside a panel change the step.

- **File:** `packages/vanilla/stepper/src/stepper.ts:247`. The listener is on the root and does not look at the target.
- **Do:** handle keys only from a trigger of this stepper. Keys from a stepper inside a panel are also left alone.
- **Test:** an input, a textarea and a stepper inside a panel; the triggers work as before.

## Done when

The five PRs are merged, #264, #265 and #268 are closed, and the steps of the five faults were run again on `main`.
