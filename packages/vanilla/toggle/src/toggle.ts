import {
  HeadlessElement,
  customElement,
  isDisabledByFieldset,
  watchFieldsets,
} from "@headless-primitives/utils";
import { property } from "lit/decorators.js";

/** What a toggle uses of the `hp-toggle-group` around it, once that is defined. */
type ToggleGroup = Element & {
  value?: string[];
  _handleToggleChange?(toggle: Element): void;
};

/**
 * Works in two modes, decided by its ancestors:
 * - standalone: the toggle owns `pressed`.
 * - inside `hp-toggle-group`: the group owns the state and drives it through
 *   `setPressed()`; the toggle only reports presses with `hp-toggle-press`.
 */
@customElement("hp-toggle")
class ToggleElement extends HeadlessElement {
  private _value = "";
  private _pressed = false;
  // Without what a disabled group adds, which goes to `_inheritedDisabled`.
  private _disabled = false;
  private _inheritedDisabled = false;
  private _wasInFieldset = false;
  // Mode at the last connection, to detect moves into or out of a group.
  private _grouped?: boolean;
  // Set while connected. After the toggle is removed, closest() no longer finds it.
  private _connectedGroup: ToggleGroup | null = null;
  // `pressed` written while detached. Only a standalone toggle adopts it: in a
  // group the group's value wins.
  private _detachedPressed?: boolean;
  private _reflecting = false;
  // Who wrote the `disabled` attribute, apart from a disabled group.
  private _disabledAttribute: "consumer" | "toggle" | null = null;

  @property({ type: String, reflect: true, useDefault: true })
  get value(): string {
    return this._value;
  }
  set value(v: string) {
    this._value = v ?? "";
    this._reportToGroup();
  }

  @property({ type: Boolean })
  get pressed(): boolean {
    if (!this.isConnected && !this._group) return this._detachedPressed ?? this._pressed;
    return this._pressed;
  }
  set pressed(v: boolean) {
    if (this._group) return;
    if (!this.isConnected) {
      this._detachedPressed = Boolean(v);
      return;
    }
    this.setPressed(v);
  }

  @property({ type: Boolean })
  get disabled(): boolean {
    return this._disabled || this._inheritedDisabled;
  }
  set disabled(v: boolean) {
    this._disabled = Boolean(v);
    // Before connection the attribute belongs to the consumer.
    if (!this.isConnected) return;
    this._reflectDisabled();
    this._sync();
    this._reportToGroup();
  }

  // `disabled` does not count the fieldset, as in a native control.
  private get _isDisabled(): boolean {
    return this.disabled || isDisabledByFieldset(this);
  }

  // hp-toggle-group reads it too, to know which toggles it has to skip.
  private get _isDisabledInGroup(): boolean {
    return this.hasAttribute("disabled") || isDisabledByFieldset(this);
  }

  private get _group(): ToggleGroup | null {
    return this.closest("hp-toggle-group");
  }

  constructor() {
    super();
    // Here, and in the capture phase, to run before the listeners that the page adds.
    this.addEventListener("click", this._blockClick, true);
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "toggle");
    const group = this._group;
    if (group) {
      if (this._grouped === false) this._joinGroup(group);
    } else {
      if (this._grouped) this._leaveGroup();
      this._pressed = this._detachedPressed ?? this._pressed;
    }
    this._detachedPressed = undefined;
    this._grouped = group !== null;
    this._syncInheritedDisabled();
    if (!this.hasAttribute("role")) this.setAttribute("role", "button");
    if (group) {
      this.setAttribute("tabindex", "-1");
    } else {
      // Every earlier write is in the state by now.
      this._reflect("pressed", this._pressed);
    }
    watchFieldsets(this, this._handleFieldsetChange, this.signal);
    this.addEventListener("click", this._handleClick);
    this.addEventListener("keydown", this._handleKeyDown);
    this._sync();
    this._connectedGroup = group;
    this._reportToGroup();
    requestAnimationFrame(() => {
      if (this.isConnected) this._sync();
    });
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._reportToGroup();
    this._connectedGroup = null;
    this.removeEventListener("click", this._handleClick);
    this.removeEventListener("keydown", this._handleKeyDown);
  }

  // `pressed` and `disabled` bypass Lit: it would call the setters, which write
  // to the DOM. Reading an attribute only updates state and never writes back.
  attributeChangedCallback(name: string, old: string | null, next: string | null) {
    if (name !== "pressed" && name !== "disabled") {
      super.attributeChangedCallback(name, old, next);
      return;
    }
    if (name === "disabled" && !this._reflecting) {
      // Before the same-value guard: the property can differ from the attribute
      // in a group, and writing the attribute again must restore it.
      this._disabled = next !== null;
      this._disabledAttribute = next !== null ? "consumer" : null;
      if (this._inheritedDisabled) this._reflect("disabled", true);
    }
    if (old === next) return;
    if (name === "pressed") {
      if (!this.isConnected) {
        if (!this._group) this._detachedPressed = next !== null;
        return;
      }
      this._detachedPressed = undefined;
      this._pressed = next !== null;
    }
    if (this.isConnected) this._sync();
    if (name === "disabled" && !this._reflecting) this._reportToGroup();
  }

  /** Sets the state without emitting events. This is how a group drives its toggles. */
  setPressed(val: boolean) {
    this._detachedPressed = undefined;
    this._pressed = Boolean(val);
    if (this.isConnected && !this._group) this._reflect("pressed", this._pressed);
    this._sync();
  }

  /** Standalone: flips `pressed`. In a group: asks the group, like a click. */
  toggle() {
    if (this._isDisabled) return;
    if (this._group) {
      this.emit("toggle-press", { value: this.value });
      return;
    }
    this.setPressed(!this.pressed);
    this.emit("change", { pressed: this.pressed });
  }

  private _reflect(name: "pressed" | "disabled", value: boolean) {
    if (this.hasAttribute(name) === value) return;
    this._reflecting = true;
    this.toggleAttribute(name, value);
    this._reflecting = false;
  }

  private _reflectDisabled() {
    if (this._disabled) this._disabledAttribute ??= "toggle";
    // In a group, the property does not remove the attribute that the consumer wrote.
    else if (!this._group || this._disabledAttribute === "toggle") this._disabledAttribute = null;
    this._reflect("disabled", this._inheritedDisabled || this._disabledAttribute !== null);
  }

  // Runs when it connects and when a group changes. Like a native fieldset, a
  // group also disables the toggles of the groups nested in it.
  private _syncInheritedDisabled() {
    const wasDisabled = this.disabled;
    this._inheritedDisabled = this.closest("hp-toggle-group[disabled]") !== null;
    this._reflectDisabled();
    // The group that changed can be one around the group of this toggle.
    if (this.disabled !== wasDisabled) this._reportToGroup();
  }

  private _handleFieldsetChange = () => {
    if (isDisabledByFieldset(this) === this._wasInFieldset) return;
    this._sync();
    this._reportToGroup();
  };

  // The group decides whether this toggle is pressed, and sends its value with the form.
  // One of an older version, or not defined yet, does not have the method.
  private _reportToGroup() {
    this._connectedGroup?.["_handleToggleChange"]?.(this);
  }

  // A press by the user. `hp-toggle-press` follows `hp-change`, so a listener
  // that owns the state can still override it with setPressed().
  private _activate() {
    if (this._isDisabled) return;
    const standalone = !this._group;
    this.toggle();
    if (standalone) this.emit("toggle-press", { value: this.value });
  }

  private _joinGroup(group: ToggleGroup) {
    this.removeAttribute("pressed");
    this._pressed = group.value?.includes(this.value) ?? false;
  }

  private _leaveGroup() {
    this.removeAttribute("aria-checked");
    this.removeAttribute("tabindex");
    this.setAttribute("role", "button");
  }

  private _sync() {
    this._wasInFieldset = isDisabledByFieldset(this);
    const group = this._group;
    if (group) this._syncGrouped(group);
    else if (this.isConnected) this._syncStandalone();
  }

  private _syncGrouped(group: Element) {
    // APG: in a single-select group the toggle is a radio. Read the attribute so
    // this works before the group upgrades.
    const isSingle = (group.getAttribute("type") ?? "single") === "single";
    this.setAttribute("role", isSingle ? "radio" : "button");
    if (isSingle) {
      this.setAttribute("aria-checked", String(this._pressed));
      this.removeAttribute("aria-pressed");
    } else {
      this.setAttribute("aria-pressed", String(this._pressed));
      this.removeAttribute("aria-checked");
    }
    this.setAttribute("data-state", this._pressed ? "on" : "off");
    if (this._isDisabledInGroup) {
      this.setAttribute("aria-disabled", "true");
      this.removeAttribute("tabindex");
    } else {
      this.removeAttribute("aria-disabled");
      this.setAttribute("tabindex", this._pressed ? "0" : "-1");
    }
  }

  private _syncStandalone() {
    this.setAttribute("aria-pressed", String(this._pressed));
    this.setAttribute("data-state", this._pressed ? "on" : "off");
    if (this._isDisabled) {
      this.setAttribute("aria-disabled", "true");
    } else {
      this.removeAttribute("aria-disabled");
    }
    this._syncTabindex();
  }

  // Only supplies the default. A value set by the consumer or by a managing
  // parent is never overwritten, and only "0" is withdrawn while disabled.
  // Inside hp-toolbar the default is "-1": the toolbar picks its own tab stop.
  private _syncTabindex() {
    if (!this.isConnected) return;
    const tabindex = this.getAttribute("tabindex");
    if (this._isDisabled) {
      if (tabindex === "0") this.removeAttribute("tabindex");
    } else if (tabindex === null) {
      this.setAttribute("tabindex", this.closest("hp-toolbar") ? "-1" : "0");
    }
  }

  // A disabled native button gets no click.
  private _blockClick = (e: MouseEvent) => {
    if (!this._isDisabled) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  };

  private _handleClick = () => {
    this._activate();
  };

  // In a group, hp-toggle-group handles Space and Enter.
  private _handleKeyDown = (e: KeyboardEvent) => {
    // Keys from focusable content inside the toggle belong to that content.
    if (e.target !== this || (e.key !== " " && e.key !== "Enter")) return;
    if (this._group) {
      // A group of an older version does not know about the fieldset.
      if (isDisabledByFieldset(this)) e.stopPropagation();
    } else if (!this._isDisabled) {
      e.preventDefault();
      if (!e.repeat) this._activate();
    }
  };
}

// Another copy of this element may own the tag already (toggle-group ships one).
// Export the class that is registered, so that `instanceof` holds.
export type HeadlessToggle = ToggleElement;
export const HeadlessToggle: typeof ToggleElement =
  (typeof customElements !== "undefined"
    ? (customElements.get("hp-toggle") as typeof ToggleElement | undefined)
    : undefined) ?? ToggleElement;
