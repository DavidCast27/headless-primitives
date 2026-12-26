# @headless-primitives/utils

## 1.2.0

### Minor Changes

- 5b12248: Add `hp-aspect-ratio` to the block display rule in `base.css`. Custom elements are inline by default, and `aspect-ratio` has no effect on inline boxes. Direct `img`, `video` and `iframe` children fill the box, unless they have the `hidden` attribute. A single class can override their size. Tailwind CSS v4 utilities need the `!` modifier, such as `w-1/2!`, because they live in a cascade layer.
- a6026ba: Apply the `.hp-visually-hidden` rule in `base.css` to the new `<hp-visually-hidden>` element as well.
- 333b572: **Breaking for consumers that only load `base.css`:** the panels of `hp-select`, `hp-combobox`, `hp-dropdown-menu`, `hp-context-menu` and `hp-navigation-menu` no longer have a default background, text color, border or radius. All of them except `hp-navigation-menu`, which had none, also lose their shadow. They are transparent until you style them. `base.css` keeps their position, layout and visibility.

  To get the previous look back, do one of the following:
  - Load `@headless-primitives/styles/index.css`, or `theme.css` plus the file of each component (`select.css`, `combobox.css`, `dropdown-menu.css`, `context-menu.css`, `navigation-menu.css`). If you already use `@headless-primitives/styles`, update it together with this package: older versions relied on `base.css` for these properties.
  - Add the removed rules to your own CSS:

    ```css
    hp-select-content,
    hp-combobox-content,
    hp-dropdown-menu-content,
    hp-context-menu-content {
      background-color: var(--hp-surface, Canvas);
      color: var(--hp-text, CanvasText);
      border: 1px solid var(--hp-border, color-mix(in srgb, currentColor 25%, transparent));
      border-radius: var(--hp-radius, 0.5rem);
      box-shadow: var(--hp-shadow-lg, 0 8px 32px rgb(0 0 0 / 0.12), 0 2px 8px rgb(0 0 0 / 0.08));
    }

    hp-navigation-menu-content {
      background-color: var(--hp-surface, Canvas);
      color: var(--hp-text, CanvasText);
      border: 1px solid var(--hp-border, color-mix(in srgb, currentColor 20%, transparent));
      border-radius: var(--hp-radius, 0.375rem);
    }
    ```

  The `.hp-badge` class, used only by the documentation site, is also gone from `base.css`.

  `base.css` also adds the `hp-floating-in` and `hp-floating-out` keyframes, which `@headless-primitives/styles` uses to animate these panels.

- 3a3d739: Add the structural styles of `hp-callout` to `base.css`: display for its parts, and hidden callouts and dismiss buttons while `data-state="closed"`.
- a0d4812: Add structural styles for the color picker elements to `base.css`, including the visually hidden native range inputs.
- ea36d9c: Add the structural styles of `hp-command` to `base.css`: block layout, a scrollable list, filtered and hidden parts that stay hidden and a visually hidden status region.
- cbc17cd: Add the structural styles of `hp-hover-card-content` to `base.css`: a width that does not depend on its position, open and close animations, a `::before` that covers the gap to the trigger, and hidden content until the element is defined.
- e7ffa34: Add `MenuController`, a shared engine for menu panels (item focus, keyboard, typeahead, submenus, position and dismissal), and `Typeahead`. Add the structural styles of `hp-menubar` to `base.css`: the bar layout, panel positioning, and closed panels removed from layout.
- 73c44ac: Add the structural styles of `hp-meter` to `base.css`: block display for its parts, and a fill width that follows `--hp-meter-percentage`.
- cbc17cd: The `anchor` of `positionOverlay()` can now be any `OverlayAnchor`, an object with `getBoundingClientRect()` and `getClientRects()`, and not only an element. For example, one line of a link that wraps.
- ca1a256: Add `positionOverlay()`, which places a `fixed` or `absolute` overlay below its anchor, flips it above when only that side has room, and keeps it horizontally inside the viewport. It works under transformed and scaled ancestors, but not rotated or skewed ones. `hp-popover` now uses it.
- 33bc28f: Add the structural styles of `hp-resizable` to `base.css`: flex layout from `--hp-resizable-size`, clipped panels, hidden content in panels of size 0, resize cursors, and no text selection while dragging.
- f1f3390: Add the structural styles of `hp-skeleton` to `base.css`: block display, and hidden content while `data-state="loading"`. Until the element is defined, its content is hidden too, unless it has `loading="false"`.
- 20ec77a: Add the structural styles of `hp-tag-group` to `base.css`: layout of its parts, and hidden dismiss buttons while `data-state="closed"`.

### Patch Changes

- e7718bf: Mark CSS files as having side effects, so that bundlers keep their imports.
- e7718bf: Use explicit `.js` extensions in the published declarations, so that they resolve with `moduleResolution` `node16` and `nodenext`.
- a0d4812: `FocusTrap` skips hidden inputs. Focusing one does nothing, so `Tab` stopped advancing in a dialog or drawer that contained one, such as the one `hp-select` creates when it has a `name`.
- 802af16: `FocusTrap` no longer stops on elements with a negative `tabindex`. Before, `Tab` and `Shift+Tab` in a dialog, alert dialog or drawer stopped on every native control with `tabindex="-1"`, so a group with a roving tabindex, such as `hp-color-area`, took several stops instead of one.
  - The trap reads the tab stops on every `Tab`, so it follows a tab stop that moves while it is open. From a control with `tabindex="-1"` that was clicked or focused from code, `Tab` continues from its place in the document.
  - `Tab` skips elements that cannot take focus, such as hidden, inert or disabled ones. Before, it stayed on the element before them, so the controls after a closed nested dialog could not be reached.
  - Only the innermost open dialog handles `Tab`. Before, `Tab` could get stuck in a dialog nested in another one, and two dialogs open side by side overflowed the call stack.
  - The trap works inside a shadow root. Before, `Tab` stayed on the first control of a dialog placed in one, and closing it did not return the focus to its trigger.

  What this changes for existing code:
  - An active trap sets `data-hp-focus-trap` on its container. The attribute is internal: do not rely on it in styles or scripts.
  - A trap leaves the focus alone while it is inside another element with `aria-modal="true"` that is not around its container.
  - A container whose only controls have a negative `tabindex` still gets the focus on the first of them, but `Tab` no longer moves between them.

- 1499857: Make the `hidden` attribute hide every `hp-*` element. `base.css` gives most components an explicit `display`, which overrode the browser's `[hidden] { display: none }`, so 123 of the 148 elements stayed visible.

  A shared rule in `base.css` now sets `display: none !important` on any `hp-*` element that has `hidden`. It works before the component is defined and without JavaScript, and it also wins over a `display` set in your own CSS, unless your declaration uses `!important` too and has a selector of equal or higher specificity, is inside a layer or is an inline style.

  `hidden="until-found"` is left to the browser. This changes the 12 color picker, resizable and tag group elements, whose own `[hidden]` rules are gone: with `hidden="until-found"` they are no longer `display: none`, so the box stays (an `hp-tag` keeps its border, for example), and a browser without `until-found` support, which used to hide them, now shows them.

- 344f350: Make the `hidden` attribute hide the `hp-command` and `hp-hover-card` elements too. Their 11 tags were missing from the shared `[hidden]` rule of `base.css`, so a `display` set in your own CSS kept them visible: the hover card and the `hp-command` root always, and the parts of the palette until they were defined.

  The `hp-command` elements no longer have their own `[hidden]` rule. With `hidden="until-found"`, `hp-command` is left to the browser like every other element; the parts of a palette that has loaded stay `display: none`, because the palette skips them.

- 8b50838: Fix the closing transition of the `hp-select`, `hp-combobox`, `hp-dropdown-menu` and `hp-context-menu` panels in `base.css`. It was invalid when `theme.css` from `@headless-primitives/styles` was loaded, so the panels disappeared at once.

  These panels now take their duration from `--hp-duration` instead of `--hp-transition`. If you set `--hp-transition` to a plain duration to change their speed, set `--hp-duration` instead. Their transition is also turned off under `prefers-reduced-motion: reduce`.

  The panels now become visible as soon as they open, while the opacity still fades in. With `base.css` alone, an item could not take focus from an `hp-open` handler because the panel was still hidden at that moment.

- 3d562f2: Fix properties set from JavaScript, which is how React 19 and Vue pass them. In 39 elements, `value`, `checked`, `disabled` and other properties were hidden by class fields, so assigning them updated and reflected nothing. The most visible case was `hp-tabs`, which selected no tab in React 19 or Vue.

  Properties and attributes changed after the element is on the page now take effect too:
  - `value`, `disabled`, `required` and `orientation` in `hp-radio-group`;
  - `disabled`, `name` and `placeholder` in `hp-select`, and `disabled` and `placeholder` in `hp-combobox`;
  - `disabled` in `hp-accordion`, `hp-dropdown-menu` and the items of every menu and list;
  - `selected` in a single-select `hp-tree`, and `src` and `alt` in `hp-avatar-image`.

  Default values are not written as attributes, so existing markup renders the same. What can change for existing code:
  - `<hp-checkbox disabled>` no longer toggles on click or `Space`, and its `disabled` and `required` properties match the attributes.
  - `<hp-combobox-input disabled>` now disables the input.
  - `hp-radio-group`, `hp-toggle-group` and `hp-accordion` enable their items again when they stop being disabled. An item that you disabled, by property or attribute and at any time, stays disabled. Meanwhile, `item.disabled` is `true` if the item or its group is disabled, and setting it to `false` takes effect when the group is enabled. The exception is a grouped `hp-toggle` with a `disabled` attribute that you wrote: remove the attribute, because the property does not. With `hp-toggle-group`, all this needs the `@headless-primitives/toggle` of this release: an older one installed separately forgets that it was disabled while its group was.
  - A disabled `hp-accordion` now also disables the items of the accordions nested in it.
  - `hp-toggle-group` keeps a `value` assigned before it is connected.
  - The triggers of select, dropdown menu, popover, tooltip and navigation menu enter and leave the tab sequence when `disabled` changes. These and the triggers of dialog, alert dialog, drawer, collapsible and accordion get back the `tabindex` they had, instead of always `0`. In `hp-toolbar` they come back with `-1`, because the toolbar chooses the tab stop.
  - The triggers of select and dropdown menu have `aria-disabled="true"` when they are disabled on their own, so `hp-toolbar` skips them.
  - With nothing checked, the tab stop of `hp-radio-group` is the first enabled radio instead of the first one.
  - `aria-required` in `hp-toggle-group` follows `required`.
  - Selecting another item right after a `hp-tree` is connected no longer leaves two items selected.
  - In the properties fixed here, removing a reflected attribute restores the default value instead of `null`, and assigning `null` or `undefined` to a text property clears it instead of showing that word.

- 596589b: `base.css` now shows the pressed state (`data-state="on"`) of a standalone `hp-toggle`. Toggles inside `hp-toggle-group` look as before.
- 333b572: Hide `hp-tree-group` in `base.css` until the elements are upgraded, so that a tree does not flash fully expanded while the page loads. Items with the `expanded` attribute show their group from the start.
- f049030: Keep the `tabindex` that the page sets on `hp-dialog-trigger`, `hp-alert-dialog-trigger`, `hp-drawer-trigger`, `hp-collapsible-trigger` and `hp-accordion-trigger`. Before, each of them replaced it with `0` every time it was connected. For example, `tabindex="-1"` on a trigger that wraps a native button did not remove the second tab stop. A trigger without `tabindex` still gets `tabindex="0"`.

  Inside `hp-toolbar`:
  - One of these five triggers that is moved within the toolbar keeps the `tabindex` that the toolbar wrote, so the move no longer adds a second tab stop. A trigger that is removed and inserted again later still adds one until an item gets focus, as before.
  - A trigger that leaves a toolbar gets back the `tabindex` it would have outside: the one of the page, or `0` if there was none. This now also holds for a trigger that was enabled inside the toolbar. `hp-navigation-menu-trigger`, and the select, dropdown menu, popover and tooltip triggers when they had `role="button"` or `role="combobox"`, kept the `-1` that they got there.

  With `hp-toolbar`, all this needs the `@headless-primitives/toolbar` of this release: with an older one, a trigger that leaves the toolbar can keep `-1`.

  What stays as before:
  - A trigger taken out of an `hp-toolbar` that is itself no longer in the document, and a copy made with `cloneNode`, keep the `-1`, as every other toolbar item does.
  - A trigger gets `0` in place of the `tabindex` of the page when it leaves as the tab stop of the toolbar, and when it leaves while it is disabled. So does one of the five triggers above that has `disabled`, `role` and `tabindex` in the markup, when it is defined before `hp-toolbar` or inserted into a toolbar that is already there.
  - A trigger whose `tabindex` was removed gets `0` the next time it is connected.

  `@headless-primitives/utils` adds the internal `takeTabindexOutsideToolbar()`, which `hp-toolbar` uses to read that value. The other trigger packages change only because they bundle `syncTriggerTabindex()`.

- e7718bf: Publish `base.css`, so that `@headless-primitives/utils/base.css` can be imported.
- e7718bf: Stop publishing the declaration file of the unit tests.
- f739636: Give `hp-popover-content` a width in `base.css` that does not depend on its position: `max-content`, up to `100vw - 16px`. Before, text near the right edge wrapped again after the popover was placed, and could cover the trigger.

  It also gets `box-sizing: border-box`. Without a `border-box` reset in your page, the padding and border of the content are now part of its `width`, `min-width` and `max-width`. For example, the 200px minimum of `@headless-primitives/styles` was 234px in total.

  If you set `width` or `max-width` on `hp-popover-content` from a CSS `@layer`, as Tailwind v4 utilities do, this rule now wins because `base.css` is unlayered. Mark yours as `!important` (`w-80!` in Tailwind v4).

## 1.1.0

### Minor Changes

- Audit pass: P0/P1 fixes, ADR 0011 pattern normalization, WAI-ARIA APG improvements, AbortSignal cleanup, and shared overlay-position utility.

  All packages bump in lockstep so consumers can pin a single version across the suite.

  ### `utils` — new public APIs
  - `HeadlessElement.signal`: per-connect AbortSignal, auto-aborted on `disconnectedCallback`. Use as `addEventListener(..., { signal: this.signal })` for leak-free cleanup.
  - `getScrollParents(el)` and `startPositionLoop(compute, signal)`: shared overlay positioning helpers (extracted from `popover`, `dropdown-menu`, `context-menu`, `select`).

  ### Bug fixes (P0/P1)
  - `popover`: removed inconsistent modal semantics (`aria-modal` + FocusTrap); trigger now exposes `aria-haspopup="dialog"`. Document/scroll listeners migrated to per-open `AbortController`.
  - `select`: no more duplicate `hp-open`/`hp-close` events on re-sync.
  - `switch`: `aria-disabled="false"` is now removed (was always written).
  - `toggle-group`, `context-menu`: keyboard activation no longer dispatches a synthetic `new CustomEvent`; click-outside no longer closes the menu when clicking the trigger.
  - `scroll-area`: drag listeners no longer leak; double-rAF replaces a brittle `setTimeout(50)`.
  - `checkbox`: indeterminate / `checked` attribute now syncs from authored HTML.
  - `pin-input`: per-input listeners cleaned up on disconnect.
  - `radio-group`, `accordion`: `slotchange` and `hp-trigger-click` listeners now have proper cleanup.
  - `avatar`: removed inline `style.opacity` from fallback; `_img.onload/onerror` migrated to `addEventListener` with signal.

  ### Pattern normalization (ADR 0011)

  `button`, `collapsible`, `breadcrumb`, `accordion-item`, `tabs`, `toggle`, `tab`: ARIA/state sync now uses the canonical getter/setter + `_sync()` pattern (synchronous in setter when connected, plus `requestAnimationFrame` re-sync in `connectedCallback`). No more `updated()` / `willUpdate()` for ARIA sync — works correctly in happy-dom and VitePress.

  ### VitePress timing

  `label`, `separator`, `tooltip`: `connectedCallback` now uses synchronous + double-rAF sync, fixing missed initial render in VitePress.

  ### Accessibility (WAI-ARIA APG)
  - **`tabs`**: tabs and panels now have auto-generated IDs; `aria-controls` (tab → panel) and `aria-labelledby` (panel → tab) are wired automatically.
  - **`tree-item`**: `aria-level`, `aria-setsize`, `aria-posinset` computed from DOM hierarchy.
  - **`toggle-group[type=single]`**: now `role="radiogroup"` with items as `role="radio"` + `aria-checked` (was `group` + `aria-pressed`). `type="multiple"` keeps `group` + `aria-pressed`. **⚠️ Visible change**: consumers that styled or queried by `[role=group]` on a single-select group will need to update selectors.
  - **`stepper`**: active item gets `aria-current="step"`.
  - **`dialog`, `drawer`, `popover`**: new `*-title` and `*-description` parts; if present, content automatically gets `aria-labelledby` / `aria-describedby`.

  ### Refactor

  `popover`, `dropdown-menu`, `context-menu`, `select`: migrated to the shared `overlay-position` utility and per-open `AbortController` for global listener cleanup. ~120 lines of duplication removed.

## 1.0.0

### Major Changes

- initial release of headless primitives
