import { HeadlessElement, MenuController, customElement } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import { itemOptions } from "./internal.js";
import type { HeadlessMenubarContent } from "./menubar-menu.js";

/** Links all submenus of the menu around an element, outer ones first. */
const refreshMenu = (element: Element) =>
  element.closest<HeadlessMenubarContent>("hp-menubar-content")?.refresh?.();

const subOf = (element: Element) => element.closest<HeadlessMenubarSub>("hp-menubar-sub");

/**
 * Pairs a sub-trigger with its panel, inside the panel of a menu or of another submenu.
 *
 * @element hp-menubar-sub
 */
@customElement("hp-menubar-sub")
export class HeadlessMenubarSub extends HeadlessElement {
  private _open = false;
  private _controller: MenuController | null = null;
  // What the controller was created with.
  private _parent: MenuController | null = null;
  private _trigger: HeadlessMenubarSubTrigger | null = null;
  private _content: HeadlessMenubarSubContent | null = null;

  /** Setting it while the menu around it is closed opens the submenu along with that menu. */
  @property({ type: Boolean })
  get open(): boolean {
    return this._open;
  }
  set open(value: boolean) {
    this._open = Boolean(value);
    this.syncOpen();
  }

  /** @internal */
  get controller(): MenuController | null {
    return this._controller;
  }

  connectedCallback() {
    super.connectedCallback();
    this._sync();
    refreshMenu(this);
    requestAnimationFrame(() => {
      this._sync();
      refreshMenu(this);
    });
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._destroyController();
  }

  /** @internal Links the submenu with its current parts and the panel around it. */
  refresh() {
    if (!this.isConnected) return;
    const trigger = this._own<HeadlessMenubarSubTrigger>("hp-menubar-sub-trigger");
    const content = this._own<HeadlessMenubarSubContent>("hp-menubar-sub-content");
    const parent =
      this.parentElement?.closest<HeadlessMenubarContent | HeadlessMenubarSubContent>(
        "hp-menubar-content, hp-menubar-sub-content",
      )?.controller ?? null;

    // A parent that was recreated has destroyed this controller.
    if (trigger !== this._trigger || content !== this._content || parent !== this._parent) {
      this._destroyController();
      if (trigger && content && parent) this._createController(trigger, content, parent);
    }
    // Parts that are not upgraded yet have no id; they refresh the menu once they are.
    if (this._controller && trigger?.id && content?.id) {
      trigger.setAttribute("aria-controls", content.id);
      content.setAttribute("aria-labelledby", trigger.id);
    }
    this.syncOpen();
  }

  /** @internal Applies `open`, which waits while the panel around it is closed. */
  syncOpen() {
    const controller = this._controller;
    const open = this._open && (this._parent?.isOpen ?? false);
    if (!controller || controller.isOpen === open) return;
    if (open) controller.open();
    else controller.close();

    // Focus must not stay in a hidden panel, or the keyboard stops working. Opening this submenu
    // may have closed the one next to it.
    const { activeElement } = this.getRootNode() as Document | ShadowRoot;
    if (activeElement?.closest('hp-menubar-sub-content:not([data-state="open"])')) {
      this._trigger?.focus({ preventScroll: true });
    }
  }

  /** Leaves out the parts of nested submenus. */
  private _own<T extends HTMLElement>(tag: string): T | null {
    return [...this.querySelectorAll<T>(tag)].find((element) => subOf(element) === this) ?? null;
  }

  private _createController(
    trigger: HeadlessMenubarSubTrigger,
    content: HeadlessMenubarSubContent,
    parent: MenuController,
  ) {
    this._trigger = trigger;
    this._content = content;
    this._parent = parent;
    this._controller = new MenuController({
      ...itemOptions,
      content,
      trigger,
      parent,
      placement: "inline-end",
      onOpenChange: (open) => {
        this._open = open;
        this._syncParts();
        if (!open) return;
        content
          .querySelectorAll<HeadlessMenubarSub>("hp-menubar-sub")
          .forEach((sub) => sub.syncOpen?.());
      },
    });
    this._syncParts();
  }

  /** Final for the controllers of nested submenus too. Keeps `open` for the next controller. */
  private _destroyController() {
    if (!this._controller) return;
    this._controller.destroy();
    this._syncParts();
    this._trigger?.removeAttribute("aria-controls");
    this._controller = null;
    this._parent = null;
    this._trigger = null;
    this._content = null;
  }

  /** The parts read the state from the controller, now or once they are upgraded. */
  private _syncParts() {
    const open = this._controller?.isOpen ?? false;
    this._trigger?.syncState?.(open);
    this._content?.syncState?.(open);
  }

  private _sync() {
    this.setAttribute("data-hp-component", "menubar-sub");
    this.setAttribute("role", "none");
  }
}

/**
 * The item that opens a submenu. It is not an action: it never emits `hp-select`.
 *
 * @element hp-menubar-sub-trigger
 */
@customElement("hp-menubar-sub-trigger")
export class HeadlessMenubarSubTrigger extends HeadlessElement {
  private _disabled = false;

  /** Keeps the user from opening the submenu. Setting `open` still works. */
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
    if (!this.id) this.id = this.hpId;
    this._sync();
    refreshMenu(this);
    requestAnimationFrame(() => this._sync());
  }

  /** @internal */
  syncState(open: boolean) {
    this.setAttribute("data-state", open ? "open" : "closed");
    this.setAttribute("aria-expanded", String(open));
  }

  private _sync() {
    this.setAttribute("data-hp-component", "menubar-sub-trigger");
    this.setAttribute("role", "menuitem");
    this.setAttribute("aria-haspopup", "menu");
    this.setAttribute("tabindex", "-1");
    if (this._disabled) this.setAttribute("aria-disabled", "true");
    else this.removeAttribute("aria-disabled");
    this.syncState(subOf(this)?.controller?.isOpen ?? false);
  }
}

/**
 * The panel of a submenu.
 *
 * @element hp-menubar-sub-content
 */
@customElement("hp-menubar-sub-content")
export class HeadlessMenubarSubContent extends HeadlessElement {
  /** @internal */
  get controller(): MenuController | null {
    return subOf(this)?.controller ?? null;
  }

  connectedCallback() {
    super.connectedCallback();
    if (!this.id) this.id = this.hpId;
    this._sync();
    refreshMenu(this);
    requestAnimationFrame(() => this._sync());
  }

  /** @internal */
  syncState(open: boolean) {
    this.setAttribute("data-state", open ? "open" : "closed");
  }

  private _sync() {
    this.setAttribute("data-hp-component", "menubar-sub-content");
    this.setAttribute("role", "menu");
    // Not a tab stop, but a click on a separator must keep focus in the panel.
    this.setAttribute("tabindex", "-1");
    this.syncState(this.controller?.isOpen ?? false);
  }
}
