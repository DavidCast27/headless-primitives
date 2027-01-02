import {
  HeadlessElement,
  MenuController,
  customElement,
  ensureId,
  ownPart,
  reportPart,
} from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import { itemOptions, link } from "./internal.js";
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
    return ownPart(this, "hp-menubar-trigger") as HeadlessMenubarTrigger | null;
  }

  /** @internal */
  get content(): HeadlessMenubarContent | null {
    return ownPart(this, "hp-menubar-content") as HeadlessMenubarContent | null;
  }

  connectedCallback() {
    super.connectedCallback();
    this._sync();
    requestAnimationFrame(() => this._sync());
    reportPart(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    reportPart(this);
  }

  /** @internal Sets up the parts of the moment. */
  refresh() {
    const { trigger, content } = this;
    trigger?.sync?.();
    content?.refresh?.();
    link(trigger, content);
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
    ensureId(this);
    this.sync();
    requestAnimationFrame(() => this.sync());
    reportPart(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    reportPart(this);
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
  private _trigger: HTMLElement | null = null;

  /** @internal */
  get controller(): MenuController | null {
    return this._controller;
  }

  connectedCallback() {
    super.connectedCallback();
    ensureId(this);
    this._sync();
    requestAnimationFrame(() => this._sync());
    reportPart(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._destroyController();
    reportPart(this);
  }

  /** @internal Lets go of a trigger that is no longer the one of this panel. */
  release() {
    const trigger = this._findTrigger();
    if (!trigger) this._destroyController();
    else if (trigger !== this._trigger) this._releaseTrigger();
  }

  /** @internal Follows the current trigger of its menu. `release()` has run in every panel. */
  refresh() {
    const trigger = this._findTrigger();
    if (!trigger) return;
    this._controller ??= this._createController();
    if (trigger === this._trigger) return;
    this._trigger = trigger;
    this._syncState(this._controller.isOpen);
  }

  /** None if another panel has the place of this one in the menu. */
  private _findTrigger(): HTMLElement | null {
    const menu = this.closest<HTMLElement>("hp-menubar-menu");
    if (!menu || ownPart(menu, "hp-menubar-content") !== this) return null;
    return ownPart(menu, "hp-menubar-trigger");
  }

  private _createController(): MenuController {
    // oxlint-disable-next-line typescript/no-this-alias
    const panel = this;
    return new MenuController({
      ...itemOptions(this),
      root: menubarOf(this) ?? this,
      content: this,
      // Read on each use, so that replacing the trigger keeps the panel and its focus.
      get trigger() {
        return panel._trigger ?? undefined;
      },
      placement: "bottom-start",
      onOpenChange: (open) => {
        this._syncState(open);
        if (!open) menubarOf(this)?.panelClosed(this);
      },
      isInside: (target) => menubarOf(this)?.hasEnabledTrigger(target) ?? false,
      onNavigateOut: (direction) => menubarOf(this)?.openAdjacent(this, direction),
    });
  }

  /** Final for the controllers of its submenus too. */
  private _destroyController() {
    if (!this._controller) return;
    this._controller.destroy();
    this._controller = null;
    this._releaseTrigger();
    this._syncState(false);
    link(null, this);
  }

  private _releaseTrigger() {
    const trigger = this._trigger;
    if (!trigger) return;
    this._trigger = null;
    trigger.setAttribute("data-state", "closed");
    trigger.setAttribute("aria-expanded", "false");
    link(trigger, null);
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
