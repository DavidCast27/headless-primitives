import { HeadlessToggle } from "@headless-primitives/toggle";
import { HeadlessElement, customElement, oneOf } from "@headless-primitives/utils";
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

const isShown = (el: Element) =>
  !el.closest("[inert]") && (el.checkVisibility?.({ checkVisibilityCSS: true }) ?? true);

// React and Vue assign the text of the attribute, and null or undefined to clear it. JSX such as
// `value={on && "a"}` assigns false.
function parseValue(value: ToggleGroupValue): string[] {
  if (Array.isArray(value)) return [...value];
  return String(value === false ? "" : (value ?? ""))
    .split(",")
    .filter((v) => v.trim());
}

@customElement("hp-toggle-group")
export class HeadlessToggleGroup extends HeadlessElement {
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
  }

  @property({ type: Boolean, reflect: true }) disabled = false;
  @property({ type: Boolean, reflect: true }) required = false;

  private _value: string[] = [];
  private _lastUsed: Element | null = null;
  private _observer: MutationObserver | null = null;
  private _checkPending = false;

  // Lit has to know it, to apply a value that was set before the element is defined. The
  // attribute is only read when the group connects.
  @property({ attribute: false })
  get value(): string[] {
    return [...this._value];
  }
  set value(val: ToggleGroupValue) {
    this._value = parseValue(val);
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
    // Without the attribute, keep a value assigned as a property before connecting.
    if (valueAttr !== null) this._value = parseValue(valueAttr);

    this.addEventListener("hp-toggle-press", this._resolvePressOwner, {
      capture: true,
      signal: this.signal,
    });
    this.addEventListener("hp-toggle-press", this._handleTogglePress as EventListener, {
      signal: this.signal,
    });
    this.addEventListener("keydown", this._handleKeyDown, { signal: this.signal });
    this.addEventListener("slotchange", () => this._updateToggles(), { signal: this.signal });
    this.addEventListener("focusin", this._handleFocusIn, { signal: this.signal });
    this.addEventListener("focusout", this._handleFocusOut, { signal: this.signal });
    document.addEventListener("keydown", this._handleTab, { capture: true, signal: this.signal });
    this._observer = new MutationObserver(this._handleMutations);
    this._observer.observe(this, { subtree: true, childList: true, attributes: true });

    // Set aria-orientation immediately
    this.setAttribute("aria-orientation", this.orientation);

    // Double rAF to ensure children are upgraded in dynamic injection contexts
    requestAnimationFrame(() => requestAnimationFrame(() => this._updateToggles()));
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._observer?.disconnect();
  }

  attributeChangedCallback(name: string, old: string | null, next: string | null) {
    super.attributeChangedCallback(name, old, next);
    if (!this.isConnected || old === next) return;
    if (name === "orientation") {
      this.setAttribute("aria-orientation", this.orientation);
    }
    if (name === "disabled") {
      this._updateToggles();
    }
    if (name === "type" || name === "required") {
      this._updateToggles();
    }
  }

  private _updateToggles() {
    // Like a native fieldset, it also reaches the toggles of nested groups
    this.querySelectorAll<HeadlessToggle>("hp-toggle").forEach(syncDisabled);
    this.setAttribute("aria-orientation", this.orientation);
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
    this._getToggles().forEach((toggle) => {
      const isPressed = this._value.includes(toggle.value);
      if (typeof toggle.setPressed === "function") toggle.setPressed(isPressed);
    });
    this._syncTabStop();
  }

  // Without the toggles of a nested group, which manages its own.
  private _getToggles(): HeadlessToggle[] {
    const toggles = Array.from(this.querySelectorAll<HeadlessToggle>("hp-toggle"));
    return toggles.filter((t) => t.closest("hp-toggle-group") === this);
  }

  // Each toggle writes its own tabindex from its pressed state alone. Only the
  // group can tell which one has to be the tab stop, so it corrects them.
  private _syncTabStop() {
    // An enclosing toolbar has a single tab stop for all its items
    if (!this.isConnected || this.closest("hp-toolbar")) return;
    const toggles = this._getToggles();
    const stop = this._findTabStop(toggles);
    for (const toggle of toggles) {
      if (toggle !== stop && isDisabled(toggle)) {
        toggle.removeAttribute("tabindex");
        continue;
      }
      const tabindex = toggle === stop ? "0" : "-1";
      if (toggle.getAttribute("tabindex") !== tabindex) toggle.setAttribute("tabindex", tabindex);
    }
  }

  private _findTabStop(toggles: HeadlessToggle[]): HeadlessToggle | undefined {
    if (this.hasAttribute("disabled")) return undefined;
    const enabled = toggles.filter((t) => !isDisabled(t));
    const shown = enabled.filter(isShown);
    // In a hidden group, keep one for when it is shown
    const usable = shown.length > 0 ? shown : enabled;

    const { activeElement } = this.getRootNode() as Document | ShadowRoot;
    const focused = usable.find((t) => t.contains(activeElement));
    const last = usable.find((t) => t === this._lastUsed);
    const pressed = usable.find((t) => t.getAttribute("data-state") === "on");
    // APG: a radio group is entered through its checked radio
    const entry = this.type === "single" ? (pressed ?? last) : (last ?? pressed);
    return focused ?? entry ?? usable[0];
  }

  // Keeps the previous one when the target is another control or belongs to a
  // nested group.
  private _remember(target: EventTarget | null) {
    const toggle = (target as Element).closest("hp-toggle");
    if (toggle?.closest("hp-toggle-group") === this) this._lastUsed = toggle;
  }

  private _handleFocusIn = (event: FocusEvent) => {
    this._remember(event.target);
    this._syncTabStop();
  };

  private _handleFocusOut = (event: FocusEvent) => {
    if (!this.contains(event.relatedTarget as Node | null)) this._syncTabStop();
  };

  // Checking once per frame keeps the page responsive even if other code
  // answers each write with another one.
  private _handleMutations = () => {
    if (this._checkPending) return;
    this._checkPending = true;
    requestAnimationFrame(() => {
      this._checkPending = false;
      this._syncTabStop();
    });
  };

  // Changes outside the group (an ancestor, a stylesheet) are not observed, so
  // check again right before the browser moves focus.
  private _handleTab = (event: KeyboardEvent) => {
    if (event.key === "Tab") this._syncTabStop();
  };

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
    this._remember(event.target);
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
    this.setAttribute("value", newValue.join(","));
    this._syncToggles();
    this.emit("change", { value: [...this._value] });
  }

  private _handleKeyDown = (event: KeyboardEvent) => {
    if (this.disabled) return;
    // Focusing a toggle that is not usable does nothing, so navigation would get
    // stuck on it.
    const toggles = this._getToggles().filter(
      (t) => !isDisabled(t) && (t === event.target || isShown(t)),
    );
    const currentIndex = toggles.indexOf(event.target as HeadlessToggle);
    if (currentIndex === -1) return;

    let nextIndex = -1;
    switch (event.key) {
      case "ArrowDown":
        if (this.orientation === "horizontal") return;
        event.preventDefault();
        nextIndex = (currentIndex + 1) % toggles.length;
        break;
      case "ArrowRight":
        if (this.orientation === "vertical") return;
        event.preventDefault();
        nextIndex = (currentIndex + 1) % toggles.length;
        break;
      case "ArrowUp":
        if (this.orientation === "horizontal") return;
        event.preventDefault();
        nextIndex = (currentIndex - 1 + toggles.length) % toggles.length;
        break;
      case "ArrowLeft":
        if (this.orientation === "vertical") return;
        event.preventDefault();
        nextIndex = (currentIndex - 1 + toggles.length) % toggles.length;
        break;
      case "Home":
        event.preventDefault();
        nextIndex = 0;
        break;
      case "End":
        event.preventDefault();
        nextIndex = toggles.length - 1;
        break;
      case " ":
      case "Enter":
        event.preventDefault();
        this._togglePressByValue((event.target as HeadlessToggle).value);
        return;
    }
    if (nextIndex !== -1) toggles[nextIndex].focus();
  };
}
