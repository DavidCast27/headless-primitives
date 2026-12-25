import { HeadlessToggle } from "@headless-primitives/toggle";
import { HeadlessElement, customElement } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";

// `<hp-toggle>` comes from @headless-primitives/toggle, inlined at build time.
// It registers the tag only if it is free.
export { HeadlessToggle };

// Toggles of an older, separately installed @headless-primitives/toggle that a group
// disabled. They cannot tell the state of the group from their own.
const disabledByGroup = new WeakSet<Element>();

function syncDisabled(toggle: HeadlessToggle, disabled: boolean) {
  if (typeof toggle["_syncInheritedDisabled"] === "function") {
    toggle["_syncInheritedDisabled"]();
  } else if (!toggle.matches(":defined")) {
    // It reads the state of the group when it is upgraded.
  } else if (disabled) {
    if (toggle.disabled || toggle.hasAttribute("disabled")) return;
    disabledByGroup.add(toggle);
    toggle.setAttribute("disabled", "");
  } else if (disabledByGroup.delete(toggle)) {
    toggle.removeAttribute("disabled");
  }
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
    this._orientation = v || "horizontal";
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

  get value(): string[] {
    return [...this._value];
  }
  set value(val: string[]) {
    this._value = val;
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
    if (valueAttr !== null) this._value = valueAttr.split(",").filter((v) => v.trim());

    this.addEventListener("hp-toggle-press", this._handleTogglePress as EventListener, {
      signal: this.signal,
    });
    this.addEventListener("keydown", this._handleKeyDown, { signal: this.signal });
    this.addEventListener("slotchange", () => this._updateToggles(), { signal: this.signal });

    // Set aria-orientation immediately
    this.setAttribute("aria-orientation", this.getAttribute("orientation") || "horizontal");

    // Double rAF to ensure children are upgraded in dynamic injection contexts
    requestAnimationFrame(() => requestAnimationFrame(() => this._updateToggles()));
  }

  attributeChangedCallback(name: string, old: string | null, next: string | null) {
    super.attributeChangedCallback(name, old, next);
    if (!this.isConnected || old === next) return;
    if (name === "orientation") {
      this.setAttribute("aria-orientation", next === "vertical" ? "vertical" : "horizontal");
    }
    if (name === "disabled") {
      this._updateToggles();
    }
    if (name === "type" || name === "required") {
      this._updateToggles();
    }
  }

  private _updateToggles() {
    const toggles = Array.from(this.querySelectorAll("hp-toggle")) as HeadlessToggle[];
    // Like a native fieldset, it also reaches the toggles of nested groups
    toggles.forEach((toggle) => syncDisabled(toggle, this.hasAttribute("disabled")));
    this.setAttribute("aria-orientation", this.getAttribute("orientation") || "horizontal");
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
    const toggles = Array.from(this.querySelectorAll("hp-toggle")) as HeadlessToggle[];
    toggles.forEach((toggle) => {
      const isPressed = this._value.includes(toggle.value);
      if (typeof toggle.setPressed === "function") toggle.setPressed(isPressed);
    });
  }

  private _handleTogglePress = (event: CustomEvent) => {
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
    const toggles = Array.from(
      this.querySelectorAll("hp-toggle:not([disabled])"),
    ) as HeadlessToggle[];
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
