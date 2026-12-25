import { HeadlessElement, customElement } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import type { HeadlessMenubarContent } from "./menubar-menu.js";
import type { MenubarSelectDetail } from "./types.js";

/**
 * An action of a menu. Activating it closes the menu.
 *
 * @element hp-menubar-item
 *
 * @fires hp-select - The user activated the item; detail: { value, label, item }. Calling
 * `preventDefault()` keeps the menu open.
 */
@customElement("hp-menubar-item")
export class HeadlessMenubarItem extends HeadlessElement {
  private _value = "";
  private _disabled = false;

  @property({ type: String })
  get value(): string {
    return this._value;
  }
  set value(value: string | null) {
    this._value = String(value ?? "");
  }

  @property({ type: Boolean })
  get disabled(): boolean {
    return this._disabled;
  }
  set disabled(value: boolean) {
    this._disabled = Boolean(value);
    if (this.isConnected) this._sync();
  }

  connectedCallback() {
    super.connectedCallback();
    this._sync();
    requestAnimationFrame(() => this._sync());
  }

  /** @internal The panel calls it when the user activates the item. */
  activate(_source: "pointer" | "enter" | "space"): void {
    // Looked up first, because a handler of the event may remove the item.
    const content = this.closest<HeadlessMenubarContent>('[role="menu"]');
    const detail: MenubarSelectDetail = {
      value: this._value,
      label: this.textContent?.trim() || null,
      item: this,
    };
    const event = this.emit("select", detail);
    if (!event.defaultPrevented) content?.controller?.root.close({ restoreFocus: true });
  }

  private _sync() {
    this.setAttribute("data-hp-component", "menubar-item");
    this.setAttribute("role", "menuitem");
    this.setAttribute("tabindex", "-1");
    if (this._disabled) this.setAttribute("aria-disabled", "true");
    else this.removeAttribute("aria-disabled");
  }
}
