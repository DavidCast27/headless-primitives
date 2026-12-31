# Part 1 — Contract tests

One set of rules that runs on every component, in a real browser, in CI. What fails today is a list in the repository, and the rest of the plan empties it.

**Needs:** nothing. **Decisions of the owner:** none. **Closes:** #296.
**Read:** [closing-matrix.md](research/closing-matrix.md), [closing-matrix-scripts.md](research/closing-matrix-scripts.md), and "Bugs they had" and "Testing" in [prior-art.md](research/prior-art.md).

## PRs

```
1.1  1.2  1.3  1.4  1.5      at the same time
1.6 ──> 1.7 ──┬──> 1.8 ──┐
              └──> 1.9 ──┴──> 1.10
```

1.6 does not need 1.1 to 1.5, so both lines start on the first day.

### 1.1 to 1.5 `chore(deps): use the root build and test tools` (#296)

24 packages declare Vite 5, Vitest 2 and happy-dom 14, and the rest use Vite 8, Vitest 4 and happy-dom 20 from the root. Ten of the twelve layers are among the 24. `Layer` ends its listeners with an `AbortSignal`, which happy-dom 14 ignores, so its unit tests would not be true there.

| PR  | Packages                                                                                                                                  | Failing tests to look at                                                                                                                                      |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1.1 | avatar, callout, command, field, label, meter, navigation-menu, progress, resizable, separator, skeleton, toast, tooltip, visually-hidden | None                                                                                                                                                          |
| 1.2 | menubar                                                                                                                                   | 238: its setup looks for a private symbol of happy-dom                                                                                                        |
| 1.3 | dialog, alert-dialog, drawer                                                                                                              | 2 in each                                                                                                                                                     |
| 1.4 | popover, select, dropdown-menu, context-menu                                                                                              | 3, 1, 3 and 2. `context-menu` also fails `check:packages`: Vite 8 writes a class static block for `static _currentOpen`, which Safari before 16.4 cannot read |
| 1.5 | aspect-ratio, color-picker                                                                                                                | 6 and 1                                                                                                                                                       |

- Remove `vite`, `vitest`, `happy-dom` and `typescript` from the `devDependencies` of each package.
- For each failing test, find out if the old version hid a real fault. If it did, fix the component. Do not change the test only to make it pass, and say in the PR which case it was.
- All five change `pnpm-lock.yaml`. When one is merged, rebase the others and run `pnpm install` again to write it.
- The last one to be merged corrects the versions in `.agents/workflows/new-component.md:77-79`, and adds a check to `check:packages`: no package declares those four tools. It closes #296; the others say `Refs #296`.

### 1.6 `test: run a browser test in CI`

- **New workspace** `tests/browser`, private, `@headless-primitives/browser-tests`. Add `tests/*` to `pnpm-workspace.yaml`. Its script is `test:browser` and not `test`, so `pnpm test` stays fast. Root script: `"test:browser": "pnpm --filter @headless-primitives/browser-tests run test:browser"`.
- **Tool:** `@playwright/test`, Chromium only for now. It gives real keys, real press and release, several tabs, and a page that is loaded as a consumer loads it. Vitest Browser Mode was considered: its pointer API is experimental, and it runs inside an iframe, so the cases of window focus are harder. One tool is enough.
- **What it loads:** `dist/index.umd.cjs` of each package and `utils/src/base.css`, with `addScriptTag`. Each UMD file has its own copy of `utils`, so every test with two components also tests two copies.
- **Browser on a developer machine:** if the variable `HP_CHROMIUM` has a path, use it as `launchOptions.executablePath`. The owner does not want browser downloads: document it in `CONTRIBUTING.md`, and never run `playwright install` there.
- **CI:** a second job in `ci.yml`, `browser`, so that it runs next to `quality`. Install, build, `playwright install --with-deps chromium`, test. Upload the report if it fails. Measure how long it takes and write it in the PR.
- **One test:** S1 on `hp-dialog`.
- `check:packages`, lint, format and typecheck also cover the new workspace.

### 1.7 `test: check how each layer closes`

```
tests/browser/
├── playwright.config.ts
├── lib/page.ts               launch, load packages, helpers
├── subjects/layers.ts        one entry for each component
├── known-failures.ts         what fails today, and which PR fixes it
├── layers.spec.ts            rules S
├── layers-nested.spec.ts     rules N (1.8)
└── coverage.spec.ts          every package is in a list
```

```ts
export interface LayerSubject {
  name: string;
  /** The markup of the docs page. `inner` goes in the content. */
  markup(inner?: string): string;
  /** As a user does it: click, hover, right click, keyboard. */
  open(page: Page): Promise<void>;
  openFromCode(page: Page): Promise<void>;
  closeFromCode(page: Page): Promise<void>;
  isOpen(page: Page): Promise<boolean>;
  expects: {
    escape: "close" | "block";
    outsidePress: "close" | "block" | "ignore";
    tabOut: "close" | "stay" | "trap";
    pressEvent: "click" | "pointerdown"; // the menus use the second one
    scroll: "close" | "stay";
    canBeDisabled: boolean;
    contains: boolean; // another layer makes sense in it
  };
}
```

- `expects` holds only the real differences of the design. A difference that nobody decided is a failure.
- `known-failures.ts` maps a cell to the PR that fixes it: `"S4 select": "2.4"`, with one block for each PR, so that seven parallel PRs can delete lines without a conflict. A test that is in the list runs with `test.fail()`. **Playwright then fails when the test passes**, so a fix has to remove its line, and nobody can break a cell again without CI saying so.
- `coverage.spec.ts` reads the folders of `packages/vanilla`. Each one is in `subjects/layers.ts`, or in a list of packages that are not layers, with the reason. This is what makes a new component register. Parts 3, 4 and 5 add their own lists.
- Expected at the end: rules S on 12 components, and on dialog and drawer without a backdrop. 21 known failures (19 and 2).

### 1.8 `test: check nested layers`

Rules N on the 78 pairs of the matrix. The pairs that were skipped, with their reasons, go to `subjects/layers.ts`. 38 known failures.

### 1.9 `test: check the closing rules that other libraries learned`

Rules X. Only X16 and part of X17 were tried, by hand. The rest were not measured on our components: what fails goes to `known-failures.ts` with the PR of part 2 that will fix it. It can add faults to the list, and that is what it is for.

### 1.10 `test: run the contract in Firefox and WebKit`

A workflow that starts by hand and once a week, and does not block PRs. Its known failures are a separate list, for each browser. The first run is the first time that the library is tested outside Chromium: give the result to the owner before deciding what to do with it. Do not open issues.

## Rules S — one layer

| Rule |                                                                                                        |
| ---- | ------------------------------------------------------------------------------------------------------ |
| S1   | Escape closes it, with the focus where it really is after opening. alert-dialog uses the key and stays |
| S2   | Escape during a composition of an input method does not close it                                       |
| S3   | A press outside closes it. alert-dialog stays; a modal without a backdrop stays; tooltip ignores it    |
| S4   | A press on another control outside closes it, and that control keeps the focus                         |
| S5   | A press on plain text inside does not close it, and Escape works after it                              |
| S6   | `Tab` out of the last element: a modal keeps the focus, popover stays open, the rest close             |
| S7   | Escape gives the focus back to what opened it                                                          |
| S8   | Removed while open: no listener reacts, and the page can scroll                                        |
| S9   | Moved while open: one action is enough to use it again                                                 |
| S10  | `disabled` set while open closes it                                                                    |
| S11  | Opened from a button outside with a real click: it stays open                                          |
| S12  | One close event for each close                                                                         |

## Rules N — one inside another

| Rule |                                                                                                                                                                                               |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| N1   | One Escape closes only the inner one                                                                                                                                                          |
| N2   | The second Escape closes the outer one                                                                                                                                                        |
| N3   | A press inside the outer and outside the inner closes only the inner one                                                                                                                      |
| N4   | A press outside both closes the inner one, as its own rule says, and then the outer one. A modal on top protects what is under it: only the modal closes, or nothing if it is an alert-dialog |
| N5   | The outer one closes from code: no inner one stays open, and the page can scroll                                                                                                              |
| N6   | After N1, the focus is inside the outer one                                                                                                                                                   |

## Rules X — from other libraries

| Rule |                                                                                                                                                                                                                      |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| X1   | The same component from two copies of its bundle, one inside the other: one Escape closes one                                                                                                                        |
| X2   | A press on an element whose handler calls `stopPropagation()` closes the layer                                                                                                                                       |
| X3   | A press that starts inside and ends outside, or the reverse, closes nothing. The next press works                                                                                                                    |
| X4   | A press on a scrollbar closes nothing                                                                                                                                                                                |
| X5   | A press on the trigger of an open layer gives one change: closed                                                                                                                                                     |
| X6   | A press on the trigger of another layer closes the first and opens the second, also between two items of one navigation menu                                                                                         |
| X7   | The window loses the focus and gets it back: nothing closes and nothing opens                                                                                                                                        |
| X8   | An Escape that closes a layer has `defaultPrevented`. With the focus inside the layer, an Escape that the page cancelled closes nothing, except a tooltip                                                            |
| X9   | After any close or removal, `<body>` has the styles that it had                                                                                                                                                      |
| X10  | S1, S3, S5 and N1 with the components inside an open shadow root                                                                                                                                                     |
| X11  | A tap outside closes it. A scroll with the finger does not count as a tap                                                                                                                                            |
| X12  | Escape in the same task as the opening closes that layer                                                                                                                                                             |
| X13  | Two layers side by side: Escape closes the one that opened last                                                                                                                                                      |
| X14  | Three levels: three Escapes, one level each                                                                                                                                                                          |
| X15  | The page scrolls, or the window changes size: what `expects.scroll` says. With a modal open inside, the layer stays open                                                                                             |
| X16  | A native `<dialog>` opened with `showModal()` over a layer: the first Escape closes only the native one, also with the focus on `<body>`. A layer inside a native `<dialog>`: the first Escape closes only the layer |
| X17  | Opened by the page on `pointerdown`: the click that follows does not close it. A click on the text of a `<label>` outside closes it once                                                                             |
| X18  | A button outside that toggles the layer from code: one press, one change, also with a tap                                                                                                                            |

For X1, load the second bundle with its tag names replaced in the text of the file, and the same in a copy of `base.css`: `customElement()` skips a tag that is taken, so a second copy under the same tag is never used. The pairs of rules N already test two copies of `utils`.

X3, X4 and X11 say the opposite for a component with `pressEvent: "pointerdown"`: it closes when the press starts.

X4 and X11 depend on the platform and on emulated touch. If they are not reliable, leave them out and say so.

## Done when

- CI has the browser job, and it is required for a merge (a setting that the owner changes).
- `known-failures.ts` has the 59 cells of the matrix plus what 1.9 found, each with its PR.
- `AGENTS.md`, `CLAUDE.md` and `CONTRIBUTING.md` say how to register a component and how the list works. The issues of the new components point to it.
