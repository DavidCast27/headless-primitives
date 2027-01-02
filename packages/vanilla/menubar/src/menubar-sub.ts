import {
  HeadlessElement,
  MenuController,
  customElement,
  ensureId,
  ownPart,
  ownParts,
  reportPart,
} from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import { itemOptions, link } from "./internal.js";
import type { HeadlessMenubarContent } from "./menubar-menu.js";

const subOf = (element: Element) => element.closest<HeadlessMenubarSub>("hp-menubar-sub");

/**
 * Pairs a sub-trigger with its panel, inside the panel of a menu or of another submenu.
 *
 * @element hp-menubar-sub
 */
@customElement("hp-menubar-sub")
export class HeadlessMenubarSub extends HeadlessElement {
  private _open = false;
  /** Code set `open` and it was not applied yet. Otherwise `open` ends with the panel around it. */
  private _requested = false;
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
    this._requested = this._open;
    this.syncOpen();
  }

  /** @internal */
  get controller(): MenuController | null {
    return this._controller;
  }

  connectedCallback() {
    super.connectedCallback();
    this._sync();
    requestAnimationFrame(() => this._sync());
    reportPart(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._destroyController();
    reportPart(this);
  }

  /** @internal Lets go of the parts that are no longer the ones of this submenu. */
  release() {
    const { trigger, content } = this._findParts();
    // A panel around it that was let go has destroyed this controller.
    if (!trigger || content !== this._content || this._findParent() !== this._parent) {
      this._destroyController();
    } else if (trigger !== this._trigger) {
      this._releaseTrigger();
    }
  }

  /** @internal Follows its current parts. `release()` has run in every panel. */
  refresh() {
    const { trigger, content } = this._findParts();
    const parent = this._findParent();
    link(trigger, content);
    if (!trigger || !content || !parent) return;
    this._controller ??= this._createController(content, parent);
    if (trigger === this._trigger) return;
    this._trigger = trigger;
    this._syncParts();
  }

  /**
   * @internal Applies `open`. While the panel around it is closed, a request waits, but the state
   * of a submenu that was open before is dropped.
   */
  syncOpen() {
    if (!this.isConnected) return;
    const isParentOpen = this._findParent()?.isOpen ?? false;
    if (!isParentOpen && !this._requested) this._open = false;

    const controller = this._controller;
    if (!controller) return;
    const open = this._open && isParentOpen;
    if (open) this._requested = false;
    if (controller.isOpen === open) return;
    if (open) controller.open();
    else controller.close();

    // Focus must not stay in a hidden panel, or the keyboard stops working. Opening this submenu
    // may have closed the one next to it.
    const { activeElement } = this.getRootNode() as Document | ShadowRoot;
    if (activeElement?.closest('hp-menubar-sub-content:not([data-state="open"])')) {
      this._trigger?.focus({ preventScroll: true });
    }
  }

  /** The controller of the panel around this submenu. */
  private _findParent(): MenuController | null {
    const panel = this.parentElement?.closest<HeadlessMenubarContent | HeadlessMenubarSubContent>(
      "hp-menubar-content, hp-menubar-sub-content",
    );
    return panel?.controller ?? null;
  }

  private _findParts() {
    return {
      trigger: ownPart(this, "hp-menubar-sub-trigger") as HeadlessMenubarSubTrigger | null,
      content: ownPart(this, "hp-menubar-sub-content") as HeadlessMenubarSubContent | null,
    };
  }

  private _createController(
    content: HeadlessMenubarSubContent,
    parent: MenuController,
  ): MenuController {
    this._content = content;
    this._parent = parent;
    // oxlint-disable-next-line typescript/no-this-alias
    const sub = this;
    return new MenuController({
      ...itemOptions(content),
      root: this,
      content,
      // Read on each use, so that replacing the trigger keeps the panel and its focus.
      get trigger() {
        return sub._trigger ?? undefined;
      },
      parent,
      placement: "inline-end",
      onOpenChange: (open) => {
        this._open = open;
        this._requested = false;
        this._syncParts();
        // The ones in the panel of another submenu hear it from that one.
        const inside = ownParts<HeadlessMenubarSub>(content, "hp-menubar-sub");
        inside.forEach((each) => each.syncOpen?.());
      },
    });
  }

  /** Final for the controllers of nested submenus too. Keeps `open` for a reconnect. */
  private _destroyController() {
    if (!this._controller) return;
    this._controller.destroy();
    this._controller = null;
    this._releaseTrigger();
    this._syncParts();
    link(null, this._content);
    this._parent = null;
    this._content = null;
  }

  private _releaseTrigger() {
    const trigger = this._trigger;
    if (!trigger) return;
    this._trigger = null;
    trigger.syncState?.(false);
    link(trigger, null);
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
    ensureId(this);
    this._sync();
    requestAnimationFrame(() => this._sync());
    reportPart(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    reportPart(this);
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
    ensureId(this);
    this._sync();
    requestAnimationFrame(() => this._sync());
    reportPart(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    reportPart(this);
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
