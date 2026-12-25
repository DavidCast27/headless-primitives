# Menubar and shared menu engine

Issue: [#57](https://github.com/DavidCast27/headless-primitives/issues/57). Status: approved on 2026-12-25.

## Intent

Add `hp-menubar`, a desktop-style menu bar (File / Edit / View) that follows the
[APG menubar pattern](https://www.w3.org/WAI/ARIA/apg/patterns/menubar/).

The issue assumes the panel and item logic of `dropdown-menu` can be reused. It cannot: the logic is
private, bound to its own tags, and has no submenus, checkable items or typeahead. It also never
focuses its items. The menu behavior therefore goes into a shared engine in `utils`, and `menubar`
is its first consumer.

## Goals

- The anatomy of the issue, plus `hp-menubar-radio-group` and without `hp-menubar-separator`.
- Real DOM focus on triggers and items, not `aria-activedescendant`.
- An engine that `dropdown-menu` and `context-menu` can adopt later without API changes.

## Non-goals

- Migrating `dropdown-menu` or `context-menu`. Each gets its own PR.
- Fixing the dialog bug with bubbling `hp-close` events (#83).
- Vertical menubars, arrows, and portals.

## Approaches

| Approach                              | Trade-off                                                |
| ------------------------------------- | -------------------------------------------------------- |
| **Shared engine in `utils` (chosen)** | More design now; one implementation for three components |
| Everything inside `menubar`           | Faster; leaves a third menu implementation to maintain   |
| Depend on `dropdown-menu`             | Registers its tags and inherits its focus model          |

## Anatomy

| Element                    | Role               | Properties                                        |
| -------------------------- | ------------------ | ------------------------------------------------- |
| `hp-menubar`               | `menubar`          | `value` (open menu, `""` when closed), `disabled` |
| `hp-menubar-menu`          | `none`             | `value` (generated when missing)                  |
| `hp-menubar-trigger`       | `menuitem`         | `disabled`                                        |
| `hp-menubar-content`       | `menu`             | none                                              |
| `hp-menubar-item`          | `menuitem`         | `value`, `disabled`                               |
| `hp-menubar-checkbox-item` | `menuitemcheckbox` | `value`, `checked`, `disabled`                    |
| `hp-menubar-radio-group`   | `group`            | `value`                                           |
| `hp-menubar-radio-item`    | `menuitemradio`    | `value`, `disabled`                               |
| `hp-menubar-sub`           | `none`             | `open`                                            |
| `hp-menubar-sub-trigger`   | `menuitem`         | `disabled`                                        |
| `hp-menubar-sub-content`   | `menu`             | none                                              |

```html
<hp-menubar aria-label="Main">
  <hp-menubar-menu value="file">
    <hp-menubar-trigger>File</hp-menubar-trigger>
    <hp-menubar-content>
      <hp-menubar-item value="new">New</hp-menubar-item>
      <hp-menubar-sub>
        <hp-menubar-sub-trigger>Share</hp-menubar-sub-trigger>
        <hp-menubar-sub-content>
          <hp-menubar-item value="email">Email</hp-menubar-item>
        </hp-menubar-sub-content>
      </hp-menubar-sub>
    </hp-menubar-content>
  </hp-menubar-menu>
</hp-menubar>
```

Separators are the existing `hp-separator`, which already has the role a menu needs. The `menubar`
package does not depend on it; consumers import it when they use it.

Checkable items are not `hp-checkbox` or `hp-radio`. Those are form controls: their roles are not
valid in a menu, `hp-checkbox` is its own tab stop, and arrow keys in `hp-radio-group` select while
moving. In a menu, arrows only move.

Triggers carry `aria-haspopup="menu"`, `aria-expanded` and `aria-controls`. Each panel is labelled by
its trigger. State is exposed through `data-state` (`open`/`closed`, `checked`/`unchecked`) and
`data-highlighted` on the focused item.

## Engine

`MenuController` lives in `packages/vanilla/utils/src/menu-controller.ts`. One instance drives one
panel. It is a plain class: it registers no elements and knows no tag names.

```typescript
interface MenuControllerOptions {
  content: HTMLElement;
  /** Opens this panel. Counts as inside for dismissal and receives focus on restore. */
  trigger?: HTMLElement;
  /** Defaults to the trigger's rectangle. */
  anchor?: () => DOMRect;
  placement: "bottom-start" | "inline-end";
  itemSelector: string;
  parent?: MenuController;
  onOpenChange(open: boolean): void;
  onActivate(item: HTMLElement, source: "pointer" | "enter" | "space"): void;
  onHighlight?(item: HTMLElement | null): void;
  /** Left/Right that no submenu consumed. Menubar moves to the adjacent menu. */
  onNavigateOut?(direction: "previous" | "next"): void;
  /** Whether a press or focus on an element outside the chain keeps the menu open. */
  isInside?(target: Node): boolean;
}

class MenuController {
  readonly isOpen: boolean;
  /** Top of the chain; `root.close()` closes everything. */
  readonly root: MenuController;
  open(focus?: "first" | "last" | "none"): void;
  close(options?: { restoreFocus?: boolean }): void;
  destroy(): void;
}
```

`anchor` returns a rectangle rather than an element so that `context-menu` can pass the cursor
position. A parent finds the submenu of an item by comparing it with each child's `trigger`.

Rules:

- **Ownership:** an item belongs to its closest `[role="menu"]`. Items are queried when needed and
  events are delegated from the panel, so nested items never activate twice and items added later
  work.
- **Submenus:** controllers form a chain through `parent`. Closing a panel closes its descendants.
  Opening a submenu closes its siblings.
- **Dismissal:** only the root of a chain listens on the document. An outside press or focus leaving
  the chain closes it without moving focus back. Listeners end with an `AbortSignal`.
- **Position:** coordinates are inline styles, recomputed with `startPositionLoop`. A panel flips to
  the opposite side when it does not fit and the other side does. By the same rule, a `bottom-start`
  panel aligns to the trigger's inline end when it does not fit aligned to the inline start, and an
  `inline-end` panel aligns its bottom to the trigger's bottom when it does not fit aligned to its top.
- **Typeahead:** printable characters match the start of the item text; the buffer resets after
  500 ms. A repeated character cycles through matches. Space activates unless a search is in progress.

`RovingTabindex` stays unchanged. It lacks orientation, RTL and disabled-item support, and changing
it would affect `toolbar`. The menubar handles its own trigger row.

## Behavior

| Key           | On a trigger                                               | In a panel                                                |
| ------------- | ---------------------------------------------------------- | --------------------------------------------------------- |
| Left / Right  | Previous / next trigger; keeps a menu open if one was open | Close / open a submenu, otherwise go to the adjacent menu |
| Down          | Open, focus first item                                     | Next item, wraps                                          |
| Up            | Open, focus last item                                      | Previous item, wraps                                      |
| Enter / Space | Open, focus first item                                     | Activate the item, or open the submenu                    |
| Home / End    | First / last trigger                                       | First / last item                                         |
| Escape        | Close the open menu                                        | Close this panel, focus its trigger                       |
| Tab           | Leave the menubar                                          | Close everything, continue from the menubar               |
| Character     | Matching trigger                                           | Matching item                                             |

- Left and Right are mirrored in RTL.
- Disabled triggers and items are skipped, as in the rest of the library. `disabled` also blocks
  opening through a click; setting `value` from code still works.
- The menubar always has exactly one tab stop while any trigger is enabled.
- Hovering a trigger switches menus only when one is already open.
- Hovering a sub-trigger opens its submenu after 100 ms. Leaving it closes after 300 ms, which leaves
  time to reach the panel diagonally.
- Activating an item moves focus to the top-level trigger, emits the events and then closes the whole
  chain. Focus moves first so that a dialog opened by a handler returns it to a visible element. If
  `hp-select` is prevented, focus goes back to the item unless a handler moved it. Space on a checkbox
  or radio item toggles it, keeps the menu open and leaves focus on the item.
- Removing the focused item from an open menu moves focus to its panel, or to the closest open one
  around it, so that the keyboard keeps working.

## Events

| Event             | Emitted by         | Detail                   |
| ----------------- | ------------------ | ------------------------ |
| `hp-value-change` | `hp-menubar`       | `{ value }`              |
| `hp-select`       | the activated item | `{ value, label, item }` |
| `hp-change`       | checkbox item      | `{ checked }`            |
| `hp-change`       | radio group        | `{ value }`              |

- Calling `preventDefault()` on `hp-select` keeps the menu open.
- Events fire for user actions only, not when a property is set from code.
- There is no `hp-open` or `hp-close`: an `hp-close` from a menubar inside a dialog would close the
  dialog (#83).

## Styles

- `base.css`: display and positioning only. Colors, spacing and shadows go in
  `styles/src/menubar.css`.
- Panels set no `overflow`, because it would clip nested submenus. The docs explain this limit for
  consumers who add scrolling.
- Closed panels are `display: none`. Panels that are only invisible still count as scrollable
  overflow, on the page or in a dialog around them. `data-state` changes before the item receives
  `focus()`, which updates styles, so the panel is displayed in time.
- Exit animations need `transition-behavior: allow-discrete` on `display`.

## Testing

- Vitest: the engine on its own, then the menubar (roles, tab stop, every key in the table, submenus,
  RTL, disabled items, typeahead, late items, events, properties set from JavaScript).
- A Chromium pass over the playground demo for focus, hover, flipping and dismissal. happy-dom has no
  layout and has hidden focus bugs in this repository before.

## Delivery

One branch, `feat/menubar`, with separate commits for the engine, the component, the styles, and the
docs and playground demo. An ADR records the shared engine. Changesets cover `menubar`, `utils` and
`styles`.

The diff will exceed 400 lines. If it is hard to review, the engine can be split into its own PR.
