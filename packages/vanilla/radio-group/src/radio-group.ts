import {
  FormAssociatedElement,
  HeadlessElement,
  ListFocus,
  ListNavigation,
  customElement,
  type ListOptions,
} from "@headless-primitives/utils";
import { property } from "lit/decorators.js";

// Until it is defined, a toolbar does nothing for the group. Not with `:defined`, which happy-dom
// does not know.
const findToolbar = (group: Element) =>
  customElements.get("hp-toolbar") ? group.closest("hp-toolbar") : null;

// What hp-toolbar counts as a popup. It has its own tab stops, also inside a toolbar.
const POPUP =
  "[role='dialog'], [role='alertdialog'], [role='menu'], [role='listbox'], dialog, [popover]";

const isDisabled = (radio: HeadlessRadio) => radio.disabled ?? radio.hasAttribute("disabled");

// From the attribute while the radio is not upgraded.
const valueOf = (radio: HeadlessRadio) => radio.value || radio.getAttribute("value") || "";

// The outer group also disables the radios of the ones nested in it.
function isInDisabledGroup(radio: Element): boolean {
  let group = radio.parentElement?.closest<HeadlessRadioGroup>("hp-radio-group");
  while (group) {
    // Before the upgrade there is only the attribute.
    if (group["isDisabled"] ?? group.hasAttribute("disabled")) return true;
    group = group.parentElement?.closest<HeadlessRadioGroup>("hp-radio-group");
  }
  return false;
}

@customElement("hp-radio-group")
export class HeadlessRadioGroup extends FormAssociatedElement {
  private _value = "";
  private _defaultValue: string | null = null;
  private _required = false;
  private _orientation: "horizontal" | "vertical" = "vertical";
  private readonly _list: ListOptions = {
    root: this,
    items: () => this._getRadios(),
    // The toolbar moves with the arrows of its own direction.
    orientation: () => {
      const toolbar = this._toolbar;
      if (!toolbar) return "both";
      return toolbar.getAttribute("orientation") === "horizontal" ? "vertical" : "horizontal";
    },
  };
  private readonly _navigation = new ListNavigation(this._list);
  private readonly _focus = new ListFocus({
    list: this._list,
    mode: () => (this._toolbar ? "focus-only" : "tab-stop"),
    // APG: the checked radio, or the first one while none is. Not the last one used.
    entry: () =>
      this._findChecked() ?? this._getRadios().find((radio) => this._navigation.isUsable(radio)),
    itemValue: (item) => valueOf(item as HeadlessRadio),
  });

  @property({ type: String, reflect: true, useDefault: true })
  get value(): string {
    return this._value;
  }
  set value(v: string) {
    this._value = v ?? "";
    if (this.isConnected) this._syncRadios();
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
    this._focus.connect();
    this._updateRadios();
    requestAnimationFrame(() => this._updateRadios());
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._focus.disconnect();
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
    this._getRadios().forEach((radio) => radio.setChecked?.(this._isSelected(radio)));
    this._focus.sync();
    if (this._toolbar) this._moveToolbarStop();
    // As with native radios, a checked radio that is disabled is not sent. In a disabled
    // group, all of them are.
    const isSent = this._getRadios().some((each) => this._isSelected(each) && !isDisabled(each));
    this.setFormValue(isSent ? this._value : null, this._value);
  }

  private _isSelected(radio: HeadlessRadio) {
    return valueOf(radio) === this._value;
  }

  /** The checked radio, if the user can go to it. */
  private _findChecked(): HeadlessRadio | undefined {
    return this._getRadios().find(
      (radio) => this._isSelected(radio) && this._navigation.isUsable(radio),
    );
  }

  /** The toolbar around the group, which then owns the tab stop and some of the keys. */
  private get _toolbar(): Element | null {
    const toolbar = findToolbar(this);
    return toolbar?.contains(this.closest(POPUP)) ? null : toolbar;
  }

  // The toolbar decides whether its tab stop is in this group, and gives it to the first radio.
  // The user enters through the checked one.
  private _moveToolbarStop() {
    if (this._focus.current) return;
    const stop = this._getRadios().find((radio) => radio.getAttribute("tabindex") === "0");
    const checked = this._findChecked();
    if (!stop || !checked || stop === checked) return;
    stop.setAttribute("tabindex", "-1");
    checked.setAttribute("tabindex", "0");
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
    // Not the keys of what is inside a radio.
    const radio = this._getRadios().find((each) => each === event.target);
    if (!radio || isDisabled(radio)) return;
    const isInToolbar = this._toolbar !== null;

    if (event.key === " " || (event.key === "Enter" && isInToolbar)) {
      // Cancelled also on the checked radio, so that the page does not scroll.
      event.preventDefault();
      this._select(radio);
      return;
    }
    // The toolbar goes to its own ends.
    if (isInToolbar && (event.key === "Home" || event.key === "End")) return;

    const next = this._navigation.next(event, radio) as HeadlessRadio | null | undefined;
    if (next === undefined) return;
    event.preventDefault();
    // A toolbar around the popup of the group would also move the focus, and out of the popup
    // from the last radio.
    if (!isInToolbar && findToolbar(this)) event.stopPropagation();
    if (!next) return;
    this._focus.move(next);
    // APG: in a toolbar the user goes past the radios to reach the other items.
    if (!isInToolbar) this._select(next);
  };

  private _select(radio: HeadlessRadio) {
    if (radio.checked) return;
    this.value = valueOf(radio);
    this.emit("change", { value: this.value });
  }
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
    // In happy-dom, the group may not find the radio yet.
    if (this._group?.["_isSelected"]?.(this)) this.setChecked(true);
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
    if (this.disabled) {
      this.setAttribute("aria-disabled", "true");
      // So that a click does not focus it.
      this.removeAttribute("tabindex");
    } else {
      this.removeAttribute("aria-disabled");
      // The group or the toolbar around it gives the "0" to one of them.
      if (!this.hasAttribute("tabindex")) this.setAttribute("tabindex", "-1");
    }
  }

  private _handleClick = () => {
    if (this.disabled || this._checked) return;
    this.emit("radio-select", { value: this.value });
  };
}
