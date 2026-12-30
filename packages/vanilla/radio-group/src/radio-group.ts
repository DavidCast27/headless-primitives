import { FormAssociatedElement, HeadlessElement, customElement } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";

// The outer group also disables the radios of the ones nested in it.
function isInDisabledGroup(radio: Element): boolean {
  let group = radio.parentElement?.closest<HeadlessRadioGroup>("hp-radio-group");
  while (group) {
    // Before the upgrade there is only the attribute.
    if (group["_isDisabled"] ?? group.hasAttribute("disabled")) return true;
    group = group.parentElement?.closest<HeadlessRadioGroup>("hp-radio-group");
  }
  return false;
}

@customElement("hp-radio-group")
export class HeadlessRadioGroup extends FormAssociatedElement {
  private _value = "";
  private _defaultValue: string | null = null;
  private _name = "";
  private _disabled = false;
  private _required = false;
  private _orientation: "horizontal" | "vertical" = "vertical";

  @property({ type: String, reflect: true, useDefault: true })
  get value(): string {
    return this._value;
  }
  set value(v: string) {
    this._value = v ?? "";
    if (this.isConnected) this._syncRadios();
  }

  @property({ type: String, reflect: true, useDefault: true })
  get name(): string {
    return this._name;
  }
  set name(v: string) {
    this._name = v ?? "";
    // Now, and not when Lit reflects it: the form reads the attribute.
    if ((this.getAttribute("name") ?? "") !== this._name) this.setAttribute("name", this._name);
  }

  /** The state of the group itself. A disabled fieldset around it does not change it. */
  @property({ type: Boolean, reflect: true })
  get disabled(): boolean {
    return this._disabled;
  }
  set disabled(v: boolean) {
    this._disabled = Boolean(v);
    // As in name.
    this.toggleAttribute("disabled", this._disabled);
    if (this.isConnected) this._updateRadios();
  }

  private get _isDisabled(): boolean {
    return this._disabled || this.isInDisabledFieldset;
  }

  @property({ type: Boolean, reflect: true })
  get required(): boolean {
    return this._required;
  }
  set required(v: boolean) {
    this._required = Boolean(v);
    if (this.isConnected) this._sync();
  }

  @property({ type: String, reflect: true, useDefault: true })
  get orientation(): "horizontal" | "vertical" {
    return this._orientation;
  }
  set orientation(v: "horizontal" | "vertical") {
    this._orientation = v || "vertical";
    if (this.isConnected) this._sync();
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "radio-group");
    // The attribute follows the selection, so it does not keep the default.
    this._defaultValue ??= this._value;
    if (!this.hasAttribute("role")) this.setAttribute("role", "radiogroup");
    this.addEventListener("hp-radio-select", this._handleRadioSelect as EventListener, {
      signal: this.signal,
    });
    this.addEventListener("keydown", this._handleKeyDown, { signal: this.signal });
    this.addEventListener("slotchange", () => this._updateRadios(), { signal: this.signal });
    this._sync();
    this._updateRadios();
    requestAnimationFrame(() => this._updateRadios());
  }

  override formDisabledCallback() {
    if (this.isConnected) this._updateRadios();
  }

  // As with native radios, neither of these reports a change.
  formResetCallback() {
    this.value = this._defaultValue ?? "";
  }

  formStateRestoreCallback(state: string) {
    this.value = state;
  }

  private _sync() {
    this.setAttribute("aria-orientation", this.orientation);
    if (this.required) {
      this.setAttribute("aria-required", "true");
    } else {
      this.removeAttribute("aria-required");
    }
  }

  // Without the radios of a nested group, which manages its own.
  private _getRadios(): HeadlessRadio[] {
    return this._getAllRadios().filter((radio) => radio.closest("hp-radio-group") === this);
  }

  private _getAllRadios(): HeadlessRadio[] {
    const byTag = Array.from(this.querySelectorAll("hp-radio")) as HeadlessRadio[];
    if (byTag.length > 0) return byTag;
    return Array.from(this.querySelectorAll('[data-hp-component="radio"]')) as HeadlessRadio[];
  }

  private _updateRadios() {
    // Like a native fieldset, disabled also reaches the radios of nested groups.
    // A radio that is not upgraded yet reads the state of the group when it connects.
    this._getAllRadios().forEach((radio) => radio["_syncInheritedDisabled"]?.());
    this._sync();
    this._syncRadios();
    // The tab stop of a nested group depends on which of its radios are disabled.
    this.querySelectorAll<HeadlessRadioGroup>("hp-radio-group").forEach((group) =>
      group["_syncRadios"]?.(),
    );
  }

  private _syncRadios() {
    const radios = this._getRadios();
    const isDisabled = (radio: HeadlessRadio) => radio.disabled ?? radio.hasAttribute("disabled");
    let hasTabStop = false;
    radios.forEach((radio) => {
      // Read value from attribute as fallback for timing issues
      const radioValue = radio.value || radio.getAttribute("value") || "";
      const isChecked = radioValue === this.value;
      if (typeof radio.setChecked === "function") radio.setChecked(isChecked);
      if (isChecked && !isDisabled(radio)) hasTabStop = true;
    });
    // APG: with nothing checked, the group is entered through its first usable radio.
    if (!hasTabStop) radios.find((radio) => !isDisabled(radio))?.setAttribute("tabindex", "0");
    // As with native radios, a checked radio that is disabled is not sent. In a disabled
    // group, all of them are.
    this.setFormValue(hasTabStop ? this._value : null, this._value);
  }

  private _handleRadioSelect = (event: CustomEvent) => {
    // The selection of a radio in a nested group bubbles up to here. The path is
    // the one at dispatch time and crosses shadow roots, unlike closest().
    const isGroup = (node: EventTarget) => (node as Element).localName === "hp-radio-group";
    if (event.composedPath().find(isGroup) !== this) return;
    this.value = event.detail.value;
    this._syncRadios();
    this.emit("change", { value: this.value });
  };

  private _handleKeyDown = (event: KeyboardEvent) => {
    if (this._isDisabled) return;
    const radios = this._getRadios().filter((r) => !r.disabled);
    const currentIndex = radios.indexOf(event.target as HeadlessRadio);
    if (currentIndex === -1) return;

    let nextIndex = -1;
    switch (event.key) {
      case "ArrowDown":
      case "ArrowRight":
        event.preventDefault();
        nextIndex = (currentIndex + 1) % radios.length;
        break;
      case "ArrowUp":
      case "ArrowLeft":
        event.preventDefault();
        nextIndex = (currentIndex - 1 + radios.length) % radios.length;
        break;
      case "Home":
        event.preventDefault();
        nextIndex = 0;
        break;
      case "End":
        event.preventDefault();
        nextIndex = radios.length - 1;
        break;
      case " ":
        // Cancelled also on the checked radio, so that the page does not scroll.
        event.preventDefault();
        if (!radios[currentIndex].checked) nextIndex = currentIndex;
        break;
    }

    if (nextIndex !== -1) {
      radios[nextIndex].focus();
      this.value = radios[nextIndex].value;
      this._syncRadios();
      this.emit("change", { value: this.value });
    }
  };
}

@customElement("hp-radio")
export class HeadlessRadio extends HeadlessElement {
  private _value = "";
  private _disabled = false;
  private _inheritedDisabled = false;
  private _reflecting = false;
  private _checked = false;
  // Set while connected. After the radio is removed, closest() no longer finds it.
  private _group: HeadlessRadioGroup | null = null;

  @property({ type: String, reflect: true, useDefault: true })
  get value(): string {
    return this._value;
  }
  set value(v: string) {
    this._value = v ?? "";
    this._syncGroup();
  }

  @property({ type: Boolean, reflect: true })
  get disabled(): boolean {
    return this._disabled || this._inheritedDisabled;
  }
  // Only the state of the radio: what the group adds goes to _inheritedDisabled.
  set disabled(v: boolean) {
    this._disabled = Boolean(v);
    if (this.isConnected) this._sync();
    this._syncGroup();
  }

  get checked() {
    return this._checked;
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "radio");
    if (!this.hasAttribute("role")) this.setAttribute("role", "radio");
    this.setAttribute("tabindex", "-1");
    this.addEventListener("click", this._handleClick, { signal: this.signal });
    this._syncInheritedDisabled();
    this._sync();
    // A group that is already connected has synced its radios without this one.
    this._group = this.closest<HeadlessRadioGroup>("hp-radio-group");
    this._syncGroup();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    const group = this._group;
    this._group = null;
    // The group may be left without its checked radio or its tab stop.
    if (group?.isConnected) group["_syncRadios"]?.();
  }

  attributeChangedCallback(name: string, old: string | null, next: string | null) {
    // Written by _reflectDisabled(), so it says nothing about the radio's own state.
    if (name === "disabled" && this._reflecting) return;
    super.attributeChangedCallback(name, old, next);
    // Removed by the consumer while the group is disabled.
    if (name === "disabled" && next === null && this.disabled) this._reflectDisabled();
  }

  private _syncInheritedDisabled() {
    const old = this.disabled;
    this._inheritedDisabled = isInDisabledGroup(this);
    if (this.disabled === old) return;
    this._reflectDisabled();
    this._sync();
  }

  // Lit would reflect it a microtask later.
  private _reflectDisabled() {
    this._reflecting = true;
    this.toggleAttribute("disabled", this.disabled);
    this._reflecting = false;
  }

  setChecked(val: boolean) {
    this._checked = val;
    this._sync();
  }

  // The group decides which radio is checked and which one holds the tab stop.
  private _syncGroup() {
    this._group?.["_syncRadios"]?.();
  }

  private _sync() {
    this.setAttribute("aria-checked", String(this._checked));
    this.setAttribute("tabindex", this._checked ? "0" : "-1");
    if (this.disabled) {
      this.setAttribute("aria-disabled", "true");
      this.removeAttribute("tabindex");
    } else {
      this.removeAttribute("aria-disabled");
    }
  }

  private _handleClick = () => {
    if (this.disabled || this._checked) return;
    this.emit("radio-select", { value: this.value });
  };
}
