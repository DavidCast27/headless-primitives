import {
  HeadlessElement,
  customElement,
  RovingTabindex,
  getScrollParents,
} from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import type { ContextMenuSelectDetail, ContextMenuHighlightDetail } from "./types.js";

@customElement("hp-context-menu")
export class HeadlessContextMenu extends HeadlessElement {
  static _currentOpen: HeadlessContextMenu | null = null;

  private _open = false;
  private _prevOpen = false;
  private _trigger: HeadlessContextMenuTrigger | null = null;
  private _content: HeadlessContextMenuContent | null = null;
  private _items: HeadlessContextMenuItem[] = [];
  private _activeIndex: number = -1;
  private _highlighted: HeadlessContextMenuItem | null = null;
  private _cursorX = 0;
  private _cursorY = 0;
  private _openController: AbortController | null = null;
  // Never disconnected: an item removed while the menu is out of the document
  // must lose its click listener too.
  private _itemObserver = new MutationObserver((records) => this._onMutations(records));
  private _boundItems = new Set<HeadlessContextMenuItem>();
  private _boundTrigger: HeadlessContextMenuTrigger | null = null;
  private _boundContent: HeadlessContextMenuContent | null = null;
  private _listHighlightReported = false;
  private _previousFocus: HTMLElement | null = null;
  private _focusBeforePress: WeakRef<HTMLElement> | null = null;
  private _pressController: AbortController | null = null;
  private _scrollParents: EventTarget[] = [];

  @property({ type: Boolean, reflect: true }) disabled = false;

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
    this.setAttribute("data-hp-component", "context-menu");
    this._setupRefs();
    this._bind();
    this._sync();
    requestAnimationFrame(() => this._sync());
    this._itemObserver.observe(this, { childList: true, subtree: true });
    this.addEventListener("pointerdown", this._onPointerDown, true);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._endPress();
    this._removeGlobalListeners();
    if (HeadlessContextMenu._currentOpen === this) {
      HeadlessContextMenu._currentOpen = null;
    }
  }

  private _setupRefs() {
    this._trigger = this.querySelector("hp-context-menu-trigger");
    this._content = this.querySelector("hp-context-menu-content");
    this._items = Array.from(this.querySelectorAll("hp-context-menu-item"));
  }

  private _bind() {
    this._bindParts();
    this._bindItems();
  }

  // The listeners are on the trigger and the content of the moment, once: either
  // may arrive after the root, or be replaced.
  private _bindParts() {
    if (this._trigger !== this._boundTrigger) {
      this._boundTrigger?.removeEventListener("contextmenu", this._onContextMenu);
      this._boundTrigger?.removeEventListener("keydown", this._onTriggerKeyDown);
      this._trigger?.addEventListener("contextmenu", this._onContextMenu);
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
    const trigger = this.querySelector("hp-context-menu-trigger");
    const content = this.querySelector("hp-context-menu-content");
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
  // or that belong to a nested hp-context-menu.
  private _bindItems() {
    const own = new Set(this._items.filter((item) => item.closest("hp-context-menu") === this));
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
      const idx = this._items.indexOf(el as unknown as HeadlessContextMenuItem);
      this._setActiveIndex(idx);
    });
    focusables.forEach((el, idx) => {
      el.setAttribute("tabindex", idx === 0 ? "0" : "-1");
    });
  }

  private _computePosition() {
    if (!this._content) return;
    const rootRect = this.getBoundingClientRect();
    const left = this._cursorX - rootRect.left;
    const top = this._cursorY - rootRect.top;
    this._content.style.left = `${left}px`;
    this._content.style.top = `${top}px`;
  }

  // The browser moves focus on the press, before it fires `contextmenu`: to the
  // focusable element under the pointer, or to the page when there is none.
  private _onPointerDown = (e: PointerEvent) => {
    this._endPress();
    const focused = this._open ? null : this._focusToReturnTo();
    if (!focused) return;
    this._focusBeforePress = new WeakRef(focused);
    // The record is for the first `contextmenu` after this press, however late it comes:
    // some platforms fire it after the release. What the user or the page does next ends
    // it, also when that event does not get here. A `click` says that the press was not
    // one that opens a context menu; a listener of it can open the menu from code.
    const pressed = new WeakSet(e.composedPath());
    let fired = false;
    this._pressController = new AbortController();
    const { signal } = this._pressController;
    const end = (next: Event) => {
      if (signal.aborted) return;
      // The press itself moves focus only to an element around the pointer
      if (next.type === "focusin" && pressed.has(next.composedPath()[0])) return;
      // A modifier key held down since before the press
      if (next.type === "keydown" && (next as KeyboardEvent).repeat) return;
      if (next.type === "contextmenu" && !fired) {
        fired = true;
        return;
      }
      this._endPress();
    };
    for (const type of ["contextmenu", "click", "pointerdown", "keydown", "focusin"]) {
      window.addEventListener(type, end, { capture: true, signal });
    }
  };

  private _endPress() {
    this._pressController?.abort();
    this._pressController = null;
    this._focusBeforePress = null;
  }

  private _onContextMenu = (e: MouseEvent) => {
    const focusBeforePress = this._focusBeforePress?.deref();
    this._endPress();
    if (this.disabled) return;
    e.preventDefault();
    e.stopPropagation();
    this._cursorX = e.clientX;
    this._cursorY = e.clientY;
    // While the menu is open, focus is on the content and not where it goes back to
    if (!this._open) this._previousFocus = focusBeforePress ?? this._focusToReturnTo();

    // Close any other open context menu
    if (HeadlessContextMenu._currentOpen && HeadlessContextMenu._currentOpen !== this) {
      HeadlessContextMenu._currentOpen.close();
    }

    this.openMenu("first");
  };

  private _onTriggerKeyDown = (e: KeyboardEvent) => {
    if (this.disabled) return;
    // Shift+F10 or ContextMenu key opens the context menu
    if ((e.key === "F10" && e.shiftKey) || e.key === "ContextMenu") {
      e.preventDefault();
      // Position at center of the focused element
      const target = (document.activeElement || this._trigger) as HTMLElement;
      const rect = target.getBoundingClientRect();
      this._cursorX = rect.left + rect.width / 2;
      this._cursorY = rect.top + rect.height / 2;
      this._previousFocus = this._activeElement() ?? target;

      if (HeadlessContextMenu._currentOpen && HeadlessContextMenu._currentOpen !== this) {
        HeadlessContextMenu._currentOpen.close();
      }

      this.openMenu("first");
    }
  };

  private _onMenuKeyDown = (e: KeyboardEvent) => {
    if (!this.open) return;
    // Enter or Space held down acts once: when that press opened the menu from
    // code, it must not select as well.
    if (e.repeat && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      return;
    }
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
        this.close();
        break;
    }
  };

  private _onItemClick = (e: Event) => {
    const item = e.currentTarget as HeadlessContextMenuItem;
    // A click inside a nested hp-context-menu belongs to that menu. The path is used
    // because a listener that ran before this one may have detached the target.
    const root = e
      .composedPath()
      .find((node) => node instanceof Element && node.localName === "hp-context-menu");
    if (root !== this || item.disabled) return;
    this._activateItem(item);
  };

  private _onMutations(records: MutationRecord[]) {
    const hasItem = (node: Node) =>
      node instanceof Element &&
      (node.matches("hp-context-menu-item") || node.querySelector("hp-context-menu-item") !== null);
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
      this._content?.removeAttribute("aria-activedescendant");
      this._markHighlighted(null);
    }
    if (!this._open) return;
    this._setupRoving();
    if (this._activeIndex !== -1) return;

    // The highlighted item left, or there was none. When the menu was rendered
    // again, the item with the same value takes over, the one in the same place
    // first. Otherwise the highlight goes where it is when the menu opens.
    const same = (item?: HeadlessContextMenuItem) =>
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

  private _activateItem(item: HeadlessContextMenuItem) {
    const detail: ContextMenuSelectDetail = {
      value: item.value,
      label: item.textContent?.trim() || null,
      item: item,
    };
    // Before the event: a listener that moves focus keeps it, and a dialog opened there
    // gives focus back to an element that is still visible.
    this._restoreFocus();
    this.emit("select", detail);
    this.close();
  }

  private _emitHighlight() {
    const active = this._items[this._activeIndex] || null;
    const detail: ContextMenuHighlightDetail = {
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
    let idx = enabled.indexOf(current as HeadlessContextMenuItem);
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
  private _markHighlighted(item: HeadlessContextMenuItem | null) {
    if (item !== this._highlighted) this._highlighted?.removeAttribute("data-highlighted");
    item?.setAttribute("data-highlighted", "");
    this._highlighted = item;
  }

  private _setActiveIndex(index: number, fromList = false) {
    if (!this._content) return;
    if (index < 0 || index >= this._items.length) return;
    this._activeIndex = index;
    const active = this._items[index];
    if (active) {
      if (!active.id) active.id = `hp-context-menu-item-${active.hpId}`;
      this._content.setAttribute("aria-activedescendant", active.id);
      this._markHighlighted(this._open ? active : null);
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

  private _sync() {
    this._setupRefs();
    this._bindParts();

    // trigger state
    if (this._trigger) {
      this._trigger.setAttribute("data-state", this._open ? "open" : "closed");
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
      this._content.setAttribute("data-state", this._open ? "open" : "closed");
      this._content.setAttribute("aria-hidden", this._open ? "false" : "true");
      if (!this._content.id) this._content.id = `hp-context-menu-content-${this.hpId}`;
      // Focusable from code only: it has focus while the menu is open
      if (!this._content.hasAttribute("tabindex")) this._content.setAttribute("tabindex", "-1");
    }

    // items ARIA
    for (const item of this._items) {
      item.setAttribute("role", "menuitem");
      item.setAttribute("aria-disabled", String(item.disabled));
    }
    if (!this._open) this._markHighlighted(null);

    if (this._open) {
      HeadlessContextMenu._currentOpen = this;
      this._setupRoving();
      const startIndex = this._items.findIndex((i) => !i.disabled);
      if (startIndex >= 0) this._setActiveIndex(startIndex);

      this._computePosition();
      if (!this._prevOpen) this._previousFocus ??= this._activeElement();
      this._focusContent();

      this._openController?.abort();
      this._openController = new AbortController();
      const sig = this._openController.signal;

      document.addEventListener("click", this._onClickOutside, { signal: sig });
      document.addEventListener("contextmenu", this._onClickOutside, { signal: sig });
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
      if (HeadlessContextMenu._currentOpen === this) {
        HeadlessContextMenu._currentOpen = null;
      }
      this._removeGlobalListeners();
      if (this._prevOpen) {
        this._restoreFocus();
        this._previousFocus = null;
        this.emit("close");
      }
    }
    this._prevOpen = this._open;
  }

  // The content carries aria-activedescendant and the key handler, so it is the
  // element that has focus while the menu is open.
  private _focusContent() {
    if (!this._content || this._content.contains(this._activeElement())) return;
    // The menu closes when the page scrolls
    this._content.focus({ preventScroll: true });
  }

  // Focus goes back to where it was before the menu opened, unless the user or the
  // page has already moved it out of the menu.
  private _restoreFocus() {
    const active = this._activeElement();
    const inMenu = !!active && !!this._content?.contains(active);
    if (active && active !== document.body && !inMenu) return;
    const previous = this._previousFocus;
    // With the body as the active element, nothing had focus
    if (previous && previous !== document.body && typeof previous.focus === "function") {
      previous.focus({ preventScroll: true });
    }
    // Nothing took focus back: it does not stay in a closed menu
    if (inMenu && this._activeElement() === active) active.blur();
  }

  // The focused element, or null when it is the page. Focus in another open menu, which
  // closes when this one opens, stands for the element that menu would give it back to.
  private _focusToReturnTo(): HTMLElement | null {
    const active = this._activeElement();
    const other = HeadlessContextMenu._currentOpen;
    const element =
      other && other !== this && other._content?.contains(active) ? other._previousFocus : active;
    return element === document.body ? null : element;
  }

  // The focused element as the menu sees it. In a shadow root, document.activeElement
  // is the host, which is neither the element to go back to nor inside the content.
  private _activeElement(): HTMLElement | null {
    const root = this.getRootNode() as Document | ShadowRoot;
    let active = root.activeElement ?? document.activeElement;
    while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
    return active as HTMLElement | null;
  }

  private _removeGlobalListeners() {
    this._openController?.abort();
    this._openController = null;
    this._scrollParents = [];
  }

  private _onClickOutside = (e: MouseEvent) => {
    if (!this._open) return;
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
  }

  toggle() {
    this.open = !this.open;
  }
}

@customElement("hp-context-menu-trigger")
export class HeadlessContextMenuTrigger extends HeadlessElement {
  // The root it reported to. A trigger or a content that leaves it is released there.
  private _root: HeadlessContextMenu | null = null;

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "context-menu-trigger");
    const root = this.closest<HeadlessContextMenu>("hp-context-menu");
    if (root !== this._root) this._root?.["_syncParts"]?.();
    this._root = root;
    root?.["_syncParts"]?.();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._root?.["_syncParts"]?.();
  }
}

@customElement("hp-context-menu-content")
export class HeadlessContextMenuContent extends HeadlessElement {
  // The root it reported to. A trigger or a content that leaves it is released there.
  private _root: HeadlessContextMenu | null = null;

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "context-menu-content");
    if (!this.id) this.id = `hp-context-menu-content-${this.hpId}`;
    const root = this.closest<HeadlessContextMenu>("hp-context-menu");
    if (root !== this._root) this._root?.["_syncParts"]?.();
    this._root = root;
    root?.["_syncParts"]?.();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._root?.["_syncParts"]?.();
  }
}

@customElement("hp-context-menu-item")
export class HeadlessContextMenuItem extends HeadlessElement {
  private _disabled = false;

  @property({ type: String, reflect: true, useDefault: true }) value = "";

  @property({ type: Boolean, reflect: true })
  get disabled(): boolean {
    return this._disabled;
  }
  set disabled(v: boolean) {
    this._disabled = Boolean(v);
    // hp-context-menu writes the attribute first; keep it current from then on.
    if (this.hasAttribute("aria-disabled")) {
      this.setAttribute("aria-disabled", String(this._disabled));
    }
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "context-menu-item");
    if (!this.id) this.id = `hp-context-menu-item-${this.hpId}`;
    if (!this.hasAttribute("tabindex")) this.setAttribute("tabindex", "-1");
  }
}

@customElement("hp-context-menu-separator")
export class HeadlessContextMenuSeparator extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "context-menu-separator");
    this.setAttribute("role", "separator");
  }
}

@customElement("hp-context-menu-label")
export class HeadlessContextMenuLabel extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "context-menu-label");
    this.setAttribute("role", "presentation");
  }
}
