import { HeadlessElement, customElement } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import type { ActivationSource } from "./internal.js";
import type { HeadlessMenubarMenu } from "./menubar-menu.js";
import type {
  MenubarCheckedChangeDetail,
  MenubarRadioChangeDetail,
  MenubarSelectDetail,
} from "./types.js";

/** What all items share: `value`, `disabled` and `hp-select`. */
abstract class MenubarItemBase extends HeadlessElement {
  private _value = "";
  private _disabled = false;

  @property({ type: String })
  get value(): string {
    return this._value;
  }
  set value(value: string | null) {
    this._value = String(value ?? "");
    if (this.isConnected) this.sync();
  }

  @property({ type: Boolean })
  get disabled(): boolean {
    return this._disabled;
  }
  set disabled(value: boolean) {
    this._disabled = Boolean(value);
    if (this.isConnected) this.sync();
  }

  connectedCallback() {
    super.connectedCallback();
    this.sync();
    requestAnimationFrame(() => this.sync());
  }

  /**
   * The item of a closed menu is hidden, so the trigger of its menu takes focus instead. A dialog
   * opened while focus was on the item returns focus to it this way.
   */
  focus(options?: FocusOptions): void {
    const menu = this.closest<HeadlessMenubarMenu>("hp-menubar-menu");
    if (menu?.content?.controller?.isOpen === false) menu.trigger?.focus(options);
    else super.focus(options);
  }

  /** @internal The panel calls it when the user activates the item. */
  activate(_source: ActivationSource, panel: HeadlessElement): void {
    this.select(panel);
  }

  /** Runs `change`, emits `hp-select` and closes the whole menu unless something keeps it open. */
  protected select(
    panel: HeadlessElement,
    { change, keepOpen = false }: { change?(): void; keepOpen?: boolean } = {},
  ) {
    // Read first, because a handler of the events may change the item or remove its submenu. From
    // the panel, because a click listener of the page may have removed the item already.
    const menu = panel.closest<HeadlessMenubarMenu>("hp-menubar-menu");
    const trigger = menu?.trigger;
    const detail: MenubarSelectDetail = {
      value: this._value,
      label: this.textContent?.trim() || null,
      item: this,
    };
    // Before the events: a dialog that a handler opens returns focus to where it was, and by then
    // the item is hidden.
    if (!keepOpen) trigger?.focus({ preventScroll: true });
    change?.();
    const wasRemoved = !this.isConnected && !panel.contains(this);
    const events = [this.emit("select", detail)];
    // From an item that was removed from its panel, the event did not reach the menu.
    if (wasRemoved) events.push(panel["emit"]("select", detail));
    if (keepOpen) return;
    // Read now, because a handler that takes out the trigger or the panel changes the controller.
    const controller = menu?.content?.controller;
    // A handler may have moved focus elsewhere or closed the menu. Focus that is nowhere was on
    // the trigger when a handler removed it. In a shadow root, `activeElement` is also null while
    // focus is outside the root, so the document tells whether it is nowhere.
    const { activeElement } = (menu ?? this).getRootNode() as Document | ShadowRoot;
    const isNowhere = (document.activeElement ?? document.body) === document.body;
    if (!events.some((event) => event.defaultPrevented)) {
      controller?.close({ restoreFocus: isNowhere || !!menu?.contains(activeElement) });
      return;
    }
    const isOnTrigger = activeElement === trigger || (!trigger?.isConnected && isNowhere);
    if (controller?.isOpen && isOnTrigger) this.focus({ preventScroll: true });
  }

  /** @internal */
  sync() {
    this.setAttribute("tabindex", "-1");
    if (this._disabled) this.setAttribute("aria-disabled", "true");
    else this.removeAttribute("aria-disabled");
  }

  protected syncChecked(checked: boolean) {
    this.setAttribute("aria-checked", String(checked));
    this.setAttribute("data-state", checked ? "checked" : "unchecked");
  }
}

/**
 * An action of a menu. Activating it closes the menu.
 *
 * @element hp-menubar-item
 *
 * @fires hp-select - The user activated the item; detail: { value, label, item }. Calling
 * `preventDefault()` keeps the menu open.
 */
@customElement("hp-menubar-item")
export class HeadlessMenubarItem extends MenubarItemBase {
  /** @internal */
  sync() {
    super.sync();
    this.setAttribute("data-hp-component", "menubar-item");
    this.setAttribute("role", "menuitem");
  }
}

/**
 * An option that is on or off. Space toggles it without closing the menu.
 *
 * @element hp-menubar-checkbox-item
 *
 * @fires hp-change - The user toggled the item; detail: { checked }
 * @fires hp-select - Follows `hp-change`; detail: { value, label, item }. Calling
 * `preventDefault()` keeps the menu open, but does not undo the change.
 */
@customElement("hp-menubar-checkbox-item")
export class HeadlessMenubarCheckboxItem extends MenubarItemBase {
  private _checked = false;

  @property({ type: Boolean })
  get checked(): boolean {
    return this._checked;
  }
  set checked(value: boolean) {
    this._checked = Boolean(value);
    if (this.isConnected) this.sync();
  }

  /** @internal */
  activate(source: ActivationSource, panel: HeadlessElement): void {
    this.select(panel, { change: () => this._toggle(), keepOpen: source === "space" });
  }

  /** @internal */
  sync() {
    super.sync();
    this.setAttribute("data-hp-component", "menubar-checkbox-item");
    this.setAttribute("role", "menuitemcheckbox");
    this.syncChecked(this._checked);
  }

  private _toggle() {
    this.checked = !this._checked;
    const detail: MenubarCheckedChangeDetail = { checked: this._checked };
    this.emit("change", detail);
  }
}

/**
 * Radio items of which one is selected. It is not a menu: arrows move through its items as part of
 * the panel.
 *
 * @element hp-menubar-radio-group
 *
 * @fires hp-change - The user selected another item; detail: { value }
 */
@customElement("hp-menubar-radio-group")
export class HeadlessMenubarRadioGroup extends HeadlessElement {
  private _value = "";

  /** The value of the selected item, or `""` for none. */
  @property({ type: String })
  get value(): string {
    return this._value;
  }
  set value(value: string | null) {
    this._value = String(value ?? "");
    if (this.isConnected) this._sync();
  }

  connectedCallback() {
    super.connectedCallback();
    this._sync();
    requestAnimationFrame(() => this._sync());
  }

  /** @internal The user chose an item. */
  choose(value: string) {
    if (value === this._value) return;
    this.value = value;
    const detail: MenubarRadioChangeDetail = { value };
    this.emit("change", detail);
  }

  private _sync() {
    this.setAttribute("data-hp-component", "menubar-radio-group");
    this.setAttribute("role", "group");
    // Items that are not upgraded yet read the value once they are.
    this.querySelectorAll<HeadlessMenubarRadioItem>("hp-menubar-radio-item").forEach((item) =>
      item.sync?.(),
    );
  }
}

/**
 * One of the options of a radio group. Space selects it without closing the menu.
 *
 * @element hp-menubar-radio-item
 *
 * @fires hp-select - The user activated the item, also when it was already selected; detail:
 * { value, label, item }. Calling `preventDefault()` keeps the menu open.
 */
@customElement("hp-menubar-radio-item")
export class HeadlessMenubarRadioItem extends MenubarItemBase {
  /** @internal */
  activate(source: ActivationSource, panel: HeadlessElement): void {
    this.select(panel, {
      change: () => this._group?.choose(this.value),
      keepOpen: source === "space",
    });
  }

  /** @internal */
  sync() {
    super.sync();
    this.setAttribute("data-hp-component", "menubar-radio-item");
    this.setAttribute("role", "menuitemradio");
    this.syncChecked(this.value !== "" && this._group?.value === this.value);
  }

  private get _group(): HeadlessMenubarRadioGroup | null {
    return this.closest<HeadlessMenubarRadioGroup>("hp-menubar-radio-group");
  }
}
