import { HeadlessElement, customElement } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";

/**
 * Works in two modes, decided by its ancestors:
 * - standalone: the toggle owns `pressed`.
 * - inside `hp-toggle-group`: the group owns the state and drives it through
 *   `setPressed()`; the toggle only reports presses with `hp-toggle-press`.
 */
@customElement("hp-toggle")
export class HeadlessToggle extends HeadlessElement {
  @property({ type: String, reflect: true }) value = "";

  private _pressed = false;
  private _disabled = false;
  // Mode at the last connection, to detect moves into or out of a group.
  private _grouped?: boolean;
  // `pressed` attribute written while detached; only a standalone toggle adopts it.
  private _detachedPressed?: boolean;

  @property({ type: Boolean })
  get pressed(): boolean {
    return this._detachedPressed ?? this._pressed;
  }
  set pressed(v: boolean) {
    if (this._group) return;
    this.setPressed(Boolean(v));
  }

  @property({ type: Boolean })
  get disabled(): boolean {
    return this._disabled;
  }
  set disabled(v: boolean) {
    this._disabled = Boolean(v);
    // In a group only the `disabled` attribute drives the DOM.
    if (!this._group) this._sync();
  }

  private get _group(): (Element & { value?: string[] }) | null {
    return this.closest("hp-toggle-group");
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "toggle");
    const group = this._group;
    if (group) {
      if (this._grouped === false) this._joinGroup(group);
    } else {
      if (this._grouped) this._leaveGroup();
      this._pressed = this.pressed;
    }
    this._detachedPressed = undefined;
    this._grouped = group !== null;
    if (!this.hasAttribute("role")) this.setAttribute("role", "button");
    if (group) this.setAttribute("tabindex", "-1");
    this.addEventListener("click", this._handleClick);
    this.addEventListener("keydown", this._handleKeyDown);
    this._sync();
    requestAnimationFrame(() => {
      if (this.isConnected) this._sync();
    });
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener("click", this._handleClick);
    this.removeEventListener("keydown", this._handleKeyDown);
  }

  attributeChangedCallback(name: string, old: string | null, next: string | null) {
    // `pressed` is handled here, not by Lit: the setter is ignored inside a group,
    // while the attribute still applies there.
    if (name === "pressed") {
      if (old === next) return;
      if (this.isConnected) {
        this._pressed = next !== null;
        this._sync();
      } else if (!this._group) {
        this._detachedPressed = next !== null;
      }
      return;
    }
    super.attributeChangedCallback(name, old, next);
    if (name === "disabled" && this.isConnected && old !== next) this._sync();
  }

  /** Sets the state without emitting events. This is how a group drives its toggles. */
  setPressed(val: boolean) {
    this._detachedPressed = undefined;
    this._pressed = val;
    this._sync();
  }

  /** Standalone: flips `pressed`. In a group: asks the group, like a click. */
  toggle() {
    if (this.disabled) return;
    if (this._group) {
      this.emit("toggle-press", { value: this.value });
      return;
    }
    this.setPressed(!this.pressed);
    this.emit("change", { pressed: this.pressed });
  }

  // A press by the user. `hp-toggle-press` follows `hp-change`, so a listener
  // that owns the state can still override it with setPressed().
  private _activate() {
    if (this.disabled) return;
    const standalone = !this._group;
    this.toggle();
    if (standalone) this.emit("toggle-press", { value: this.value });
  }

  private _joinGroup(group: Element & { value?: string[] }) {
    this.removeAttribute("pressed");
    this._pressed = group.value?.includes(this.value) ?? false;
  }

  private _leaveGroup() {
    this.removeAttribute("aria-checked");
    this.removeAttribute("tabindex");
    this.setAttribute("role", "button");
  }

  private _sync() {
    const group = this._group;
    if (group) this._syncGrouped(group);
    else this._syncStandalone();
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
    if (this.hasAttribute("disabled")) {
      this.setAttribute("aria-disabled", "true");
      this.removeAttribute("tabindex");
    } else {
      this.removeAttribute("aria-disabled");
      this.setAttribute("tabindex", this._pressed ? "0" : "-1");
    }
  }

  private _syncStandalone() {
    this.toggleAttribute("pressed", this._pressed);
    this.toggleAttribute("disabled", this.disabled);
    this.setAttribute("aria-pressed", String(this._pressed));
    this.setAttribute("data-state", this._pressed ? "on" : "off");
    if (this.disabled) {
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
    if (this.disabled) {
      if (tabindex === "0") this.removeAttribute("tabindex");
    } else if (tabindex === null) {
      this.setAttribute("tabindex", this.closest("hp-toolbar") ? "-1" : "0");
    }
  }

  private _handleClick = (e: MouseEvent) => {
    if (!this._group) e.preventDefault();
    this._activate();
  };

  // In a group, hp-toggle-group handles Space and Enter.
  private _handleKeyDown = (e: KeyboardEvent) => {
    if (this._group || this.disabled) return;
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      if (!e.repeat) this._activate();
    }
  };
}
