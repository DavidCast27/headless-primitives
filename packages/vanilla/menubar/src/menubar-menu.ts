import { HeadlessElement, MenuController, customElement } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import { itemOptions } from "./internal.js";
import type { HeadlessMenubarSub } from "./menubar-sub.js";
import type { HeadlessMenubar } from "./menubar.js";

/** The menubar around an element. It may not be upgraded yet; it refreshes once it is. */
const menubarOf = (element: Element) => element.closest<HeadlessMenubar>("hp-menubar");

/**
 * Pairs a trigger with its panel.
 *
 * @element hp-menubar-menu
 */
@customElement("hp-menubar-menu")
export class HeadlessMenubarMenu extends HeadlessElement {
  private _value = "";

  /** Identifies the menu in the `value` of the menubar. Generated when missing. */
  @property({ type: String })
  get value(): string {
    return this._value || this.hpId;
  }
  set value(value: string | null) {
    this._value = String(value ?? "");
    menubarOf(this)?.refresh?.();
  }

  /** @internal */
  get trigger(): HeadlessMenubarTrigger | null {
    return this.querySelector<HeadlessMenubarTrigger>("hp-menubar-trigger");
  }

  /** @internal */
  get content(): HeadlessMenubarContent | null {
    return this.querySelector<HeadlessMenubarContent>("hp-menubar-content");
  }

  connectedCallback() {
    super.connectedCallback();
    this._sync();
    menubarOf(this)?.refresh?.();
    requestAnimationFrame(() => this._sync());
  }

  private _sync() {
    this.setAttribute("data-hp-component", "menubar-menu");
    this.setAttribute("role", "none");
  }
}

/**
 * Opens a menu. The menubar handles its events and writes its tabindex; the panel writes whether
 * it is open.
 *
 * @element hp-menubar-trigger
 */
@customElement("hp-menubar-trigger")
export class HeadlessMenubarTrigger extends HeadlessElement {
  private _disabled = false;

  /** Its own state. `aria-disabled` also covers a disabled menubar. */
  @property({ type: Boolean })
  get disabled(): boolean {
    return this._disabled;
  }
  set disabled(value: boolean) {
    this._disabled = Boolean(value);
    menubarOf(this)?.refresh?.();
  }

  connectedCallback() {
    super.connectedCallback();
    if (!this.id) this.id = this.hpId;
    this.sync();
    menubarOf(this)?.refresh?.();
    requestAnimationFrame(() => this.sync());
  }

  /** @internal */
  sync() {
    this.setAttribute("data-hp-component", "menubar-trigger");
    this.setAttribute("role", "menuitem");
    this.setAttribute("aria-haspopup", "menu");
    if (!this.hasAttribute("aria-expanded")) this.setAttribute("aria-expanded", "false");
    if (this._disabled || menubarOf(this)?.disabled) this.setAttribute("aria-disabled", "true");
    else this.removeAttribute("aria-disabled");
  }
}

/**
 * The panel of a menu.
 *
 * @element hp-menubar-content
 */
@customElement("hp-menubar-content")
export class HeadlessMenubarContent extends HeadlessElement {
  private _controller: MenuController | null = null;
  private _trigger: HTMLElement | null = null; // the one of the controller

  /** @internal */
  get controller(): MenuController | null {
    return this._controller;
  }

  connectedCallback() {
    super.connectedCallback();
    if (!this.id) this.id = this.hpId;
    this._sync();
    menubarOf(this)?.refresh?.();
    requestAnimationFrame(() => this._sync());
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._destroyController();
  }

  /** @internal Links the panel with the current trigger of its menu, and then its submenus. */
  refresh() {
    if (!this.isConnected) return;
    const trigger =
      this.closest("hp-menubar-menu")?.querySelector<HTMLElement>("hp-menubar-trigger");
    if (trigger !== this._trigger) {
      this._destroyController();
      if (trigger) this._createController(trigger);
    }
    this._subs.forEach((sub) => sub.refresh?.());
    // A trigger that is not upgraded yet has no id; it refreshes the menubar once it is.
    if (!trigger?.id) return;
    trigger.setAttribute("aria-controls", this.id);
    this.setAttribute("aria-labelledby", trigger.id);
  }

  /** Outer ones first, because nested ones need their controllers. */
  private get _subs() {
    return this.querySelectorAll<HeadlessMenubarSub>("hp-menubar-sub");
  }

  private _createController(trigger: HTMLElement) {
    this._trigger = trigger;
    this._controller = new MenuController({
      ...itemOptions,
      content: this,
      trigger,
      placement: "bottom-start",
      onOpenChange: (open) => {
        this._syncState(open);
        if (open) this._subs.forEach((sub) => sub.syncOpen?.());
        else menubarOf(this)?.panelClosed(this);
      },
      isInside: (target) => menubarOf(this)?.hasEnabledTrigger(target) ?? false,
      onNavigateOut: (direction) => menubarOf(this)?.openAdjacent(this, direction),
    });
    this._syncState(false);
  }

  /** Final for the controllers of its submenus too. */
  private _destroyController() {
    if (!this._controller) return;
    this._controller.destroy();
    this._syncState(false);
    this._trigger?.removeAttribute("aria-controls");
    this._controller = null;
    this._trigger = null;
  }

  private _syncState(open: boolean) {
    this.setAttribute("data-state", open ? "open" : "closed");
    this._trigger?.setAttribute("data-state", open ? "open" : "closed");
    this._trigger?.setAttribute("aria-expanded", String(open));
  }

  private _sync() {
    this.setAttribute("data-hp-component", "menubar-content");
    this.setAttribute("role", "menu");
    // Not a tab stop, but a click on a separator must keep focus in the panel.
    this.setAttribute("tabindex", "-1");
    // The menubar may have opened the panel before this element connected.
    this._syncState(this._controller?.isOpen ?? false);
  }
}
