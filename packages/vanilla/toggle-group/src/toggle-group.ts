import { HeadlessToggle } from "@headless-primitives/toggle";
import {
  FormAssociatedElement,
  ListFocus,
  ListNavigation,
  customElement,
  oneOf,
  type ListOptions,
} from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import type { ToggleGroupValue } from "./types.js";

// `<hp-toggle>` comes from @headless-primitives/toggle, inlined at build time.
// It registers the tag only if it is free.
export { HeadlessToggle };

// Toggles of an older, separately installed @headless-primitives/toggle that a group
// disabled. They cannot tell the state of the group from their own.
const disabledByGroup = new WeakSet<Element>();

function syncDisabled(toggle: HeadlessToggle) {
  if (typeof toggle["_syncInheritedDisabled"] === "function") {
    toggle["_syncInheritedDisabled"]();
  } else if (!toggle.matches(":defined")) {
    // It reads the state of the group when it is upgraded.
  } else if (toggle.closest("hp-toggle-group[disabled]")) {
    if (toggle.disabled || toggle.hasAttribute("disabled")) return;
    disabledByGroup.add(toggle);
    toggle.setAttribute("disabled", "");
  } else if (disabledByGroup.delete(toggle)) {
    toggle.removeAttribute("disabled");
  }
}

// The element is registered once for each page, so this holds for all its toggles. The ones
// of an older package do not call `_handleToggleChange()`.
const togglesReport = "_reportToGroup" in HeadlessToggle.prototype;

// On a group whose `aria-disabled` it wrote, and not the author. A copy brings both.
const DISABLED_MARKER = "data-hp-auto-disabled";

// How many times the entries are computed at once for the toggles that change in the same task.
// Each time reads the whole group, so hundreds of toggles added one by one would take too long.
const CHANGES_AT_ONCE = 20;

// The group that takes each press and the target it was found from. `slotted`
// is set when no group is around the toggle: it only reaches groups through a slot.
const pressOwners = new WeakMap<
  Event,
  { target: EventTarget; owner: EventTarget; slotted: boolean }
>();

// The nearest group around the toggle, also from inside the shadow root of a wrapper.
function findGroupAround(toggle: Element): Element | null {
  for (let el: Element | undefined = toggle; el; el = (el.getRootNode() as ShadowRoot).host) {
    const group = el.closest("hp-toggle-group");
    if (group) return group;
  }
  return null;
}

// A toggle of an older package only knows its attribute, and a fieldset does not disable it.
const isDisabled = (toggle: HeadlessToggle) =>
  toggle["_isDisabledInGroup"] ?? toggle.hasAttribute("disabled");

// React and Vue assign the text of the attribute, and null or undefined to clear it. JSX such as
// `value={on && "a"}` assigns false.
function parseValue(value: ToggleGroupValue): string[] {
  if (Array.isArray(value)) return [...value];
  return String(value === false ? "" : (value ?? ""))
    .split(",")
    .filter((v) => v.trim());
}

@customElement("hp-toggle-group")
export class HeadlessToggleGroup extends FormAssociatedElement {
  private _orientation: "horizontal" | "vertical" = "horizontal";
  private _type: "single" | "multiple" = "single";

  @property({ type: String, reflect: true, useDefault: true })
  get orientation(): "horizontal" | "vertical" {
    return this._orientation;
  }
  set orientation(v: "horizontal" | "vertical") {
    this._orientation = oneOf(v, ["horizontal", "vertical"], "horizontal");
  }

  @property({ type: String, reflect: true, useDefault: true })
  get type(): "single" | "multiple" {
    return this._type;
  }
  set type(v: "single" | "multiple") {
    this._type = v || "single";
    if (this.isConnected) this._syncFormValue();
  }

  @property({ type: Boolean, reflect: true }) required = false;

  private _value: string[] = [];
  private _defaultValue: string[] | null = null;
  private _toggleObserver: MutationObserver | null = null;
  // The toggles that have an entry in the form, with its value.
  private _sent = new Map<HeadlessToggle, string | null>();
  private _changes = 0;
  private _isStale = false;
  private _isWaiting = false;
  private _isUpdating = false;

  private _list: ListOptions = {
    root: this,
    items: () => this._getToggles(),
    orientation: () => this.orientation,
    // Not by `aria-disabled` alone: that toggle still reacts to the mouse
    isDisabled: (toggle) => this.isDisabled || isDisabled(toggle as HeadlessToggle),
  };
  private _navigation = new ListNavigation(this._list);
  private _focus = new ListFocus({
    list: this._list,
    // An enclosing toolbar has a single tab stop for all its items
    mode: () => (this.closest("hp-toolbar") ? "focus-only" : "tab-stop"),
    entry: (lastUsed) => {
      const allPressed = this._getToggles().filter((t) => t.getAttribute("data-state") === "on");
      const pressed = allPressed.find((t) => this._navigation.isUsable(t)) ?? allPressed[0];
      // APG: a radio group is entered through its checked radio
      return this.type === "single" ? pressed : (lastUsed ?? pressed);
    },
    itemValue: (toggle) => (toggle as HeadlessToggle).value,
  });

  // Lit has to know it, to apply a value that was set before the element is defined. The
  // attribute is only read when the group connects, and then follows the value.
  @property({ attribute: false })
  get value(): string[] {
    return [...this._value];
  }
  set value(val: ToggleGroupValue) {
    this._value = parseValue(val);
    if (this.hasAttribute("value")) this._writeAttribute();
    this._syncToggles();
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "toggle-group");
    // APG: radiogroup for single-select, group for multi-select
    if (!this.hasAttribute("role")) {
      this.setAttribute("role", this.type === "single" ? "radiogroup" : "group");
    }

    const valueAttr = this.getAttribute("value");
    // Without the attribute, keep a value assigned as a property before connecting. One with the
    // text of the value has nothing new, as when the group moves.
    if (valueAttr !== null && valueAttr !== this._value.join(",")) {
      this._value = parseValue(valueAttr);
    }
    this._defaultValue ??= this._value;

    this.addEventListener("hp-toggle-press", this._resolvePressOwner, {
      capture: true,
      signal: this.signal,
    });
    this.addEventListener("hp-toggle-press", this._handleTogglePress as EventListener, {
      signal: this.signal,
    });
    this.addEventListener("keydown", this._handleKeyDown, { signal: this.signal });
    this._focus.connect();
    if (!togglesReport) this._observeToggles();

    // Set aria-orientation immediately
    this.setAttribute("aria-orientation", this.orientation);
    this._syncAriaDisabled();
    this._syncFormValue();

    // Double rAF to ensure children are upgraded in dynamic injection contexts
    requestAnimationFrame(() => requestAnimationFrame(() => this._updateToggles()));
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._focus.disconnect();
    this._toggleObserver?.disconnect();
  }

  override formDisabledCallback() {
    if (this.isConnected) this._updateToggles();
  }

  // As with native checkboxes, neither of these reports a change.
  formResetCallback() {
    this.value = this._defaultValue ?? [];
  }

  formStateRestoreCallback(state: string, mode?: "restore" | "autocomplete") {
    this.value = mode === "autocomplete" ? state : JSON.parse(state);
  }

  attributeChangedCallback(name: string, old: string | null, next: string | null) {
    super.attributeChangedCallback(name, old, next);
    if (!this.isConnected || old === next) return;
    if (name === "orientation") {
      this.setAttribute("aria-orientation", this.orientation);
    }
    // The entries have the name inside.
    if (name === "name") this._syncFormValue();
    if (name === "type" || name === "required") {
      this._updateToggles();
    }
  }

  private _updateToggles() {
    // Like a native fieldset, it also reaches the toggles of nested groups
    this._isUpdating = true;
    this.querySelectorAll<HeadlessToggle>("hp-toggle").forEach(syncDisabled);
    this._isUpdating = false;
    this.setAttribute("aria-orientation", this.orientation);
    this._syncAriaDisabled();
    if (this.hasAttribute("required")) {
      this.setAttribute("aria-required", "true");
    } else {
      this.removeAttribute("aria-required");
    }
    // APG: type="single" is semantically a radiogroup; type="multiple" stays role=group
    this.setAttribute("role", this.type === "single" ? "radiogroup" : "group");
    this._syncToggles();
  }

  private _syncToggles() {
    const values = new Set(this._value);
    this._getToggles().forEach((toggle) => {
      const isPressed = values.has(toggle.value);
      if (typeof toggle.setPressed === "function") toggle.setPressed(isPressed);
    });
    this._focus.sync();
    this._syncFormValue();
  }

  private _syncAriaDisabled() {
    if (this.isDisabled) {
      if (this.getAttribute("aria-disabled") === "true") return;
      this.setAttribute("aria-disabled", "true");
      this.setAttribute(DISABLED_MARKER, "");
    } else if (this.hasAttribute(DISABLED_MARKER)) {
      this.removeAttribute("aria-disabled");
      this.removeAttribute(DISABLED_MARKER);
    }
  }

  // As with native checkboxes and radios: one entry for each pressed toggle, in the order of the
  // page, or only one with type="single". A disabled toggle is not sent.
  private _syncFormValue() {
    // Before its upgrade, a toggle has only the attribute.
    const valueOf = (toggle: HeadlessToggle) => toggle.value ?? toggle.getAttribute("value") ?? "";
    this._isStale = false;
    this._sent.clear();
    const data = new FormData();
    if (this.name && !this.isDisabled && this._value.length) {
      const values = new Set(this._value);
      for (const toggle of this._getToggles()) {
        const value = valueOf(toggle);
        if (!values.has(value) || isDisabled(toggle)) continue;
        this._sent.set(toggle, value);
        data.append(this.name, value);
        if (this.type === "single") break;
      }
    }
    this.setFormValue(this._sent.size ? data : null, JSON.stringify(this._value));
  }

  // A toggle calls it when it arrives, leaves, or changes its value or whether it is disabled.
  // Not private: TypeScript would not see that it is used.
  protected _handleToggleChange(toggle: HeadlessToggle, isLeaving = false) {
    if (this._isUpdating) return;
    const isOwn = toggle.closest("hp-toggle-group") === this;
    const isPressed = isOwn && this._value.includes(toggle.value);
    // Most of them change nothing here, and there can be many. One that is sent may not be pressed
    // yet: the group presses its first toggles two frames after it connects.
    if (!isPressed && !toggle.pressed && !this._sent.has(toggle)) return;
    if (isOwn && toggle.pressed !== isPressed) toggle.setPressed(isPressed);
    this._syncSoon();
    // It only moves, and connects again in its new place: the entries have to follow that order.
    if (isLeaving && isOwn) {
      if (this._sent.has(toggle)) this._sent.set(toggle, null);
      return;
    }
    // Of many that arrive or leave together, only the first one is news: the group read them all.
    const isSent = isPressed && !isDisabled(toggle) && !!this.name && !this.isDisabled;
    if (this._sent.get(toggle) === (isSent ? toggle.value : undefined)) return;
    if (this._changes++ < CHANGES_AT_ONCE) this._syncFormValue();
    else this._isStale = true;
  }

  // Once for all the toggles that change in the same task.
  private _syncSoon() {
    if (this._isWaiting) return;
    this._isWaiting = true;
    queueMicrotask(() => {
      this._isWaiting = false;
      this._changes = 0;
      if (!this.isConnected) return;
      this._focus.sync();
      if (this._isStale) this._syncFormValue();
    });
  }

  private _observeToggles() {
    this._toggleObserver ??= new MutationObserver(() => this._updateToggles());
    this._toggleObserver.observe(this, {
      childList: true,
      subtree: true,
      attributeFilter: ["value", "disabled"],
    });
  }

  // Without the toggles of a nested group, which manages its own.
  private _getToggles(): HeadlessToggle[] {
    const toggles = Array.from(this.querySelectorAll<HeadlessToggle>("hp-toggle"));
    return toggles.filter((t) => t.closest("hp-toggle-group") === this);
  }

  // Runs in the capture phase, before a listener can replace or move the toggle,
  // so that every group on the path agrees on the owner whenever it handles the
  // press. The first group to get here decides. Two kinds of group change the answer:
  // one in a closed shadow root, which sees a target that the outer ones cannot, and
  // one that a slotted toggle reaches after another, because it is nearer to it.
  private _resolvePressOwner = (event: Event) => {
    const target = event.composedPath()[0];
    const known = pressOwners.get(event);
    if (known?.target === target) {
      if (known.slotted) known.owner = this;
      return;
    }
    const group = findGroupAround(target as Element);
    pressOwners.set(event, { target, owner: group ?? this, slotted: !group });
  };

  private _handleTogglePress = (event: CustomEvent) => {
    // The press of a toggle in a nested group bubbles up to here.
    if (pressOwners.get(event)?.owner !== this) return;
    // A toggle of an older package does not know about the fieldset.
    if (this.isDisabled) return;
    const toggle = this._focus.itemOf(event);
    if (toggle) this._focus.markUsed(toggle);
    this._togglePressByValue(event.detail.value);
  };

  private _togglePressByValue(toggleValue: string) {
    let newValue: string[];

    if (this.type === "single") {
      newValue = this._value.includes(toggleValue) ? [] : [toggleValue];
    } else {
      newValue = this._value.includes(toggleValue)
        ? this._value.filter((v) => v !== toggleValue)
        : [...this._value, toggleValue];
    }

    this._value = newValue;
    this._writeAttribute();
    this._syncToggles();
    this.emit("change", { value: [...this._value] });
  }

  private _writeAttribute() {
    const text = this._value.join(",");
    if (this.getAttribute("value") !== text) this.setAttribute("value", text);
  }

  private _handleKeyDown = (event: KeyboardEvent) => {
    const toggle = this._focus.itemOf(event) as HeadlessToggle | null;
    // The keys of a control inside a toggle are not for the group
    if (!toggle || event.target !== toggle || this.isDisabled || isDisabled(toggle)) return;
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      this._togglePressByValue(toggle.value);
      return;
    }
    const next = this._navigation.next(event, toggle);
    if (next === undefined) return;
    event.preventDefault();
    if (next) this._focus.move(next);
  };
}
