import {
  HeadlessElement,
  MenuController,
  customElement,
  getScrollParents,
  ownPart,
} from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import type { ContextMenuSelectDetail, ContextMenuHighlightDetail } from "./types.js";

/** Where the highlight starts when a key gives focus back to the menu. */
const EDGE_OF_KEY: Partial<Record<string, "first" | "last">> = {
  ArrowDown: "first",
  Home: "first",
  ArrowUp: "last",
  End: "last",
};

/**
 * The open menu, or the last one that opened of several. Not a static field: the build turns one
 * into a static block, and Safari before 16.4 then rejects the whole file.
 */
let currentOpen: HeadlessContextMenu | null = null;

@customElement("hp-context-menu")
export class HeadlessContextMenu extends HeadlessElement {
  private _open = false;
  /** Whether hp-open was the last of hp-open and hp-close to be emitted. */
  private _reportedOpen = false;
  private _isOpening = false;
  private _trigger: HeadlessContextMenuTrigger | null = null;
  private _content: HeadlessContextMenuContent | null = null;
  /** Of the current content. There is none while the menu is out of the document. */
  private _controller: MenuController | null = null;
  private _startAt: "first" | "last" = "first";
  private _cursorX = 0;
  private _cursorY = 0;
  private _openScope: AbortController | null = null;
  private _previousFocus: HTMLElement | null = null;
  private _isGivingFocusBack = false;
  private _focusBeforePress: WeakRef<HTMLElement> | null = null;
  private _pressController: AbortController | null = null;
  /** The last highlighted item and its place in the list, for when it is removed. */
  private _lastItem: HeadlessContextMenuItem | null = null;
  private _lastIndex = -1;
  private _isListChange = false;
  private _reportedListChange = false;
  private _listObserver = new MutationObserver(() => this._onListChange());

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
    this._sync();
    requestAnimationFrame(() => this._sync());
    this._listObserver.observe(this, { childList: true, subtree: true });
    this.addEventListener("pointerdown", this._onPointerDown, true);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._listObserver.disconnect();
    this._endPress();
    this._endOpenScope();
    this._destroyController();
  }

  // The trigger and the content of the moment: either may arrive after the root, or be
  // replaced. Neither is the one of a menu nested in this one.
  private _bindParts() {
    const trigger = ownPart(this, "hp-context-menu-trigger") as HeadlessContextMenuTrigger | null;
    if (trigger !== this._trigger) {
      this._trigger?.removeEventListener("contextmenu", this._onContextMenu);
      this._trigger?.removeEventListener("keydown", this._onTriggerKeyDown);
      trigger?.addEventListener("contextmenu", this._onContextMenu);
      trigger?.addEventListener("keydown", this._onTriggerKeyDown);
      this._trigger = trigger;
    }
    const content = ownPart(this, "hp-context-menu-content") as HeadlessContextMenuContent | null;
    if (content !== this._content) {
      this._destroyController();
      this._content = content;
    }
    if (content && this.isConnected) this._controller ??= this._createController(content);
  }

  // Called by the trigger and the content when they connect or leave. When the definitions
  // are loaded before the markup, the root connects before its children exist.
  private _syncParts() {
    if (this.isConnected) this._sync();
    else this._bindParts();
  }

  private _createController(content: HeadlessContextMenuContent): MenuController {
    return new MenuController({
      content,
      anchor: () => new DOMRect(this._cursorX, this._cursorY, 0, 0),
      placement: "inline-end",
      // Otherwise focus on an item scrolls a container of the trigger, and that closes the menu
      keepVisible: true,
      itemSelector: "hp-context-menu-item",
      returnFocus: () => this._previousFocus,
      onOpenChange: (open) => {
        if (open) this._writeState();
        else this.open = false;
      },
      onActivate: (item) => this._activateItem(item as HeadlessContextMenuItem),
      onHighlight: (item) => this._onHighlight(item as HeadlessContextMenuItem | null),
      isInside: (target) => this._isGivingFocusBack || this.contains(target),
    });
  }

  private _destroyController() {
    this._controller?.destroy();
    this._controller = null;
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
    // While the menu is open, focus is in it and not where it goes back to
    if (!this._open) this._previousFocus = focusBeforePress ?? this._focusToReturnTo();
    this.openMenu("first");
  };

  private _onTriggerKeyDown = (e: KeyboardEvent) => {
    if (this.disabled) return;
    // Shift+F10 or ContextMenu key opens the context menu
    if ((e.key === "F10" && e.shiftKey) || e.key === "ContextMenu") {
      e.preventDefault();
      // Position at center of the focused element
      const target = this._activeElement() ?? this._trigger!;
      const rect = target.getBoundingClientRect();
      this._cursorX = rect.left + rect.width / 2;
      this._cursorY = rect.top + rect.height / 2;
      this._previousFocus = target;
      this.openMenu("first");
    }
  };

  // Another open menu, which closes when this one opens. One whose content has this menu in it
  // stays open.
  private _otherOpen(): HeadlessContextMenu | null {
    const other = currentOpen;
    return other === this || other?._content?.contains(this) ? null : other;
  }

  // While a menu of any kind nested in the content is open, the focus is for that one
  private _hasNestedOpen(): boolean {
    return !!this._content?.querySelector('[role="menu"][data-state="open"]');
  }

  private _activateItem(item: HeadlessContextMenuItem) {
    const detail: ContextMenuSelectDetail = {
      value: item.value,
      label: item.textContent?.trim() || null,
      item: item,
    };
    // Before the event: a listener that moves focus keeps it, and a dialog opened there
    // gives focus back to an element that is still visible.
    this._giveFocusBack();
    this.emit("select", detail);
    this.close();
  }

  private _onHighlight(item: HeadlessContextMenuItem | null) {
    if (!item) return;
    this._lastItem = item;
    this._lastIndex = this._items().indexOf(item);
    // A change of the list reports the new highlight at most once per task, which is over
    // when a timer has run: a handler that renders the list again in response must not
    // block the page.
    if (this._isListChange) {
      if (this._reportedListChange) return;
      this._reportedListChange = true;
      setTimeout(() => {
        this._reportedListChange = false;
      });
    }
    const detail: ContextMenuHighlightDetail = {
      value: item.value,
      label: item.textContent?.trim() || null,
      item,
    };
    this.emit("highlight", detail);
  }

  private _items(): HeadlessContextMenuItem[] {
    const items = this.querySelectorAll<HeadlessContextMenuItem>("hp-context-menu-item");
    return Array.from(items).filter((item) => item.closest("hp-context-menu") === this);
  }

  // Focus is lost when its item is removed, and the keyboard would stop working. It is on the
  // content while there is no item to focus.
  private _onListChange() {
    if (!this._controller?.isOpen || !this._content || this._hasNestedOpen()) return;
    const active = this._activeElement();
    if (active !== this._content && !this._isNowhere(active)) return;
    // From a frame without focus, this would take focus from the page the user is working in
    if (window.parent !== window && !document.hasFocus()) return;

    const items = this._items();
    const last = this._lastItem;
    // The user pressed something in the panel that is not an item
    if (active === this._content && last && items.includes(last)) return;

    // When the list was rendered again, the item with the same value takes over, the one in
    // the same place first. Otherwise the highlight goes where it is when the menu opens.
    const usable = items.filter((item) => !item.disabled && (item.checkVisibility?.() ?? true));
    const same = usable.filter((item) => !!last && item.value === last.value);
    const next =
      usable.find((item) => item === last) ??
      same.find((item) => items.indexOf(item) === this._lastIndex);
    this._isListChange = true;
    this._controller.focusItem(next ?? same[0] ?? usable[0] ?? this._content);
    this._isListChange = false;
  }

  private _sync() {
    this._bindParts();
    if (this._open) this._show();
    else this._hide();
  }

  private _show() {
    const controller = this._controller;
    if (controller && !controller.isOpen) {
      this._otherOpen()?.close();
      // oxlint-disable-next-line typescript/no-this-alias
      currentOpen = this;
      this._previousFocus ??= this._focusedElement();
      this._lastItem = null;
      this._startOpenScope();
      this._isOpening = true;
      controller.open(this._startAt);
      this._isOpening = false;
      if (controller.isOpen) this._keepFocusInContent();
    }
    this._writeState();
    // A listener of hp-highlight may have closed the menu
    if (this._open) this._reportOpen();
  }

  private _reportOpen() {
    if (this._reportedOpen) return;
    this._reportedOpen = true;
    this.emit("open");
  }

  private _hide() {
    // A listener of hp-highlight closes the menu before hp-open was emitted
    if (this._isOpening) this._reportOpen();
    const active = this._activeElement();
    const inMenu = !!active && !!this._content?.contains(active);
    if (this._controller?.isOpen) {
      // Comes back here through onOpenChange. Focus that the user or the page has already
      // moved out of the menu stays there.
      this._controller.close({ restoreFocus: inMenu || this._isNowhere(active) });
      return;
    }
    this._endOpenScope();
    // A press outside closes the menu before the browser moves focus
    if (inMenu && this._reportedOpen) this._giveFocusBack();
    this._writeState();
    if (!this._reportedOpen) return;
    this._reportedOpen = false;
    this._previousFocus = null;
    this.emit("close");
  }

  private _writeState() {
    const state = this._open ? "open" : "closed";
    this._trigger?.setAttribute("data-state", state);
    if (!this._content) return;
    this._content.setAttribute("role", "menu");
    this._content.setAttribute("data-state", state);
    this._content.setAttribute("aria-hidden", String(!this._open));
    // Focusable from code and by a press on a label: the keys must keep reaching the menu
    if (!this._content.hasAttribute("tabindex")) this._content.setAttribute("tabindex", "-1");
  }

  // What closes the menu besides the controller
  private _startOpenScope() {
    this._openScope?.abort();
    this._openScope = new AbortController();
    const { signal } = this._openScope;
    // For when focus is not in the menu, for example after a press on the trigger
    document.addEventListener("keydown", this._onGlobalKeydown, { signal });
    const scrollParents = this._trigger ? getScrollParents(this._trigger) : [];
    for (const parent of scrollParents) {
      parent.addEventListener("scroll", this._onScrollOrResize, { signal, passive: true });
    }
    window.addEventListener("resize", this._onScrollOrResize, { signal, passive: true });
  }

  private _endOpenScope() {
    this._openScope?.abort();
    this._openScope = null;
    if (currentOpen === this) currentOpen = null;
  }

  // Without an item that can take focus, the content does
  private _keepFocusInContent() {
    if (this._content?.contains(this._activeElement())) return;
    // The menu closes when the page scrolls
    this._content?.focus({ preventScroll: true });
  }

  // Focus goes back to where it was before the menu opened, unless the user or the
  // page has already moved it out of the menu.
  private _giveFocusBack() {
    const active = this._activeElement();
    const inMenu = !!active && !!this._content?.contains(active);
    if (!inMenu && !this._isNowhere(active)) return;
    // The menu is still open while an item is activated, and this must not dismiss it
    this._isGivingFocusBack = true;
    this._previousFocus?.focus({ preventScroll: true });
    // Nothing took focus back: it does not stay in a closed menu
    if (inMenu && this._activeElement() === active) active.blur();
    this._isGivingFocusBack = false;
  }

  private _isNowhere(active: Element | null): boolean {
    return !active || active === document.body;
  }

  private _focusedElement(): HTMLElement | null {
    const active = this._activeElement();
    return this._isNowhere(active) ? null : active;
  }

  // The focused element, or null when it is the page. Focus in another open menu, which
  // closes when this one opens, stands for the element that menu would give it back to.
  private _focusToReturnTo(): HTMLElement | null {
    const active = this._focusedElement();
    const other = this._otherOpen();
    return other?._content?.contains(active) ? other._previousFocus : active;
  }

  // The focused element as the menu sees it. In a shadow root, document.activeElement
  // is the host, which is neither the element to go back to nor inside the content.
  private _activeElement(): HTMLElement | null {
    const root = this.getRootNode() as Document | ShadowRoot;
    let active = root.activeElement ?? document.activeElement;
    while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
    return active as HTMLElement | null;
  }

  private _onGlobalKeydown = (e: KeyboardEvent) => {
    if (!this._open) return;
    if (e.key === "Escape") {
      if (e.defaultPrevented) return;
      e.preventDefault();
      this.close();
      return;
    }
    // The browser takes focus from an item that is hidden, and nothing reports it
    const edge = EDGE_OF_KEY[e.key];
    if (!edge || e.ctrlKey || e.metaKey || e.altKey || this._hasNestedOpen()) return;
    if (!this._isNowhere(this._activeElement())) return;
    e.preventDefault();
    this.openMenu(edge);
  };

  private _onScrollOrResize = () => {
    if (this._open) this.close();
  };

  // Public API
  openMenu(edge: "first" | "last" = "first") {
    if (this.disabled) return;
    if (this._controller?.isOpen) {
      this._controller.open(edge);
      this._keepFocusInContent();
      return;
    }
    this._startAt = edge;
    this.open = true;
    this._startAt = "first";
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
    if (this.isConnected) this._sync();
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "context-menu-item");
    if (!this.id) this.id = `hp-context-menu-item-${this.hpId}`;
    this._sync();
    requestAnimationFrame(() => this._sync());
  }

  private _sync() {
    this.setAttribute("role", "menuitem");
    this.setAttribute("aria-disabled", String(this._disabled));
    // The menu moves focus to it. It is never a tab stop.
    this.setAttribute("tabindex", "-1");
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
