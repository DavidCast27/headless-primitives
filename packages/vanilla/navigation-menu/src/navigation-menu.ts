import {
  HeadlessElement,
  Layer,
  customElement,
  syncTriggerTabindex,
} from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import type { NavigationMenuOpenDetail, NavigationMenuCloseDetail } from "./types.js";

/** What `Tab` stops at in a panel. */
const TAB_STOPS = [
  "a[href]",
  "area[href]",
  "button",
  "input",
  "select",
  "textarea",
  "summary",
  "iframe",
  "[contenteditable]",
  "[tabindex]",
]
  .map((selector) => `${selector}:not([tabindex^="-"])`)
  .join(", ");

/** The open content of an hp-dialog, hp-alert-dialog or hp-drawer. */
const OPEN_MODAL = '[aria-modal="true"][data-state="open"]';

/** Tells the menu around `part` that it has arrived: it can belong to the open item. */
function syncMenuOf(part: HTMLElement) {
  // The menu may not be upgraded yet
  part.closest<NavigationMenu>("hp-navigation-menu")?.["_sync"]?.();
}

// ---------------------------------------------------------------------------
// NavigationMenuIndicator — visual indicator tracking active trigger
// ---------------------------------------------------------------------------

@customElement("hp-navigation-menu-indicator")
export class NavigationMenuIndicator extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "navigation-menu-indicator");
    this.setAttribute("aria-hidden", "true");
    this._sync();
    requestAnimationFrame(() => this._sync());
  }

  private _sync() {
    this.setAttribute("data-state", "idle");
  }
}

// ---------------------------------------------------------------------------
// NavigationMenuLink — simple anchor-like element
// ---------------------------------------------------------------------------

@customElement("hp-navigation-menu-link")
export class NavigationMenuLink extends HeadlessElement {
  private _active = false;

  @property({ type: Boolean, reflect: true })
  get active(): boolean {
    return this._active;
  }
  set active(v: boolean) {
    this._active = Boolean(v);
    this._sync();
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "navigation-menu-link");
    if (!this.hasAttribute("tabindex")) {
      this.setAttribute("tabindex", "0");
    }
    this._sync();
    requestAnimationFrame(() => this._sync());
  }

  private _sync() {
    if (this._active) {
      this.setAttribute("data-active", "");
      this.setAttribute("aria-current", "page");
    } else {
      this.removeAttribute("data-active");
      this.removeAttribute("aria-current");
    }
  }
}

// ---------------------------------------------------------------------------
// NavigationMenuContent — flyout panel
// ---------------------------------------------------------------------------

@customElement("hp-navigation-menu-content")
export class NavigationMenuContent extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "navigation-menu-content");
    this.setAttribute("role", "region");
    if (!this.id) this.id = `hp-navigation-menu-content-${this.hpId}`;
    this._sync();
    requestAnimationFrame(() => this._sync());
    syncMenuOf(this);
  }

  private _sync() {
    const isOpen = this.getAttribute("data-state") === "open";
    // Initialize to closed if no data-state set yet
    if (!this.hasAttribute("data-state")) {
      this.setAttribute("data-state", "closed");
    }
    this.setAttribute("aria-hidden", isOpen ? "false" : "true");
  }

  setOpen(open: boolean) {
    this.setAttribute("data-state", open ? "open" : "closed");
    this.setAttribute("aria-hidden", open ? "false" : "true");
  }
}

// ---------------------------------------------------------------------------
// NavigationMenuTrigger — button that toggles a flyout
// ---------------------------------------------------------------------------

@customElement("hp-navigation-menu-trigger")
export class NavigationMenuTrigger extends HeadlessElement {
  private _disabled = false;

  @property({ type: Boolean, reflect: true })
  get disabled(): boolean {
    return this._disabled;
  }
  set disabled(v: boolean) {
    this._disabled = Boolean(v);
    if (this.isConnected) this._sync();
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "navigation-menu-trigger");
    this.setAttribute("role", "button");
    this.setAttribute("aria-haspopup", "true");
    if (!this.hasAttribute("tabindex") && !this.disabled) {
      this.setAttribute("tabindex", "0");
    }
    // With `disabled` set before `tabindex`, the attribute callback ran too early
    if (this.disabled) syncTriggerTabindex(this, true);
    this._sync();
    requestAnimationFrame(() => this._sync());
    syncMenuOf(this);
  }

  attributeChangedCallback(name: string, old: string | null, next: string | null) {
    super.attributeChangedCallback(name, old, next);
    if (name !== "disabled" || (old === null) === (next === null)) return;
    syncTriggerTabindex(this, next !== null);
  }

  private _sync() {
    const expanded = this.getAttribute("aria-expanded") || "false";
    this.setAttribute("aria-expanded", expanded);
    this.setAttribute("aria-disabled", String(this.disabled));
  }

  setExpanded(expanded: boolean) {
    this.setAttribute("aria-expanded", String(expanded));
    this.setAttribute("data-state", expanded ? "open" : "closed");
  }
}

// ---------------------------------------------------------------------------
// NavigationMenuItem — list item wrapper
// ---------------------------------------------------------------------------

@customElement("hp-navigation-menu-item")
export class NavigationMenuItem extends HeadlessElement {
  private _value = "";
  /** The menu that opened it. It also closes when the page takes the item out of the menu. */
  private _menu: NavigationMenu | null = null;
  /** The value that it opened with. Its own can change while it is open. */
  private _openValue = "";
  // One for each item: with one for the whole menu, a press on the trigger of another item would
  // be inside it.
  private _layer: Layer = new Layer({
    root: this,
    // Open before its content arrives, it still closes with an Escape.
    content: () => this.getContent() ?? this,
    trigger: () => this.getTrigger(),
    scroll: "ignore",
    onClose: () => {
      if (this._menu?.value === this._openValue) this._menu.close();
    },
  });

  @property({ type: String, reflect: true })
  get value(): string {
    return this._value;
  }
  set value(v: string) {
    this._value = v;
    this._sync();
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "navigation-menu-item");
    this.setAttribute("role", "none");
    this._sync();
    requestAnimationFrame(() => this._sync());
    // Moved, or removed and added again, while open: it stays open.
    this._layer.reconnect();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._layer.disconnect();
    // Out of the menu, it leaves it with no open item
    if (this._layer.isOpen) this._menu?.["_sync"]();
  }

  private _sync() {
    if (this._value) {
      this.setAttribute("data-value", this._value);
    }
  }

  getTrigger(): NavigationMenuTrigger | null {
    return this.querySelector("hp-navigation-menu-trigger");
  }

  getContent(): NavigationMenuContent | null {
    return this.querySelector("hp-navigation-menu-content");
  }
}

// ---------------------------------------------------------------------------
// NavigationMenuList — ul container
// ---------------------------------------------------------------------------

@customElement("hp-navigation-menu-list")
export class NavigationMenuList extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "navigation-menu-list");
    this.setAttribute("role", "menubar");
    this.setAttribute("aria-orientation", "horizontal");
    this._sync();
    requestAnimationFrame(() => this._sync());
  }

  private _sync() {
    // structural sync — no dynamic state
  }
}

// ---------------------------------------------------------------------------
// NavigationMenu — root element
// ---------------------------------------------------------------------------

@customElement("hp-navigation-menu")
export class NavigationMenu extends HeadlessElement {
  private _value = "";
  private _delay = 50;
  private _closeDelay = 300;
  private _openTimer: number | null = null;
  private _closeTimer: number | null = null;
  /** The pointer opened the panel and is still on its trigger. */
  private _openedByPointer = false;
  private _noContent = document.createElement("div");
  /**
   * For a `value` with no item: the open one was removed, or it has not arrived. Nothing is on
   * screen, but an Escape or a click outside still empties it.
   */
  private _layer: Layer = new Layer({
    root: this,
    // Not the menu: the panels in it are not inside this layer, and would close with it
    content: () => this._noContent,
    isInside: (path) => path.includes(this),
    isActive: () => (this.checkVisibility?.() ?? true) && !this.closest("[inert]"),
    focusOut: "ignore",
    scroll: "ignore",
    returnFocus: null,
    onClose: () => this.close(),
  });
  private _items: NavigationMenuItem[] = [];
  private _indicator: NavigationMenuIndicator | null = null;

  @property({ type: String, reflect: true })
  get value(): string {
    return this._value;
  }
  set value(v: string) {
    // Vue writes it again on each render: only open() says that the panel must stay open
    if (v === this._value) this._sync();
    else this._change(v);
  }

  @property({ type: Number, attribute: "delay" })
  get delay(): number {
    return this._delay;
  }
  set delay(v: number) {
    this._delay = Number(v) || 50;
  }

  @property({ type: Number, attribute: "close-delay" })
  get closeDelay(): number {
    return this._closeDelay;
  }
  set closeDelay(v: number) {
    this._closeDelay = Number(v) || 50;
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "navigation-menu");
    this.setAttribute("role", "navigation");
    if (!this.hasAttribute("aria-label")) {
      this.setAttribute("aria-label", "Main");
    }
    // Delegated listeners on the root — work regardless of when children are added
    this.addEventListener("click", this._onDelegatedClick);
    this.addEventListener("keydown", this._onDelegatedKeyDown);
    this.addEventListener("mouseenter", this._onDelegatedMouseEnter, true);
    this.addEventListener("mouseleave", this._onDelegatedMouseLeave, true);
    this._layer.reconnect();
    this._setupRefs();
    this._sync();
    requestAnimationFrame(() => {
      this._setupRefs();
      this._sync();
    });
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener("click", this._onDelegatedClick);
    this.removeEventListener("keydown", this._onDelegatedKeyDown);
    this.removeEventListener("mouseenter", this._onDelegatedMouseEnter, true);
    this.removeEventListener("mouseleave", this._onDelegatedMouseLeave, true);
    this._layer.disconnect();
    this._clearTimers();
    this._openedByPointer = false;
  }

  private _setupRefs() {
    // Markup inserted after registration upgrades the parent before its children, and both the
    // `value` setter and `connectedCallback` reach them through here.
    customElements.upgrade(this);
    const list = this.querySelector("hp-navigation-menu-list");
    this._items = list
      ? Array.from(list.children).filter(
          (el): el is NavigationMenuItem => el.tagName.toLowerCase() === "hp-navigation-menu-item",
        )
      : [];
    this._indicator = this.querySelector("hp-navigation-menu-indicator");
  }

  private _getTriggerFromEvent(e: Event): NavigationMenuTrigger | null {
    // composedPath() may be empty for synthetic events in happy-dom — fall back to target traversal
    const path = e.composedPath();
    const candidates: Element[] =
      path.length > 0
        ? path.filter((n): n is Element => n instanceof Element)
        : e.target instanceof Element
          ? [e.target, ...this._getAncestors(e.target)]
          : [];

    for (const el of candidates) {
      if (el.tagName.toLowerCase() === "hp-navigation-menu-trigger") {
        const item = this._getItemByTrigger(el);
        if (item && this._items.includes(item)) return el as NavigationMenuTrigger;
      }
    }
    return null;
  }

  private _getAncestors(el: Element): Element[] {
    const result: Element[] = [];
    let current: Element | null = el.parentElement;
    while (current) {
      result.push(current);
      current = current.parentElement;
    }
    return result;
  }

  private _getItemByTrigger(trigger: EventTarget | null): NavigationMenuItem | null {
    if (!trigger) return null;
    let el = trigger instanceof Element ? trigger.parentElement : null;
    while (el) {
      if (el.tagName.toLowerCase() === "hp-navigation-menu-item") {
        return el as NavigationMenuItem;
      }
      el = el.parentElement;
    }
    return null;
  }

  private _getContentFromEvent(e: Event): NavigationMenuContent | null {
    const path = e.composedPath();
    const candidates: Element[] =
      path.length > 0
        ? path.filter((n): n is Element => n instanceof Element)
        : e.target instanceof Element
          ? [e.target, ...this._getAncestors(e.target)]
          : [];

    for (const el of candidates) {
      if (el.tagName.toLowerCase() === "hp-navigation-menu-content") {
        for (const item of this._items) {
          if (item.getContent() === el) return el as NavigationMenuContent;
        }
      }
    }
    return null;
  }

  private _onDelegatedClick = (e: Event) => {
    this._setupRefs();
    const trigger = this._getTriggerFromEvent(e);
    if (!trigger || (trigger as NavigationMenuTrigger).disabled) return;
    e.stopPropagation();
    const item = this._getItemByTrigger(trigger);
    if (!item) return;
    if (this._openedByPointer && item.value === this._value) {
      // The same movement opened the panel and pressed the trigger.
      this._openedByPointer = false;
      return;
    }
    this.toggle(item.value);
  };

  private _onDelegatedKeyDown = (e: KeyboardEvent) => {
    this._setupRefs();
    const trigger = this._getTriggerFromEvent(e);
    if (!trigger || (trigger as NavigationMenuTrigger).disabled) return;
    const item = this._getItemByTrigger(trigger);
    if (!item) return;
    const itemValue = item.value;

    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      this.toggle(itemValue);
    } else if (e.key === "Escape") {
      // `Layer` closes an open panel. This is for the one that the pointer is going to open.
      this._clearOpenTimer();
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      this._focusAdjacentTrigger(trigger, 1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      this._focusAdjacentTrigger(trigger, -1);
    } else if (e.key === "ArrowDown" && itemValue && itemValue === this._value) {
      if (e.defaultPrevented || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return;
      if (this._focusFirstIn(item.getContent())) e.preventDefault();
    }
  };

  private _onDelegatedMouseEnter = (e: MouseEvent) => {
    this._setupRefs();
    const trigger = this._getTriggerFromEvent(e);
    if (trigger) {
      if ((trigger as NavigationMenuTrigger).disabled) return;
      const item = this._getItemByTrigger(trigger);
      if (!item) return;
      const itemValue = item.value;
      this._clearTimers();
      if (this._value === itemValue) return;
      if (this._value) {
        this._openWithPointer(itemValue);
      } else {
        this._openTimer = window.setTimeout(() => {
          // It may have been disabled during the delay
          if (!(trigger as NavigationMenuTrigger).disabled) this._openWithPointer(itemValue);
        }, this._delay);
      }
      return;
    }
    const content = this._getContentFromEvent(e);
    if (content) {
      this._clearCloseTimer();
    }
  };

  private _openWithPointer(itemValue: string) {
    this.open(itemValue);
    this._openedByPointer = this._value === itemValue;
  }

  private _onDelegatedMouseLeave = (e: MouseEvent) => {
    this._setupRefs();
    const trigger = this._getTriggerFromEvent(e);
    const content = this._getContentFromEvent(e);
    if (!trigger && !content) return;
    if (e.target === trigger) this._openedByPointer = false;

    const related = e.relatedTarget as Node | null;
    if (related && this.contains(related)) return;
    if (related && this._isInsideActiveContent(related)) return;
    if (related && this._isInsideActiveItem(related)) return;

    // It runs once for each element that the pointer leaves: only the last timer may stay.
    this._clearTimers();
    this._closeTimer = window.setTimeout(() => {
      // Something over a modal of the panel takes the pointer too, and the modal would close
      if (!this.querySelector(OPEN_MODAL)) this.close();
    }, this._closeDelay);
  };

  private _isInsideActiveContent(node: Node): boolean {
    const activeItem = this._items.find((i) => i.value === this._value);
    if (!activeItem) return false;
    const content = activeItem.getContent();
    return content ? content.contains(node) : false;
  }

  private _isInsideActiveItem(node: Node): boolean {
    const activeItem = this._items.find((i) => i.value === this._value);
    return activeItem ? activeItem.contains(node) : false;
  }

  private _focusAdjacentTrigger(current: NavigationMenuTrigger, delta: number) {
    const triggers = this._items
      .map((i) => i.getTrigger())
      .filter((t): t is NavigationMenuTrigger => t !== null && !t.disabled);

    const idx = triggers.indexOf(current);
    if (idx === -1) return;
    const next = (idx + delta + triggers.length) % triggers.length;
    triggers[next]?.focus();
  }

  /** Moves the focus to the first tab stop of `content`. Returns whether there is one. */
  private _focusFirstIn(content: HTMLElement | null): boolean {
    const candidates = content?.querySelectorAll<HTMLElement>(TAB_STOPS) ?? [];
    for (const candidate of candidates) {
      candidate.focus();
      // One that is hidden or disabled does not take it, and only the browser knows it
      if (candidate.matches(":focus, :focus-within")) return true;
    }
    return false;
  }

  private _openItems(): NavigationMenuItem[] {
    return this._items.filter((item) => item.value !== "" && item.value === this._value);
  }

  /** Shows the panel of `value`, or none with "". Returns the value that it replaces. */
  private _change(value: string): string {
    this._clearTimers();
    this._setupRefs();
    const before = this._value;
    if (value !== before) {
      // Closes the layers inside and gives the focus back, so it goes before the state changes.
      for (const item of this._items) item["_layer"].close();
      // A listener of the page that runs then can close the panel, and open another one.
      if (!value && this._value !== before) return "";
      this._openedByPointer = false;
    }
    const replaced = this._value;
    this._value = value;
    this._sync();
    // Also when it is open: then the press in progress does not close it.
    if (value === before) for (const item of this._openItems()) item["_layer"].open();
    return replaced;
  }

  private _sync() {
    this._setupRefs();

    const openItems = this._openItems();
    if (openItems.length || !this._value) this._layer.close();

    for (const item of this._items) {
      const trigger = item.getTrigger();
      const content = item.getContent();
      const isOpen = openItems.includes(item);

      if (trigger) {
        trigger.setExpanded(isOpen);
        if (content && !trigger.getAttribute("aria-controls")) {
          if (!content.id) content.id = `hp-navigation-menu-content-${item.hpId}`;
          trigger.setAttribute("aria-controls", content.id);
        }
      }

      if (content) {
        content.setOpen(isOpen);
      }

      if (isOpen) {
        item["_menu"] = this;
        item["_openValue"] = this._value;
        // Not again for one that is open: that would keep it open in a press outside
        if (!item["_layer"].isOpen) item["_layer"].open();
      } else {
        item["_layer"].close();
      }
    }

    if (this._value && !openItems.length && !this._layer.isOpen) this._layer.open();

    // Update indicator position
    this._updateIndicator();
  }

  private _updateIndicator() {
    if (!this._indicator) return;
    const activeItem = this._items.find((i) => i.value === this._value);
    if (!activeItem || !this._value) {
      this._indicator.setAttribute("data-state", "hidden");
      this._indicator.style.width = "0px";
      return;
    }

    const trigger = activeItem.getTrigger();
    if (!trigger) return;

    const navRect = this.getBoundingClientRect();
    const triggerRect = trigger.getBoundingClientRect();
    const left = triggerRect.left - navRect.left;
    const width = triggerRect.width;

    this._indicator.setAttribute("data-state", "visible");
    this._indicator.style.left = `${left}px`;
    this._indicator.style.width = `${width}px`;
  }

  private _clearOpenTimer() {
    if (this._openTimer !== null) {
      clearTimeout(this._openTimer);
      this._openTimer = null;
    }
  }

  private _clearCloseTimer() {
    if (this._closeTimer !== null) {
      clearTimeout(this._closeTimer);
      this._closeTimer = null;
    }
  }

  private _clearTimers() {
    this._clearOpenTimer();
    this._clearCloseTimer();
  }

  // Public API

  open(itemValue: string) {
    const replaced = this._change(itemValue);
    if (replaced === itemValue) return;
    if (replaced) {
      const closeDetail: NavigationMenuCloseDetail = { value: replaced };
      this.emit("close", closeDetail);
    }
    const openDetail: NavigationMenuOpenDetail = { value: itemValue };
    this.emit("open", openDetail);
  }

  close() {
    const replaced = this._change("");
    if (!replaced) return;
    const closeDetail: NavigationMenuCloseDetail = { value: replaced };
    this.emit("close", closeDetail);
  }

  toggle(itemValue: string) {
    if (this._value === itemValue) {
      this.close();
    } else {
      this.open(itemValue);
    }
  }
}
