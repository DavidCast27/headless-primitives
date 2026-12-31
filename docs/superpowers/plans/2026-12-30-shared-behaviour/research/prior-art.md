# Prior art: closing layers (Escape, press outside, focus leaving, nesting, focus return)

Read on 2026-12-30. Nothing here was run in a browser: every claim comes from source, specs, docs, compatibility data or issue trackers.

Marks on each claim:

- **[source]** read in the code of the project, at the commit listed below
- **[spec]** read in the spec text
- **[data]** compatibility or package data
- **[docs]** documentation or release notes
- **[issue]** issue or PR text
- **[infer]** my conclusion, not stated by the source

| Project                   | Commit read                                                                                                          | Published version (npm date)                                          |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Radix Primitives          | [`c86dc05`](https://github.com/radix-ui/primitives/tree/c86dc05ec93f24ef1a1475d551124abd7335365a) (2026-12-28)       | `@radix-ui/react-dismissable-layer` 1.3.1 (2026-12-27)                |
| Zag.js                    | [`c778139`](https://github.com/chakra-ui/zag/tree/c7781390c1d7899ca17bb0d0f1b412876192c4cb) (2026-12-29)             | `@zag-js/dismissable`, `@zag-js/interact-outside` 1.50.0 (2026-12-28) |
| Floating UI               | [`267c995`](https://github.com/floating-ui/floating-ui/tree/267c995f139f2beabf9d38a2e3c5fa2f02ddaddd) (2026-12-27)   | `@floating-ui/react` 0.27.20 (2026-07-11)                             |
| Base UI                   | [`58cffea`](https://github.com/mui/base-ui/tree/58cffeacf57c9fbb53f8c4a5a1f684ded3f49dd4) (2026-12-30)               | `@base-ui/react` 1.10.0 (2026-12-18)                                  |
| React Aria                | [`5b5b089`](https://github.com/adobe/react-spectrum/tree/5b5b089cd856dbf76a2b893fb75a588fb381838c) (2026-12-22)      | `react-aria` 3.54.0 (2026-12-02)                                      |
| Headless UI               | [`eea57cf`](https://github.com/tailwindlabs/headlessui/tree/eea57cf46fd6767ed1059012f7073b88eb159fba) (2026-04-13)   | `@headlessui/react` 2.2.10 (2026-04-07)                               |
| Web Awesome (ex Shoelace) | [`605f941`](https://github.com/shoelace-style/webawesome/tree/605f941bf8d705fa160bd688c0ce86575c88fec9) (2026-12-16) | `@awesome.me/webawesome` 3.16.0 (2026-12-09)                          |
| Fluent UI web components  | [`95441fe`](https://github.com/microsoft/fluentui/tree/95441fe3a9da5aab6a6bdf21a4418885a20d8818) (2026-12-29)        | `@fluentui/web-components` 3.3.0 (2026-12-21)                         |

`@floating-ui/react` is [no longer maintained](https://raw.githubusercontent.com/floating-ui/floating-ui/master/packages/react/README.md) [docs, 2026-12-30]. The positioning packages still are. Base UI holds the living fork of `useDismiss`.

---

## 1. Native platform

### 1.1 Support

Sources: [`web-features` 3.51.0](https://unpkg.com/web-features@3.51.0/data.json) and [`@mdn/browser-compat-data` 8.1.14](https://unpkg.com/@mdn/browser-compat-data@8.1.14/data.json) (2026-12-17) [data]. Stable browsers on this date: Chrome 159, Edge 159, Firefox 162, Safari 27.3 (2026-12-14).

| Feature                               | Chrome / Edge          | Firefox                | Safari             | Baseline              |
| ------------------------------------- | ---------------------- | ---------------------- | ------------------ | --------------------- |
| `popover` (`auto`, `manual`)          | 114                    | 125                    | 17                 | Newly, 2025-01-27     |
| `popover="hint"`                      | 151 (partial from 133) | 153 (partial from 149) | 27.3               | Newly, **2026-12-14** |
| `<dialog>`, `showModal()`             | 37 / 79                | 98                     | 15.4               | Widely, 2024-09-14    |
| `<dialog closedby>`                   | 134                    | 141                    | 27.3               | Newly, **2026-12-14** |
| `dialog.requestClose()`               | 134                    | 139                    | 18.4               |                       |
| `CloseWatcher`                        | 126                    | 149                    | 27.3               | Newly, **2026-12-14** |
| `showPopover({ source })`             | 137                    | 144                    | 26                 |                       |
| `command` / `commandfor`              | 135                    | 144                    | 26.2               | Newly, 2025-12-12     |
| `inert`                               | 102                    | 112                    | 15.5               | Widely, 2025-10-11    |
| `transition-behavior: allow-discrete` | 117                    | 129 (partial)          | 17.4               | Newly, 2024-08-06     |
| `@starting-style`                     | 117                    | 129                    | 17.5               | Newly, 2024-08-06     |
| CSS `overlay`                         | 117                    | **no**                 | **no**             | No                    |
| CSS anchor positioning                | 157 (parts from 125)   | 162 (parts from 147)   | 27 (parts from 26) | Newly, **2026-12-08** |

- Apple confirms `popover=hint`, close watchers and `closedby` in the [Safari 27.3 notes](https://developer.apple.com/documentation/safari-release-notes/safari-27_3-release-notes) [docs]. Some search results still say Safari has no `hint`; they are out of date.
- "Newly available" is not "in use". In [caniuse data of 2026-12-17](https://github.com/Fyrd/caniuse/blob/main/data.json) the largest iOS Safari entry is still 26.6–26.7 (3.71 % of all use, against 2.77 % for 27.2) [data]. A feature that needs Safari 27.3 needs a fallback for a long time [infer].

### 1.2 What each piece solves

|                        | `popover="auto"` | `popover="hint"` | `popover="manual"` | `<dialog>` + `showModal()`  | `CloseWatcher`              |
| ---------------------- | ---------------- | ---------------- | ------------------ | --------------------------- | --------------------------- |
| Escape                 | yes              | yes              | no                 | yes (`closedby` not `none`) | yes                         |
| Can the page cancel it | **no**           | **no**           | –                  | `cancel` event, with limits | `cancel` event, with limits |
| Press outside          | yes              | yes              | no                 | only `closedby="any"`       | no                          |
| Focus leaving          | no               | no               | no                 | no (rest is inert)          | no                          |
| Nested stack           | yes              | yes, own list    | no                 | yes                         | yes                         |
| Focus return           | partly           | partly           | partly             | yes                         | no                          |
| Not clipped, above all | yes              | yes              | yes                | yes                         | no                          |
| Android back           | yes              | yes              | no                 | yes                         | yes                         |

All from the [HTML Standard](https://html.spec.whatwg.org/multipage/), read on 2026-12-30 [spec]. Details follow.

### 1.3 Exact behaviour

**Press outside a popover** ([light dismiss](https://html.spec.whatwg.org/multipage/popover.html#popover-light-dismiss)) [spec]

- It runs on trusted `pointerdown` and `pointerup`. On `pointerdown` the browser stores the topmost popover under the pointer. On `pointerup` it closes only if the result is the same. It never waits for `click`.
- So a drag that starts inside and ends outside does not close. The platform tests check this, and also "Popovers close on pointerup, not pointerdown", "Canceling pointer events should not keep clicks from light dismissing popovers", "Synthetic events can't close popovers" and "Moving focus outside the popover should not dismiss the popover" ([WPT `popover-light-dismiss.html`](https://github.com/web-platform-tests/wpt/blob/master/html/semantics/popovers/popover-light-dismiss.html)) [source].
- The press is passed through: nothing in the algorithm cancels the event, so what is under the pointer also gets its click [infer from the spec]. Under a modal dialog the rest of the page is inert.
- The invoker counts as inside, but **only a declarative one** (`popovertarget`, and `commandfor` in engines). A button that calls `togglePopover()` from its own `click` listener closes on `pointerup` and opens again on `click`: [whatwg/html#12157](https://github.com/whatwg/html/issues/12157), open [issue].
- A popover shown from a `contextmenu` listener closes when the right button is released: [whatwg/html#10905](https://github.com/whatwg/html/issues/10905), open [issue]. A context menu cannot be a plain `auto` popover.

**Press outside a dialog** (`closedby="any"`) [spec]: same press-and-release rule. A press on `::backdrop` is recognised by coordinates outside the dialog box. Only the topmost open dialog reacts, and popovers are handled first. Default: `closerequest` for `showModal()`, `none` for the others.

**Nesting** [spec]

- The parent of a popover is the later, in the open list, of its DOM ancestor popover and the popover that contains its `source`/invoker.
- Opening an `auto` closes every `auto` that is not an ancestor, and unrelated hints. Opening a `hint` closes only other hints. `manual` is in no stack.
- Opening a modal dialog closes the popovers that do not contain it.

**Escape** ([close requests](https://html.spec.whatwg.org/multipage/interaction.html#close-requests-and-close-watchers)) [spec]

- Order: exit fullscreen if there is one; else fire `keydown`; if the page called `preventDefault()`, stop; else run the close watchers. Popovers, dialogs and `CloseWatcher` objects share one stack.
- A popover ignores cancellation: it has no `cancel` event. The only way to keep it open is `preventDefault()` on the `keydown`, and Android back has no `keydown`.
- **Close watchers are grouped.** Watchers created without a user activation (beyond one free) share a group, and one request closes the whole group. Escape itself is not an activation, and neither is hover ([list of activation events](https://html.spec.whatwg.org/multipage/interaction.html#activation-triggering-input-event)). `cancel` can only be prevented after a recent activation, so a second request in a row always closes ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/CloseWatcher) [docs]; [Chromium `close_watcher.cc`](https://github.com/chromium/chromium/blob/main/third_party/blink/renderer/core/html/closewatcher/close_watcher.cc) [source]).
- Practical result: a popover opened by hover inside another one sometimes closes alone and sometimes with its parent. [whatwg/html#11617](https://github.com/whatwg/html/issues/11617), open [issue]. This matters for tooltip, hover card and submenus.

**IME composition.** The spec says nothing. In the engines, on main at 2026-12-30:

- Chromium skips its default Escape handling when `keyCode` is 229 ([`keyboard_event_manager.cc`](https://github.com/chromium/chromium/blob/main/third_party/blink/renderer/core/input/keyboard_event_manager.cc)) [source].
- WebKit marks a `keydown` handled by the input method and skips default handlers ([`EventHandler.cpp`](https://github.com/WebKit/WebKit/blob/main/Source/WebCore/page/EventHandler.cpp)) [source].
- Gecko closes on `NS_VK_ESCAPE` when the default is not prevented ([`PresShell.cpp`](https://github.com/mozilla-firefox/firefox/blob/main/layout/base/PresShell.cpp)) [source]; that composing keys do not reach that branch is [infer].
- On macOS, when Escape ends a dead-key composition, Chrome sends a **second Escape** with `isComposing: false` and `keyCode: 27`, 0.3 ms after `compositionend`. A Base UI maintainer measured this with real key presses, and reports the same for Firefox 155 from an earlier test ([comment, 2026-11-02](https://github.com/mui/base-ui/pull/6159#issuecomment-6571747191)) [issue]. Native closing probably reacts to that second one [infer, not tested].

**Focus return** [spec]

- Popover: the element focused before opening is stored only for the first popover of the stack. Focus returns if it is inside the popover on Escape or `hidePopover()`. It does **not** return after a press outside.
- Dialog: returns if focus is inside, or always if it was modal.

**Android back** [spec, docs]: goes straight to the close watchers, with no event before it. A `keydown` listener cannot see it. Which document gets it when there are iframes is not defined; Chrome uses the focused frame ([whatwg/html#13502](https://github.com/whatwg/html/issues/13502), 2026-12-22) [issue]. The spec also lists the VoiceOver dismiss gesture as a possible close request.

### 1.4 Limits of the top layer for a panel positioned with JavaScript

From [CSS Position 4](https://drafts.csswg.org/css-position-4/#top-layer) [spec] unless marked.

| Topic                | What changes                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Containing block     | `position: fixed` → the viewport. `absolute` → the initial containing block, **not the positioned parent**. Offsets computed against the parent are wrong. A `transform` on an ancestor no longer matters.                                                                                                                                                                                                                                                |
| Clipping             | No ancestor `overflow`, `opacity` or `mask` applies. This is the main gain.                                                                                                                                                                                                                                                                                                                                                                               |
| z-index              | Has no effect between top-layer elements: order of opening decides. A panel that stays outside the top layer is always below an open modal dialog.                                                                                                                                                                                                                                                                                                        |
| UA styles            | `[popover]` brings `position: fixed; inset: 0; margin: auto; border; padding; width/height: fit-content; overflow: auto; color; background`. All need a reset. `overflow: auto` also cuts an arrow that sticks out [infer]. Web Awesome resets them with `:where()` in [`popup.styles.ts`](https://github.com/shoelace-style/webawesome/blob/605f941bf8d705fa160bd688c0ce86575c88fec9/packages/webawesome/src/components/popup/popup.styles.ts) [source]. |
| Hidden state         | The UA hides it with `display: none` until `:popover-open`. CSS keyed on `data-state` alone no longer shows it [infer].                                                                                                                                                                                                                                                                                                                                   |
| Exit animation       | Needs `allow-discrete` on `display` and `overlay`. `overlay` is Chromium only, so elsewhere the panel leaves the top layer at once and may be clipped or covered while it fades [infer]. Web Awesome runs its animation first and calls `hidePopover()` after [source].                                                                                                                                                                                   |
| Modal dialog         | A popover that is not a DOM descendant of the open modal dialog is painted above it but is **inert** ([whatwg/html#10811](https://github.com/whatwg/html/issues/10811), open) [issue]. With Light DOM and no portal the panel normally is a descendant [infer].                                                                                                                                                                                           |
| Third-party overlays | `showModal()` puts overlays based on `z-index` (payment sheets, chat widgets) behind the dialog and makes them inert: [webawesome#2639](https://github.com/shoelace-style/webawesome/issues/2639) [issue].                                                                                                                                                                                                                                                |
| Recent engine bugs   | Safari 27 fixed popover exit transitions, nested `position: absolute` children that did not render, and the static position of top-layer boxes ([notes](https://developer.apple.com/documentation/safari-release-notes/safari-27-release-notes)) [docs]. Older Safari versions still have them [infer].                                                                                                                                                   |

### 1.5 CSS anchor positioning

Baseline since 2026-12-08, three weeks before this reading [data]. caniuse gives 64.3 % full and 23.6 % partial support (2026-12-17) [data]. Anchors inside transformed elements work in Chrome 144 and Safari 27, not in Firefox [data]. Fluent uses it behind `@supports`, with a fallback [source]. It can be an enhancement now; it cannot replace JavaScript positioning without keeping the JavaScript [infer].

---

## 2. How others do it

### 2.1 Summary

|                 | Stack                                | Escape                                | Press outside (mouse)                               | Press outside (touch)      | IME                                |
| --------------- | ------------------------------------ | ------------------------------------- | --------------------------------------------------- | -------------------------- | ---------------------------------- |
| **Radix**       | `Set`s in a React context default    | `keydown`, document, capture          | `pointerdown`; dialog and popover wait for `click`  | `click`                    | `isComposing` or 229               |
| **Zag**         | module object                        | `keydown`, document, capture          | `pointerdown`, capture, then next frame             | `click`                    | `isComposing`                      |
| **Floating UI** | React tree, no global stack          | `keydown`, document, bubble           | `pointerdown` (or `mousedown`, `click`)             | same option                | composition events, 5 ms in WebKit |
| **Base UI**     | module counter + `WeakMap` per event | claims in capture, acts in bubble     | `click` ("intentional") or `pointerdown` ("sloppy") | tap or a move over 5–10 px | all of the above and 229           |
| **React Aria**  | module array                         | `onKeyDown` on the overlay            | `click`, top layer fixed at `pointerdown`           | same                       | `isComposing`; also ignores repeat |
| **Headless UI** | module map by scope                  | `keydown`, window, bubble             | `pointerup`, target from `pointerdown`              | `touchend`, under 30 px    | none                               |
| **Web Awesome** | module array                         | one document listener per component   | popover `click`; dropdown `pointerdown`             | same                       | none found                         |
| **Fluent**      | native popover and dialog            | native, plus own in menu and dropdown | native, plus own                                    | native                     | none found                         |

**No library shares its layer stack between two copies of its code.** All keep it in module scope or React context [source]. Radix's answer to the bugs this causes is "install one package" ([#1088](https://github.com/radix-ui/primitives/issues/1088), [#4189](https://github.com/radix-ui/primitives/issues/4189)) [issue].

**There is one precedent for sharing, in another feature.** React Aria's landmark manager stores an instance at `document[Symbol.for('react-aria-landmark-manager')]` with a `version`. A newer copy replaces an older instance and fires an event, and every user registers again with the new one ([`useLandmark.ts`](https://github.com/adobe/react-spectrum/blob/5b5b089cd856dbf76a2b893fb75a588fb381838c/packages/react-aria/src/landmark/useLandmark.ts#L90-L119)) [source]. This is the closest model for our UMD case [infer].

### 2.2 Radix `DismissableLayer`

[`dismissable-layer.tsx`](https://github.com/radix-ui/primitives/blob/c86dc05ec93f24ef1a1475d551124abd7335365a/packages/react/dismissable-layer/src/dismissable-layer.tsx) [source]

- **Stack:** order of creation, but a parent that registers late goes below its nested layers. "Am I the top one?" is checked when the event arrives, not when the listener is added.
- **Escape:** only the top layer. Calls `onEscapeKeyDown`; if not prevented, calls `preventDefault()` and closes. Capture means it runs before widgets inside the layer, which is an open complaint ([#3422](https://github.com/radix-ui/primitives/issues/3422)).
- **Press outside:** the listener is added after `setTimeout(0)`, so the press that opened the layer is not counted. Touch waits for `click`, because a scroll or a long press gives none. `pointercancel` drops the pending press. If the page stops one of the later events, the layer stays open (this covers extension overlays).
- **Right button:** closes at once, since no `click` will follow.
- **Modal:** sets `pointer-events: none` on `<body>`. See the bugs in section 3.
- **Inside:** React tree, "branches", `composedPath()[0]`.
- **Cancel:** `preventDefault()` on `onPointerDownOutside`, `onFocusOutside`, `onInteractOutside`, `onEscapeKeyDown`.
- **Trigger:** each component prevents the outside event when the target is the trigger.
- **Focus leaving:** `focusin` on document. Ignored during a pending press, when the window regains focus on the same element, and when focus goes to a parent while mounting.
- **Focus return:** to the trigger, except after a press outside a non-modal layer or a right click.

### 2.3 Zag

[`dismissable/src`](https://github.com/chakra-ui/zag/tree/c7781390c1d7899ca17bb0d0f1b412876192c4cb/packages/utilities/dismissable/src), [`interact-outside/src/index.ts`](https://github.com/chakra-ui/zag/blob/c7781390c1d7899ca17bb0d0f1b412876192c4cb/packages/utilities/interact-outside/src/index.ts) [source]

- **Stack:** a layer's parent is the layer that contains its **trigger**. Only a layer with no known trigger takes the one on top. Closing a parent asks its children to close with a cancelable `layer:request-dismiss` event.
- **Closing window:** a removed layer stays in `recentlyRemoved` for two frames, so the focus change it causes does not close its parents.
- **Press outside:** cancelable `pointerdown.outside` event on the node. What is excluded is computed at the press, because "a nested layer the press closes may leave before the check runs". Events older than the start of tracking are ignored.
- **Inside:** contained nodes, triggers, nested layers, elements linked by `aria-controls`, scrollbar presses, `persistentElements`, and **any point within the rectangle of the panel**. The comment on the last one is "Ex: password manager selection".
- **Focus leaving:** `focusin`; not on touch devices; ignored while the pointer is down (Safari); while opening, only moves made with Tab count.
- **Focus return:** not when the press was on something focusable or was a right click.
- **Tooltip:** its own Escape listener on `window` in capture, with `stopPropagation()`, so it closes before the layers under it.

### 2.4 Floating UI `useDismiss` and `FloatingTree`

[`useDismiss.ts`](https://github.com/floating-ui/floating-ui/blob/267c995f139f2beabf9d38a2e3c5fa2f02ddaddd/packages/react/src/hooks/useDismiss.ts) [source]

- **Nesting** needs a `FloatingTree` provider. `bubbles` decides if the parent also closes: by default Escape does not bubble and a press outside does.
- **Press:** with `click`, ignored if the press started or ended inside. Scrollbar presses are found by coordinates.
- **Third parties:** elements added to the page after opening are treated as inside.
- **Guard:** `outsidePress: (event) => boolean`.

### 2.5 Base UI

[`useDismiss.ts`](https://github.com/mui/base-ui/blob/58cffeacf57c9fbb53f8c4a5a1f684ded3f49dd4/packages/react/src/utils/popups/interactions/useDismiss.ts) [source]. A fork of the above, with a different core.

- **Stack:** each opening gets a number. In document **capture** every open layer claims the event in a `WeakMap<Event, number>`, and the highest number wins. The action runs later, in **bubble**. So `stopPropagation()` in the page does not hide the event, and all layers agree on one answer per event.
- **Press:** "intentional" closes on a complete `click` that began while the layer was open. "Sloppy" closes on `pointerdown`. After a drag from inside to outside, exactly one click is ignored. Clicks with no press (assistive technology, `element.click()`) count.
- **Later layers:** a press inside a layer opened later is not outside for the older ones, even when it is not nested ([#6010](https://github.com/mui/base-ui/issues/6010)).
- **Escape:** `preventDefault()` when it closes, not when the close is cancelled.
- **Cancel:** one `onOpenChange(open, details)` with `details.reason` and `details.cancel()`.
- **Open issue:** a tooltip open by hover inside a dialog, with focus elsewhere: Escape closes the dialog ([#4022](https://github.com/mui/base-ui/issues/4022)) [issue].

### 2.6 React Aria

[`useOverlay.ts`](https://github.com/adobe/react-spectrum/blob/5b5b089cd856dbf76a2b893fb75a588fb381838c/packages/react-aria/src/overlays/useOverlay.ts), [`useInteractOutside.ts`](https://github.com/adobe/react-spectrum/blob/5b5b089cd856dbf76a2b893fb75a588fb381838c/packages/react-aria/src/interactions/useInteractOutside.ts) [source]

- **Escape** needs focus inside the overlay. Key repeat is ignored.
- **Press:** the top overlay is recorded at `pointerdown`; the close is on `click`, not `pointerup`, because of an Android Chrome bug ([crbug 40732224](https://issues.chromium.org/issues/40732224)). Buttons other than the main one are ignored. A target that is no longer in the document is ignored.
- **Focus leaving:** opt-in. A null `relatedTarget` is ignored, since it means a tab switch or a screen reader.
- **Filter:** `shouldCloseOnInteractOutside(element)`. `[data-react-aria-top-layer]` marks elements, such as toasts, that are never outside.

### 2.7 Headless UI

[`use-outside-click.ts`](https://github.com/tailwindlabs/headlessui/blob/eea57cf46fd6767ed1059012f7073b88eb159fba/packages/%40headlessui-react/src/hooks/use-outside-click.ts), [`use-escape.ts`](https://github.com/tailwindlabs/headlessui/blob/eea57cf46fd6767ed1059012f7073b88eb159fba/packages/%40headlessui-react/src/hooks/use-escape.ts) [source]

- Skips an event with `defaultPrevented`, and uses that as the signal between layers.
- Detects a press in an iframe: `window` gets `blur` and `document.activeElement` is the iframe.
- Any child of `<body>` outside the app's own tree counts as inside, which covers extensions.

### 2.8 Web Awesome (web components)

[`dismissible-stack.ts`](https://github.com/shoelace-style/webawesome/blob/605f941bf8d705fa160bd688c0ce86575c88fec9/packages/webawesome/src/internal/dismissible-stack.ts) [source]

- The stack is three functions: register, unregister, "am I on top?". It covers Escape only; each component handles its own press outside.
- It mixes native and own code: `<dialog>` opens with `showModal()`, its native `cancel` is always prevented, and the close goes through the own stack.
- `popup` uses `popover="manual"` **only to reach the top layer**. Position and dismissal stay in JavaScript.
- A cancelled close registers the layer again.
- Bugs that led here: one Escape closed several levels ([#2085](https://github.com/shoelace-style/webawesome/issues/2085)); a synthetic, bubbling Escape reached its own listener and recursed ([#2637](https://github.com/shoelace-style/webawesome/issues/2637)) [issue].

### 2.9 Fluent UI web components

[`menu.ts`](https://github.com/microsoft/fluentui/blob/95441fe3a9da5aab6a6bdf21a4418885a20d8818/packages/web-components/src/menu/menu.ts), [`dropdown.base.ts`](https://github.com/microsoft/fluentui/blob/95441fe3a9da5aab6a6bdf21a4418885a20d8818/packages/web-components/src/dropdown/dropdown.base.ts) [source]

- Relies on native: menu and tooltip are `auto`, dialog uses `showModal()`.
- Falls back to `manual` with own listeners where `auto` does not fit: the context menu and the dropdown list. This matches the open spec issue on `contextmenu` [infer].

---

## 3. Bugs they had, and the rule

Issue numbers were found by search and read one by one. They show what repeats; they are not a full count.

| #   | Class                                                                                             | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Rule for the contract test                                                              |
| --- | ------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| 1   | Two copies or versions: nested layers do not know each other                                      | Radix [#1088](https://github.com/radix-ui/primitives/issues/1088), [#2121](https://github.com/radix-ui/primitives/issues/2121), [#4189](https://github.com/radix-ui/primitives/issues/4189) (endless focus loop)                                                                                                                                                                                                                                                                                     | With the code loaded twice, one Escape closes one layer                                 |
| 2   | One action closes several layers                                                                  | Radix [#3971](https://github.com/radix-ui/primitives/issues/3971), [#1951](https://github.com/radix-ui/primitives/issues/1951); Base UI [#1107](https://github.com/mui/base-ui/issues/1107), [#5992](https://github.com/mui/base-ui/issues/5992), [#6010](https://github.com/mui/base-ui/issues/6010); Floating UI [#2205](https://github.com/floating-ui/floating-ui/issues/2205); Zag [#3596](https://github.com/chakra-ui/zag/issues/3596), [#3627](https://github.com/chakra-ui/zag/issues/3627) | One Escape or one press closes only the top layer; decide once, when the press starts   |
| 3   | `pointer-events: none` left on `<body>`, or leaking                                               | Radix [#1241](https://github.com/radix-ui/primitives/issues/1241) (108 comments), [#3445](https://github.com/radix-ui/primitives/issues/3445), [#3645](https://github.com/radix-ui/primitives/issues/3645); Zag [#3203](https://github.com/chakra-ui/zag/issues/3203)                                                                                                                                                                                                                                | After any close or removal, `<body>` is as before                                       |
| 4   | Escape phase: outer layer runs before the widget inside, or cannot be stopped                     | Radix [#1299](https://github.com/radix-ui/primitives/issues/1299), [#2653](https://github.com/radix-ui/primitives/issues/2653), [#3422](https://github.com/radix-ui/primitives/issues/3422); Base UI [#6563](https://github.com/mui/base-ui/issues/6563)                                                                                                                                                                                                                                             | A `keydown` with `defaultPrevented` closes nothing                                      |
| 5   | Escape lost just after opening, or goes to a stale layer                                          | Radix [#4253](https://github.com/radix-ui/primitives/issues/4253), [#4143](https://github.com/radix-ui/primitives/issues/4143); Zag [#3248](https://github.com/chakra-ui/zag/issues/3248)                                                                                                                                                                                                                                                                                                            | Escape in the same task as the opening closes that layer                                |
| 6   | Escape also leaves browser fullscreen on macOS                                                    | Radix [#1420](https://github.com/radix-ui/primitives/issues/1420), [#1751](https://github.com/radix-ui/primitives/issues/1751); Base UI [PR #4695](https://github.com/mui/base-ui/pull/4695)                                                                                                                                                                                                                                                                                                         | An Escape that closes a layer has `defaultPrevented` true                               |
| 7   | IME: Escape that cancels a composition closes the layer; or the guard then swallows a real Escape | Floating UI [PR #3075](https://github.com/floating-ui/floating-ui/pull/3075) ([WebKit 165004](https://bugs.webkit.org/show_bug.cgi?id=165004)), [#3610](https://github.com/floating-ui/floating-ui/issues/3610); Base UI [#699](https://github.com/mui/base-ui/issues/699), [#6158](https://github.com/mui/base-ui/issues/6158) (the guard is too wide)                                                                                                                                              | Ignore `isComposing` and 229; the Escape after a finished or dropped composition closes |
| 8   | Touch: a tap acts on what is below, closes when it should not, or is lost                         | Radix [#809](https://github.com/radix-ui/primitives/issues/809), [#1727](https://github.com/radix-ui/primitives/issues/1727); Zag [#2084](https://github.com/chakra-ui/zag/issues/2084)                                                                                                                                                                                                                                                                                                              | Touch closes on `click`; `pointercancel` closes nothing                                 |
| 9   | Trigger closes and opens again                                                                    | Radix [#631](https://github.com/radix-ui/primitives/issues/631), [#4274](https://github.com/radix-ui/primitives/issues/4274); Ark [#3146](https://github.com/chakra-ui/ark/issues/3146); HTML [#12157](https://github.com/whatwg/html/issues/12157)                                                                                                                                                                                                                                                  | A press on the trigger of an open layer gives one change: closed                        |
| 10  | Press on a scrollbar closes                                                                       | Floating UI [#1779](https://github.com/floating-ui/floating-ui/issues/1779), [#3130](https://github.com/floating-ui/floating-ui/issues/3130), [#3407](https://github.com/floating-ui/floating-ui/issues/3407)                                                                                                                                                                                                                                                                                        | A scrollbar press is not outside                                                        |
| 11  | Text selection dragged out closes                                                                 | Floating UI [PR #2571](https://github.com/floating-ui/floating-ui/pull/2571)                                                                                                                                                                                                                                                                                                                                                                                                                         | Press must start and end outside; the next real press works                             |
| 12  | Extensions, toasts, payment sheets count as outside                                               | Radix [#2055](https://github.com/radix-ui/primitives/issues/2055), [#1859](https://github.com/radix-ui/primitives/issues/1859); Floating UI [#2428](https://github.com/floating-ui/floating-ui/issues/2428), [#1883](https://github.com/floating-ui/floating-ui/issues/1883)                                                                                                                                                                                                                         | The page can declare an element as inside                                               |
| 13  | Page code stops propagation and the press is lost                                                 | Radix [#2782](https://github.com/radix-ui/primitives/issues/2782), [#4249](https://github.com/radix-ui/primitives/issues/4249); Floating UI [#2594](https://github.com/floating-ui/floating-ui/issues/2594)                                                                                                                                                                                                                                                                                          | Outside press works when the target calls `stopPropagation()`                           |
| 14  | Focus changes that are not the user leaving                                                       | Radix [#4375](https://github.com/radix-ui/primitives/issues/4375) (tab switch), [#4383](https://github.com/radix-ui/primitives/issues/4383)                                                                                                                                                                                                                                                                                                                                                          | Window blur and refocus, a removed focused node, and a closing child close nothing      |
| 15  | iframes and other windows                                                                         | Floating UI [#2839](https://github.com/floating-ui/floating-ui/issues/2839); Base UI [#5410](https://github.com/mui/base-ui/issues/5410); Radix [#4219](https://github.com/radix-ui/primitives/issues/4219)                                                                                                                                                                                                                                                                                          | Use `ownerDocument`; say in the docs what a press in an iframe does                     |
| 16  | Shadow DOM: retargeted events look outside                                                        | Zag [#519](https://github.com/chakra-ui/zag/issues/519), [#3088](https://github.com/chakra-ui/zag/issues/3088); Base UI [#3603](https://github.com/mui/base-ui/issues/3603)                                                                                                                                                                                                                                                                                                                          | Decide with `composedPath()`, with the library inside a consumer's shadow root          |
| 17  | Focus goes to the wrong place after closing                                                       | Zag [#3525](https://github.com/chakra-ui/zag/issues/3525), [#1718](https://github.com/chakra-ui/zag/issues/1718); Base UI [#6037](https://github.com/mui/base-ui/issues/6037)                                                                                                                                                                                                                                                                                                                        | Return focus on Escape; do not steal it from the control the user pressed               |
| 18  | Press that opened the layer closes it                                                             | Handled in source by Radix (timer), Zag (timestamp), Base UI (press seen while open)                                                                                                                                                                                                                                                                                                                                                                                                                 | The rest of the opening gesture closes nothing                                          |

---

## 4. Testing

### 4.1 What each project does

| Project         | Setup [source]                                                                                                                                                                                                                                                                                        |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Base UI**     | Vitest 5.1.2. The **same files** run in jsdom and, through `VITEST_ENV`, in Chromium, Firefox and WebKit with Browser Mode ([`vitest.shared.mts`](https://github.com/mui/base-ui/blob/58cffeacf57c9fbb53f8c4a5a1f684ded3f49dd4/vitest.shared.mts)). Playwright apart for end-to-end and visual tests. |
| **Radix**       | Vitest + jsdom for the layer (about 60 cases); Playwright Test per component, Chromium only. No shared suite seen.                                                                                                                                                                                    |
| **Zag**         | Vitest for the two utilities; Playwright 1.66.1 with page objects, the same specs run per framework.                                                                                                                                                                                                  |
| **React Aria**  | Jest + jsdom; a Vitest browser run; Chromatic.                                                                                                                                                                                                                                                        |
| **Floating UI** | Vitest + jsdom; a Vitest browser run.                                                                                                                                                                                                                                                                 |
| **Headless UI** | Jest + jsdom with its own press helpers.                                                                                                                                                                                                                                                              |
| **Web Awesome** | `@web/test-runner` with `sendKeys` (real keys); stack cases inside each component's tests.                                                                                                                                                                                                            |
| **Fluent**      | Playwright.                                                                                                                                                                                                                                                                                           |

**Base UI is the only one with a shared dismissal contract**: [`popupDismissConformanceTests.tsx`](https://github.com/mui/base-ui/blob/58cffeacf57c9fbb53f8c4a5a1f684ded3f49dd4/packages/react/test/popupDismissConformanceTests.tsx) [source]. It is one function that takes a component factory plus options for the real differences (`outsidePressEvent: 'intentional' | 'sloppy'`, `opensAlongsideOtherInstances`, `ignoresElementsAddedWhileOpen`, `getOutsideTarget`). I found conformance suites called from the menu, submenu, popover and dialog tests. Its cases, close to a ready list for us:

- Escape: prevents the default when it closes and keeps it when cancelled; works when nothing is focused; with two open, closes the later one and then the earlier, for both opening orders.
- IME: by `isComposing`, by 229, after the composition ends, after a dropped composition, and reopened in the middle of one.
- Press: outside closes, inside does not, also when the target stops the event; no error if the layer is removed during the press.
- Drag inside→outside and outside→inside stay open; only the first click after a drag is ignored.
- Right click inside, then a click outside closes. The rest of the opening press or tap does nothing.
- Touch: closes on the click after a tap; a scroll does not; a second finger does not; touch listeners are passive.
- Clicks without a press; elements added while open.

### 4.2 Vitest Browser Mode against Playwright Test

|                                     | Vitest Browser Mode                                                                                                                      | Playwright Test                                                                                                                |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Version                             | 5.1.2 (2026-11-25) [data]                                                                                                                | 1.66.1 (2026-12-17) [data]                                                                                                     |
| Status                              | **Stable since 4.0.0**, 2025-10-22 ([post](https://vitest.dev/blog/vitest-4)) [docs]                                                     | Stable                                                                                                                         |
| Real keys                           | Yes with the `playwright` provider; `preview` only simulates ([docs](https://vitest.dev/api/browser/interactivity)) [docs]               | Yes, `page.keyboard`                                                                                                           |
| Real mouse, press and release apart | `userEvent.pointer` is **experimental** (5.1.0). A [custom command](https://vitest.dev/api/browser/commands) reaches `page.mouse` [docs] | Yes, `mouse.down` / `move` / `up`                                                                                              |
| Touch                               | No touch in `userEvent.pointer` with this provider [docs]                                                                                | `touchscreen.tap` only; other gestures use untrusted events ([docs](https://playwright.dev/docs/api/class-touchscreen)) [docs] |
| Where tests run                     | In the page, inside an iframe [docs]. Window focus, tab switch and fullscreen cases are harder [infer]                                   | In Node, on a full page, with several tabs                                                                                     |
| Fits                                | The shared contract over every component, next to the current Vitest tests [infer]                                                       | Two built UMD files on one page, tab switch, touch emulation [infer]                                                           |

- Vitest's own docs say Browser Mode does not replace an end-to-end runner and suggest adding one ([why](https://vitest.dev/guide/browser/why)) [docs].
- Playwright removed its experimental component-testing packages. `mount` is now built in and opens a page you serve ([docs](https://playwright.dev/docs/test-components)) [docs].
- Native closing reacts only to trusted events. If any part uses the Popover API or `CloseWatcher`, happy-dom and jsdom tests cannot cover it [infer from the spec and WPT].
- Neither tool drives a real input method. IME cases stay as synthetic events, plus a manual check [infer].

---

## Rules worth adopting

1. **Share the stack across copies through the document.** A `Symbol.for()` key on `document`, a `version`, and a small set of plain data and methods that never changes shape. Reason: bug class 1 has no other fix, and React Aria already does this for landmarks. No library does it for layers, so this part has no tested model.
2. **One user action closes one layer.** Fix the answer once per event, against the stack as it was when the press started. Reason: the most repeated bug in every tracker.
3. **Parent = the layer that contains the trigger**, or the DOM ancestor. Closing a parent closes its children. Reason: Zag's fix for sibling popovers; the spec uses almost the same rule. Decide what a layer with no trigger does: Zag takes the one on top, the spec gives it no parent.
4. **A press inside any later layer is not outside for earlier ones.** Reason: Base UI #6010.
5. **Register in the same task as opening; check "am I on top?" when the event arrives.** Reason: lost and stale Escapes.
6. **Escape: observe in capture, act in bubble.** Skip it if `defaultPrevented`; call `preventDefault()` when a layer closes. Reason: it respects widgets inside, survives `stopPropagation()`, keeps fullscreen, and matches native order.
7. **Escape during IME:** ignore `isComposing` and `keyCode` 229. Then handle two orders: in WebKit, ignore an Escape within about 5 ms after `compositionend`; elsewhere, after an Escape with `isComposing`, ignore only the next one, and clear that on `keyup`. A plain timer in every engine swallows real presses (Base UI #6158). The second part is from an open PR ([#6159](https://github.com/mui/base-ui/pull/6159)), so it is not settled. Reset the state on close. Ignoring key repeat is optional (React Aria only).
8. **Mouse press must start and end outside; close on `click`.** Touch also on `click`; `pointercancel` cancels. Reason: text selection, scroll, Android, and WCAG 2.5.2. Closing on `pointerdown` feels faster and is a reasonable option for menus; make it an option, not a second implementation.
9. **Decide the right button on purpose.** Radix closes at once, React Aria ignores it. There is no common answer.
10. **Inside** = the panel, its triggers, nested layers, and what the page declares. Use `composedPath()`. A scrollbar press and a target removed during the press are not outside.
11. **The gesture that opened a layer never closes it.** Compare the start of the press with the opening, not a timer.
12. **Focus leaving ignores** window blur and refocus, a null `relatedTarget`, changes during a press, and changes caused by a child closing.
13. **One cancelable request before closing, with a reason** (`escape`, `outside-press`, `focus-out`, `parent-closed`). If cancelled, the layer keeps its place in the stack.
14. **Return focus only if it is still inside the layer or on `<body>`.** Not after a press on another focusable element.
15. **Leave no styles on `<body>`.** Prefer `inert` or a backdrop for modal layers.
16. **Write one contract suite with options and run it on every component,** in a real browser. Add one page with two UMD copies.

## Native or own code

The evidence, without a decision.

**For using native under our components**

- The top layer is the only complete answer to clipping and stacking. Our `absolute`/`fixed` panels cannot get out of a clipping or transformed ancestor without moving in the DOM.
- Android back and assistive close gestures reach only close watchers. No amount of `keydown` code gives this.
- The browser's stack is shared by all copies, other libraries and native dialogs on the page.
- IME, fullscreen and event order are the engine's job.
- `popover` (`auto`, `manual`) and `<dialog>` have support from Safari 17 and 15.4.

**Against**

- `hint`, `closedby` and `CloseWatcher` became Baseline on 2026-12-14. Own code is needed for years as a fallback, so both paths would have to be kept and tested.
- An `auto` popover cannot be kept open by the component: no cancelable event. It also closes unrelated popovers.
- Close watchers created without a user activation close in groups. Hover card, tooltip, submenus on hover and layers opened by code fall in this case.
- Known open problems for our cases: context menus (#10905), triggers with a JavaScript handler (#12157), popovers outside a modal dialog (#10811).
- No native option closes on focus leaving, and a press outside does not return focus. That code stays ours either way.
- Entering the top layer changes the containing block, brings UA styles, needs `:popover-open`, and has no portable exit animation (`overlay` is Chromium only). For consumers who style `data-state`, it may be a breaking change.
- A mix of both needs one owner. Web Awesome cancels the native `cancel` and routes it to its own stack.

**Middle paths seen or possible**

- `popover="manual"` for the top layer only, with own dismissal and position. Web Awesome ships this; Safari 17 is enough. It keeps the containing-block and UA-style costs.
- Own stack, plus one `CloseWatcher` where it exists, only for Android back [infer: no library read here does it]. Grouping and the limited `cancel` still apply.
- `<dialog>` + `showModal()` for modal components only. Third-party overlays based on `z-index` then stop working while it is open (webawesome#2639).

---

## Not verified

- Nothing was run. No real browser, phone, screen reader or input method was used.
- The second Escape on macOS against native closing, and Gecko's handling of composing keys, are inferred.
- Android back and the VoiceOver gesture come from the spec and docs only.
- "None found" for IME in Web Awesome and Fluent comes from a text search of their source: the checks they have are in text fields, not in dismissal.
- Issue lists come from search and reading, so frequency is approximate.
- Whether every Base UI popup component runs the dismissal suite: I saw the calls in menu, submenu, popover and dialog tests only.
