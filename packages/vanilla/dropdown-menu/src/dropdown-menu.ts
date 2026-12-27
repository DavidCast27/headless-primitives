import {
  HeadlessElement,
  customElement,
  RovingTabindex,
  getScrollParents,
  startPositionLoop,
  syncTriggerTabindex,
} from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import type { DropdownMenuSelectDetail, DropdownMenuHighlightDetail } from "./types.js";

@customElement("hp-dropdown-menu")
export class HeadlessDropdownMenu extends HeadlessElement {
  private _open = false;
  private _prevOpen = false;
  private _trigger: HeadlessDropdownMenuTrigger | null = null;
  private _content: HeadlessDropdownMenuContent | null = null;
  private _items: HeadlessDropdownMenuItem[] = [];
  private _activeIndex: number = -1;
  private _highlighted: HeadlessDropdownMenuItem | null = null;
  private _scrollParents: EventTarget[] = [];
  private _openController: AbortController | null = null;
  // Never disconnected: an item removed while the menu is out of the document
  // must lose its click listener too.
  private _itemObserver = new MutationObserver((records) => this._onMutations(records));
  private _boundItems = new Set<HeadlessDropdownMenuItem>();
  private _boundTrigger: HeadlessDropdownMenuTrigger | null = null;
  private _boundContent: HeadlessDropdownMenuContent | null = null;
  private _listHighlightReported = false;

  private _disabled = false;

  @property({ type: Boolean, reflect: true })
  get disabled(): boolean {
    return this._disabled;
  }
  set disabled(v: boolean) {
    this._disabled = Boolean(v);
    this._syncDisabled();
  }

  @property({ type: Boolean, reflect: true })
  get open(): boolean {
    return this._open;
  }
  set open(v: boolean) {
    this._open = Boolean(v);
    this._sync();
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "dropdown-menu");
    this._setupRefs();
    this._bind();
    this._sync();
    requestAnimationFrame(() => this._sync());
    this._itemObserver.observe(this, { childList: true, subtree: true });
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._removeGlobalListeners();
  }

  private _setupRefs() {
    this._trigger = this.querySelector("hp-dropdown-menu-trigger");
    this._content = this.querySelector("hp-dropdown-menu-content");
    this._items = Array.from(this.querySelectorAll("hp-dropdown-menu-item"));
  }

  private _bind() {
    this._bindParts();
    this._bindItems();
  }

  // The listeners are on the trigger and the content of the moment, once: either
  // may arrive after the root, or be replaced.
  private _bindParts() {
    if (this._trigger !== this._boundTrigger) {
      this._boundTrigger?.removeEventListener("click", this._onTriggerClick);
      this._boundTrigger?.removeEventListener("keydown", this._onTriggerKeyDown);
      this._trigger?.addEventListener("click", this._onTriggerClick);
      this._trigger?.addEventListener("keydown", this._onTriggerKeyDown);
      this._boundTrigger = this._trigger;
    }
    if (this._content !== this._boundContent) {
      this._boundContent?.removeEventListener("keydown", this._onMenuKeyDown);
      this._content?.addEventListener("keydown", this._onMenuKeyDown);
      this._boundContent = this._content;
    }
  }

  // Called by the trigger and the content when they connect. When the definitions
  // are loaded before the markup, the root connects before its children exist.
  private _syncParts() {
    const trigger = this.querySelector("hp-dropdown-menu-trigger");
    const content = this.querySelector("hp-dropdown-menu-content");
    const arrived =
      (trigger && trigger !== this._boundTrigger) || (content && content !== this._boundContent);
    if (arrived && this.isConnected) {
      this._sync();
      return;
    }
    // A part that left, or a root that is out of the document: only the listeners
    // change. _sync() would run the opening of an open root again.
    this._setupRefs();
    this._bindParts();
  }

  // One click listener on each item of this menu, none on the items that left it
  // or that belong to a nested hp-dropdown-menu.
  private _bindItems() {
    const own = new Set(this._items.filter((item) => item.closest("hp-dropdown-menu") === this));
    for (const item of own) item.addEventListener("click", this._onItemClick);
    const left = [...this._boundItems].filter((item) => !own.has(item));
    this._boundItems = own;
    if (left.length === 0) return;
    // In a later task. When a click listener of the page removes the item, this
    // runs before the click reaches the listener of the menu, which must still run.
    setTimeout(() => {
      for (const item of left) {
        if (!this._boundItems.has(item)) item.removeEventListener("click", this._onItemClick);
      }
    });
  }

  private _setupRoving() {
    if (!this._content) return;
    const focusables = this._items.filter((i) => !i.disabled);
    new RovingTabindex(focusables as unknown as HTMLElement[], (el) => {
      const idx = this._items.indexOf(el as unknown as HeadlessDropdownMenuItem);
      this._setActiveIndex(idx);
    });
    // Initialize tabindexes
    focusables.forEach((el, idx) => {
      el.setAttribute("tabindex", idx === 0 ? "0" : "-1");
    });
  }

  private _computePosition() {
    if (!this._trigger || !this._content) return;
    const gap = 6;
    const rootRect = this.getBoundingClientRect();
    const triggerRect = this._trigger.getBoundingClientRect();

    const left = triggerRect.left - rootRect.left;
    const top = triggerRect.top - rootRect.top + triggerRect.height + gap;
    this._content.style.left = `${left}px`;
    this._content.style.top = `${top}px`;
  }

  private _onTriggerClick = (e: Event) => {
    if (this.disabled || (e.currentTarget as HeadlessDropdownMenuTrigger).disabled) return;
    e.stopPropagation();
    this.toggle();
  };

  private _onTriggerKeyDown = (e: KeyboardEvent) => {
    if (this.disabled || (e.currentTarget as HeadlessDropdownMenuTrigger).disabled) return;
    // Enter or Space held down acts once: the press that opened the menu must not
    // select as well, and the press that selected must not open the menu again.
    if (e.repeat && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      return;
    }
    // Focus stays on the trigger while the menu is open, so the keys of the menu
    // arrive here and not on the content.
    if (this.open) {
      this._onMenuKeyDown(e);
      // They belong to the menu: hp-toolbar, which has the trigger as an item, must
      // not move focus with the same key. Escape is left to a dialog around the menu,
      // which looks at whether it was cancelled.
      if (e.defaultPrevented && e.key !== "Escape") e.stopPropagation();
      return;
    }
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      this.openMenu();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      this.openMenu("first");
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      this.openMenu("last");
    }
  };

  private _onMenuKeyDown = (e: KeyboardEvent) => {
    if (!this.open) return;
    this._flushItemChanges();
    const activeItem = this._items[this._activeIndex];
    switch (e.key) {
      case "ArrowDown":
      case "ArrowRight":
        e.preventDefault();
        this._moveActive(1);
        break;
      case "ArrowUp":
      case "ArrowLeft":
        e.preventDefault();
        this._moveActive(-1);
        break;
      case "Home":
        e.preventDefault();
        this._moveToEdge("first");
        break;
      case "End":
        e.preventDefault();
        this._moveToEdge("last");
        break;
      case "Enter":
      case " ":
        e.preventDefault();
        if (activeItem && !activeItem.disabled) {
          this._activateItem(activeItem);
        }
        break;
      case "Escape":
        e.preventDefault();
        this.close();
        break;
      case "Tab":
        // Tab closes the menu (different from select)
        this.close();
        break;
    }
  };

  private _onItemClick = (e: Event) => {
    const item = e.currentTarget as HeadlessDropdownMenuItem;
    // A click inside a nested hp-dropdown-menu belongs to that menu. The path is used
    // because a listener that ran before this one may have detached the target.
    const root = e
      .composedPath()
      .find((node) => node instanceof Element && node.localName === "hp-dropdown-menu");
    if (root !== this || item.disabled) return;
    this._activateItem(item);
  };

  private _onMutations(records: MutationRecord[]) {
    const hasItem = (node: Node) =>
      node instanceof Element &&
      (node.matches("hp-dropdown-menu-item") ||
        node.querySelector("hp-dropdown-menu-item") !== null);
    const changed = records.some(
      (record) =>
        Array.from(record.addedNodes).some(hasItem) ||
        Array.from(record.removedNodes).some(hasItem),
    );
    if (changed) this._syncItems();
  }

  // The observer reports after the current task. A key press that comes before
  // that asks for the pending changes here.
  private _flushItemChanges() {
    const records = this._itemObserver.takeRecords();
    if (records.length) this._onMutations(records);
  }

  // Items that arrive or leave after connection, for example a list rendered from
  // a request: they get what _sync() gives the items that were there from the start.
  private _syncItems() {
    const previous = this._items[this._activeIndex] ?? null;
    const previousIndex = this._activeIndex;
    this._setupRefs();
    this._bindItems();
    for (const item of this._items) {
      item.setAttribute("role", "menuitem");
      item.setAttribute("aria-disabled", String(item.disabled));
    }

    // The highlight stays on its item, whatever its new position.
    this._activeIndex = previous ? this._items.indexOf(previous) : -1;
    if (previous && this._activeIndex === -1) {
      this._trigger?.removeAttribute("aria-activedescendant");
      this._markHighlighted(null);
    }
    if (!this._open) return;
    this._setupRoving();
    if (this._activeIndex !== -1) return;

    // The highlighted item left, or there was none. When the menu was rendered
    // again, the item with the same value takes over, the one in the same place
    // first. Otherwise the highlight goes where it is when the menu opens.
    const same = (item?: HeadlessDropdownMenuItem) =>
      !!previous && !!item && !item.disabled && item.value === previous.value;
    const sameIndex = same(this._items[previousIndex])
      ? previousIndex
      : this._items.findIndex(same);
    if (sameIndex >= 0) {
      this._setActiveIndex(sameIndex, true);
      return;
    }
    const startIndex = this._items.findIndex((i) => !i.disabled);
    if (startIndex >= 0) this._setActiveIndex(startIndex, true);
  }

  private _activateItem(item: HeadlessDropdownMenuItem) {
    const detail: DropdownMenuSelectDetail = {
      value: item.value,
      label: item.textContent?.trim() || null,
      item: item,
    };
    this.emit("select", detail);
    this.close();
  }

  private _emitHighlight() {
    const active = this._items[this._activeIndex] || null;
    const detail: DropdownMenuHighlightDetail = {
      value: active ? active.value : null,
      label: active ? active.textContent?.trim() || null : null,
      item: active,
    };
    this.emit("highlight", detail);
  }

  private _moveActive(delta: number) {
    const enabled = this._items.filter((i) => !i.disabled);
    if (enabled.length === 0) return;
    const current = this._items[this._activeIndex];
    let idx = enabled.indexOf(current as HeadlessDropdownMenuItem);
    if (idx === -1) idx = 0;
    const next = (idx + delta + enabled.length) % enabled.length;
    const target = enabled[next];
    this._setActiveIndex(this._items.indexOf(target));
  }

  private _moveToEdge(edge: "first" | "last") {
    const enabled = this._items.filter((i) => !i.disabled);
    if (enabled.length === 0) return;
    const target = edge === "first" ? enabled[0] : enabled[enabled.length - 1];
    this._setActiveIndex(this._items.indexOf(target));
  }

  // data-highlighted is on the item that aria-activedescendant names while the menu
  // is open, and on no item while it is closed. Focus is not on the item, so this is
  // what the page styles.
  private _markHighlighted(item: HeadlessDropdownMenuItem | null) {
    if (item !== this._highlighted) this._highlighted?.removeAttribute("data-highlighted");
    item?.setAttribute("data-highlighted", "");
    this._highlighted = item;
  }

  private _setActiveIndex(index: number, fromList = false) {
    if (!this._trigger || !this._content) return;
    if (index < 0 || index >= this._items.length) return;
    this._activeIndex = index;
    const active = this._items[index];
    if (active) {
      if (!active.id) active.id = `hp-dropdown-menu-item-${active.hpId}`;
      this._trigger.setAttribute("aria-activedescendant", active.id);
      this._markHighlighted(this._open ? active : null);
      // Scroll into view
      active.scrollIntoView({ block: "nearest" });
      // A change of the list reports the new highlight at most once per task, which
      // is over when a timer has run: a handler that renders the list again in
      // response must not block the page.
      if (fromList) {
        if (this._listHighlightReported) return;
        this._listHighlightReported = true;
        setTimeout(() => {
          this._listHighlightReported = false;
        });
      }
      this._emitHighlight();
    }
  }

  private _syncDisabled() {
    if (!this._trigger) return;
    // Also the trigger's own state: hp-toolbar skips items by aria-disabled.
    const disabled = this._disabled || this._trigger.hasAttribute("disabled");
    this._trigger.setAttribute("aria-disabled", String(disabled));
  }

  private _sync() {
    // sync structure refs on every cycle (SSR/hydration safety)
    this._setupRefs();
    this._bindParts();

    // trigger ARIA/state
    if (this._trigger) {
      this._trigger.setAttribute("role", "button");
      this._trigger.setAttribute("aria-haspopup", "menu");
      this._trigger.setAttribute("aria-expanded", String(this._open));
      this._syncDisabled();
    }

    // On close, the items leave the tab order before the panel is marked closed. Tab,
    // which closes the menu, must not stop on an item of a panel that fades out, and
    // the browser takes focus from an item whose tabindex is written in a closed panel.
    if (!this._open && this._prevOpen) {
      for (const item of this._items) item.setAttribute("tabindex", "-1");
    }

    // content ARIA/state
    if (this._content) {
      this._content.setAttribute("role", "menu");
      this._content.removeAttribute("data-hp-overlay-content");
      this._content.setAttribute("data-state", this._open ? "open" : "closed");
      this._content.setAttribute("aria-hidden", this._open ? "false" : "true");
      if (!this._content.id) this._content.id = `hp-dropdown-menu-content-${this.hpId}`;
      if (this._trigger) {
        this._trigger.setAttribute("aria-controls", this._content.id);
      }
    }

    // items ARIA
    for (const item of this._items) {
      item.setAttribute("role", "menuitem");
      item.setAttribute("aria-disabled", String(item.disabled));
    }
    if (!this._open) this._markHighlighted(null);

    // roving setup when open
    if (this._open) {
      this._setupRoving();
      const startIndex = this._items.findIndex((i) => !i.disabled);
      if (startIndex >= 0) this._setActiveIndex(startIndex);

      // Per-open AbortController so global listeners + position loop tear down
      // automatically on close() OR if the host disconnects without close().
      this._openController?.abort();
      this._openController = new AbortController();
      const sig = this._openController.signal;

      this._computePosition();
      startPositionLoop(() => this._computePosition(), sig);

      document.addEventListener("click", this._onClickOutside, { signal: sig });
      document.addEventListener("keydown", this._onGlobalKeydown, { signal: sig });

      if (this._trigger) {
        this._scrollParents = getScrollParents(this._trigger);
        for (const parent of this._scrollParents) {
          parent.addEventListener("scroll", this._onScrollOrResize, {
            signal: sig,
            passive: true,
          } as AddEventListenerOptions);
        }
      }
      window.addEventListener("resize", this._onScrollOrResize, {
        signal: sig,
        passive: true,
      });
      if (!this._prevOpen) this.emit("open");
    } else {
      this._removeGlobalListeners();
      if (this._prevOpen) this.emit("close");
    }
    this._prevOpen = this._open;
  }

  private _removeGlobalListeners() {
    this._openController?.abort();
    this._openController = null;
    this._scrollParents = [];
  }

  private _onClickOutside = (e: MouseEvent) => {
    if (!this._open || !this._trigger || !this._content) return;
    // The path, not `target`: in a shadow root the target seen from the document is the host
    if (!e.composedPath().includes(this)) this.close();
  };

  private _onGlobalKeydown = (e: KeyboardEvent) => {
    if (e.key === "Escape" && this._open) {
      e.preventDefault();
      this.close();
    }
  };

  private _onScrollOrResize = () => {
    if (this._open) this.close();
  };

  // Public API
  openMenu(edge?: "first" | "last") {
    if (this.disabled) return;
    this.open = true;
    if (edge) this._moveToEdge(edge);
  }

  close() {
    this.open = false;
    // return focus to trigger
    this._trigger?.focus();
  }

  toggle() {
    this.open = !this.open;
  }
}

@customElement("hp-dropdown-menu-trigger")
export class HeadlessDropdownMenuTrigger extends HeadlessElement {
  // The root it reported to. A trigger or a content that leaves it is released there.
  private _root: HeadlessDropdownMenu | null = null;

  @property({ type: Boolean, reflect: true }) disabled = false;

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "dropdown-menu-trigger");
    if (!this.hasAttribute("tabindex") && !this.disabled) {
      this.setAttribute("tabindex", "0");
    }
    // With `disabled` set before `tabindex`, the attribute callback ran too early
    if (this.disabled) syncTriggerTabindex(this, true);
    const root = this.closest<HeadlessDropdownMenu>("hp-dropdown-menu");
    if (root !== this._root) this._root?.["_syncParts"]?.();
    this._root = root;
    root?.["_syncParts"]?.();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._root?.["_syncParts"]?.();
  }

  attributeChangedCallback(name: string, old: string | null, next: string | null) {
    super.attributeChangedCallback(name, old, next);
    if (name !== "disabled" || (old === null) === (next === null)) return;
    // The root writes it again, with its own state, if there is one
    if (next !== null) {
      this.setAttribute("aria-disabled", "true");
    } else {
      this.removeAttribute("aria-disabled");
    }
    syncTriggerTabindex(this, next !== null);
    this.closest<HeadlessDropdownMenu>("hp-dropdown-menu")?.["_syncDisabled"]?.();
  }
}

@customElement("hp-dropdown-menu-content")
export class HeadlessDropdownMenuContent extends HeadlessElement {
  // The root it reported to. A trigger or a content that leaves it is released there.
  private _root: HeadlessDropdownMenu | null = null;

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "dropdown-menu-content");
    if (!this.id) this.id = `hp-dropdown-menu-content-${this.hpId}`;
    const root = this.closest<HeadlessDropdownMenu>("hp-dropdown-menu");
    if (root !== this._root) this._root?.["_syncParts"]?.();
    this._root = root;
    root?.["_syncParts"]?.();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._root?.["_syncParts"]?.();
  }
}

@customElement("hp-dropdown-menu-item")
export class HeadlessDropdownMenuItem extends HeadlessElement {
  private _disabled = false;

  @property({ type: String, reflect: true, useDefault: true }) value = "";

  @property({ type: Boolean, reflect: true })
  get disabled(): boolean {
    return this._disabled;
  }
  set disabled(v: boolean) {
    this._disabled = Boolean(v);
    // hp-dropdown-menu writes the attribute first; keep it current from then on.
    if (this.hasAttribute("aria-disabled")) {
      this.setAttribute("aria-disabled", String(this._disabled));
    }
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "dropdown-menu-item");
    if (!this.id) this.id = `hp-dropdown-menu-item-${this.hpId}`;
    // Ensure focusability for roving tabindex
    if (!this.hasAttribute("tabindex")) this.setAttribute("tabindex", "-1");
  }
}

@customElement("hp-dropdown-menu-separator")
export class HeadlessDropdownMenuSeparator extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "dropdown-menu-separator");
    this.setAttribute("role", "separator");
  }
}

@customElement("hp-dropdown-menu-label")
export class HeadlessDropdownMenuLabel extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "dropdown-menu-label");
    this.setAttribute("role", "presentation");
  }
}
