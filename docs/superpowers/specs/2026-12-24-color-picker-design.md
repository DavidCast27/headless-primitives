# Color Picker Design

**Issue:** [#71](https://github.com/DavidCast27/headless-primitives/issues/71)
**Status:** Approved on 2026-12-24

Items marked _(call)_ were chosen by the author of this document, not by the maintainer.

## Intent

Add `@headless-primitives/color-picker`: unstyled, accessible color primitives that work alone or synchronized by an optional root. Consumers assemble the picker they need instead of configuring a monolith. It is the stylable equivalent of `<input type="color">`; no existing component changes its color handling.

## Goals

- Five elements in one package: `hp-color-picker`, `hp-color-area`, `hp-color-slider`, `hp-color-swatch`, `hp-color-input`.
- One color model (HSB) across the area, sliders and events. The maintainer delegated this choice.
- Hue and saturation survive a trip through gray or black.
- Full mouse, touch, keyboard and screen reader operation.

## Non-goals

A built-in trigger and popup: the package provides the panel, and consumers compose it with `hp-popover` (approved by the maintainer).

Color wheel, P3 or wide gamut, EyeDropper, named CSS colors, RTL mirroring and vertical sliders _(call)_. All can be added later without breaking the API.

## Anti-goals

- A root listener receiving more than one `hp-change` per user action.
- Precision loss while dragging because state round-trips through a string.
- Visual decisions inside the component code.

## Approaches

1. **Shared state object (chosen, call).** Each primitive uses the state of its closest `hp-color-picker`, or creates its own when it stands alone. There is one code path for both cases and one place that emits.
2. **Event-only sync.** Children emit and the root pushes values back. It is loosely coupled, but `HeadlessElement.emit()` bubbles, so root listeners would see child and root events, and strings or partial channels would travel both ways.
3. **Lit context.** It is idiomatic, but adds a dependency and async updates, which conflict with the getter/setter and `_sync()` pattern (ADR 0011).

`hp-slider` is not a dependency. Its drag pattern is followed, but it lacks channels and Shift steps.

## Color state and conversion

- Channels: `h` 0-360, `s` 0-100, `b` 0-100, `a` 0-1. Stored unrounded; rounded only for display and serialization.
- `h` may be 360 so the thumb does not jump to the start. Conversion treats it as 0.
- Default color: `#000000`, matching `<input type="color">`.
- Formats: `hex`, `rgb`, `hsl`. Alpha is appended only when below 1: `#rrggbbaa`, `rgb(r g b / a)`, `hsl(h s% l% / a)`. This replaces the separate `hsla` format in the issue _(call)_.
- Parsing accepts 3, 4, 6 and 8 digit hex, and `rgb[a]()` / `hsl[a]()` in comma or space syntax.
- Setting an achromatic color keeps the previous hue; setting black also keeps the previous saturation.
- Assigning a string equal to the current serialized value is a no-op, so controlled usage does not lose precision.
- An invalid string is ignored and the previous color stays.
- Serialization to 8-bit formats rounds. "Lossless" applies to the channel state, not to strings.

### Ownership inside a picker _(call)_

- The picker is the only source of truth. The `value` of an area, slider or input inside it is ignored, both on connect and when assigned later; reading it returns the picker's color.
- Without a `value`, the picker uses the default color. Children never seed it, so the result does not depend on document order.
- A primitive that leaves a picker returns to its own `value`, or the default color. Joining a picker never changes that picker's color.
- A swatch is the exception: its `value` is always its own.

Conversion functions are pure, live in `src/color.ts`, and have no DOM dependency.

## Elements

### `hp-color-picker`

- `value`, `format` (default `hex`), `disabled`, `name`.
- Read-only `channels`, plus `setChannels(partial)`.
- With `name`, keeps a hidden input for form submission, as `hp-select` does. When disabled, that input is disabled too.
- `disabled` applies to every primitive inside.

### `hp-color-area`

- X is saturation and Y is brightness, with the maximum at the top.
- `value`, `disabled`, `saturation-label`, `brightness-label` (default to `Saturation` and `Brightness`).
- Builds a thumb containing two visually hidden native range inputs. Native inputs provide `role="slider"`, value semantics and touch screen reader adjustment. This replaces `role="application"` _(call)_.
- One input is in the tab order at a time. Left/Right change saturation and focus its input; Up/Down do the same for brightness.
- Arrows move 1, Shift+Arrow moves 10. Home/End change saturation by -10/+10; PageUp/PageDown change brightness by +10/-10.
- `aria-valuetext` announces both channels.

### `hp-color-slider`

- `channel`: `hue` (default), `saturation`, `brightness`, `alpha`. Also `value`, `disabled`, `label` (defaults to the channel name).
- `value` is the whole color string, not the channel number, on every element.
- One visually hidden native range input. Alpha is exposed as 0-100.
- Arrows move 1, Shift+Arrow and PageUp/PageDown move 10, Home/End go to the limits.

### `hp-color-swatch`

- `value`: optional. Without it, shows the current picker color.
- Not selectable by default: `role="img"`, labelled with the color string unless the consumer provides a label.
- `selectable`: `role="button"`, Enter/Space/click, `aria-pressed` and `data-state="on|off"` when it matches the current color. Inside a picker it sets the color.
- `selectable` outside a picker: a plain button without `aria-pressed` or `data-state`, because there is no current color to compare with _(call)_. It emits only `hp-select` with `{ value }`; the consumer owns the selection.

### `hp-color-input`

- `value`, `format` (defaults to the picker format, then `hex`), `disabled`, `label`.
- Uses the consumer's child `<input>` when present, otherwise creates one. An associated `<label>` or existing ARIA label wins over `label`.
- Commits on Enter and blur. Any supported format can be typed and is rewritten in the element's format.
- Invalid Enter keeps the text and sets `aria-invalid="true"`. Invalid blur restores the last valid color. Escape discards a pending edit and does not propagate only in that case.

## Events

| Event       | When                                                                                   |
| ----------- | -------------------------------------------------------------------------------------- |
| `hp-input`  | Every user-driven color change, including each drag move                               |
| `hp-change` | Committed value: pointer release, key press, text commit, swatch selection in a picker |
| `hp-select` | A selectable swatch outside a picker is activated; detail is `{ value }`               |

Detail of `hp-input` and `hp-change`: `{ value, format, channels: { h, s, b, a } }`.

Inside a picker only the root emits. Standalone primitives emit from themselves. Programmatic changes never emit. A gesture that ends on the starting color emits no `hp-change`. Colors are compared by channels, not by string _(call)_: moving hue on black emits, even though `value` is still `#000000`. `pointercancel` commits the last value, as in `hp-slider`.

## Styling contract

- Every primitive exposes `--hp-color-value`, `--hp-color-opaque` (color without alpha), `--hp-color-hue` and `--hp-color-saturation`. Area and slider also expose `--hp-color-x`, and the area `--hp-color-y`, as percentages for thumb position.
- State hooks: `data-disabled`, `data-dragging`, `data-channel`, `data-state`, and `data-hp-color-area-thumb` / `data-hp-color-slider-thumb`.
- `utils/src/base.css`: positioning, hidden inputs and `touch-action: none` only.
- `styles/color-picker.css`: gradients, checkerboard, sizes, focus ring and forced-colors support.

## Lifecycle constraints

- Define the root before its children so existing markup upgrades in the correct order.
- Primitives resolve their root on connect and release it on disconnect, so moving one between pickers works.
- Follow ADR 0011: getter/setter plus `_sync()`, called on connect and again in `requestAnimationFrame`.
- Pointer listeners are removed on disconnect.

## Deliverables

- ADR 0014 on composable versus monolithic architecture, in Spanish like the other ADRs.
- Package, Vitest tests, base and optional styles, changesets.
- Premium v2 docs page and playground demo, both including a button that opens the picker in `hp-popover`, and the registrations made in the skeleton PR (#77).
- One pull request to `main` for the component.

Tests cover conversion, achromatic preservation, keyboard, drag with a mocked `getBoundingClientRect`, synchronization, single emission, standalone use, form value, invalid input and reconnection. The playground demo is also checked in a real browser because happy-dom has no layout.

## Left to the builder

File split, internal names, the state subscription mechanism, exact example layouts and test organization.
