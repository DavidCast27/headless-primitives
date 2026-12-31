import {
  HeadlessElement,
  MenuController,
  customElement,
  getScrollParents,
  ownPart,
  syncTriggerTabindex,
} from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import type { DropdownMenuSelectDetail, DropdownMenuHighlightDetail } from "./types.js";

const ITEM = "hp-dropdown-menu-item";

/** How long to wait for a panel that a transition still hides, and that cannot take focus. */
const FOCUS_TIMEOUT_MS = 500;

type Edge = "first" | "last";

/** Where focus goes when a key brings it back into the menu. */
const EDGE_OF_KEY: Partial<Record<string, Edge>> = {
  ArrowDown: "first",
  Home: "first",
  ArrowUp: "last",
  End: "last",
};

/** The element inside the panel that has focus, with what is needed to replace it. */
interface PanelFocus {
  element: Element;
  /** The menu that the element belongs to: this one, or one nested in it. */
  owner: Element | null;
  /** Position among the items of this menu, or -1. */
  index: number;
}

@customElement("hp-dropdown-menu")
export class HeadlessDropdownMenu extends HeadlessElement {
  private _open = false;
  /** Between connectedCallback and disconnectedCallback. An upgrade sets attributes before. */
  private _isActive = false;
  private _reportedOpen = false;
  /** The item to start on, until one has focus. */
  private _edge: Edge = "first";
  /** The menu opened without a content, which gets focus when it arrives. */
  private _isFocusPending = false;
  private _trigger: HeadlessDropdownMenuTrigger | null = null;
  private _content: HeadlessDropdownMenuContent | null = null;
  /** Drives the content of the moment, while the root is in the document. */
  private _controller: MenuController | null = null;
  private _openScope: AbortController | null = null;
  private _panelFocus: PanelFocus | null = null;
  private _isMovingWithList = false;
  private _listHighlightReported = false;
  private _isScrollFromFocus = false;
  private _itemObserver = new MutationObserver((records) => this._onMutations(records));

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
    this._sync(this._isActive);
  }

  connectedCallback() {
    super.connectedCallback();
    this._isActive = true;
    this.setAttribute("data-hp-component", "dropdown-menu");
    const options = { signal: this.signal };
    this.addEventListener("click", this._onClick, options);
    this.addEventListener("focusin", this._onFocusIn, options);
    this.addEventListener("pointermove", this._onPointerMove, { ...options, capture: true });
    this._itemObserver.observe(this, { childList: true, subtree: true });
    // A menu that is open from the start does not take focus from the page.
    this._sync();
    requestAnimationFrame(() => this._sync());
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._isActive = false;
    this._itemObserver.disconnect();
    this._destroyController();
    this._panelFocus = null;
  }

  // Parts

  // The listeners are on the trigger and the content of the moment, once: either
  // may arrive after the root, or be replaced.
  private _bindParts() {
    const trigger = ownPart(this, "hp-dropdown-menu-trigger") as HeadlessDropdownMenuTrigger | null;
    if (trigger !== this._trigger) {
      this._trigger?.removeEventListener("click", this._onTriggerClick);
      this._trigger?.removeEventListener("keydown", this._onTriggerKeyDown);
      trigger?.addEventListener("click", this._onTriggerClick);
      trigger?.addEventListener("keydown", this._onTriggerKeyDown);
      this._trigger = trigger;
    }

    const content = ownPart(this, "hp-dropdown-menu-content") as HeadlessDropdownMenuContent | null;
    if (content !== this._content || !this._isActive) this._destroyController();
    this._content = content;
    if (content && this._isActive) this._controller ??= this._createController(content);
  }

  // Called by the trigger and the content when they connect or leave. When the definitions
  // are loaded before the markup, the root connects before its children exist.
  private _syncParts() {
    if (this._isActive) this._sync();
    else this._bindParts();
  }

  private _createController(content: HTMLElement): MenuController {
    // oxlint-disable-next-line typescript/no-this-alias
    const root = this;
    return new MenuController({
      content,
      // Read on each use, so that replacing the trigger keeps the panel and its focus.
      get trigger() {
        return root._trigger ?? undefined;
      },
      // The trigger again, but before `hp-close`, whose handler may move focus elsewhere.
      returnFocus: () => this._trigger,
      placement: "bottom-start",
      itemSelector: ITEM,
      onOpenChange: (open) => {
        if (open) return;
        this._endOpen();
        this._panelFocus = null;
        this.open = false;
      },
      onActivate: (item) => this._activateItem(item as HeadlessDropdownMenuItem),
      onHighlight: (item) => this._onHighlight(item as HeadlessDropdownMenuItem | null),
    });
  }

  private _destroyController() {
    this._controller?.destroy();
    this._controller = null;
    this._endOpen();
  }

  private _endOpen() {
    this._openScope?.abort();
    this._openScope = null;
  }

  // State

  /** Brings the parts and the panel in line with `open`. */
  private _sync(moveFocus = false) {
    // sync structure refs on every cycle (SSR/hydration safety)
    this._bindParts();
    const controller = this._controller;
    if (!this._open && controller?.isOpen) {
      // Comes back here through onOpenChange, with the panel closed.
      controller.close({ restoreFocus: this._holdsFocus() });
      return;
    }

    this._syncAttributes();
    if (!this._open) {
      this._edge = "first";
      this._isFocusPending = false;
    } else if (!controller) {
      this._isFocusPending ||= moveFocus;
    } else if (!controller.isOpen) {
      // The user may have moved on while the content was on its way.
      const isWaiting = this._isFocusPending && this._trigger?.contains(this._activeElement);
      this._isFocusPending = false;
      controller.open();
      this._listenWhileOpen();
      if (moveFocus || isWaiting) this._focusEdge(this._edge);
    }
    // A handler of hp-highlight may have closed the menu again.
    if (this._open === this._reportedOpen) return;
    this._reportedOpen = this._open;
    this.emit(this._open ? "open" : "close");
  }

  private _syncAttributes() {
    if (this._trigger) {
      this._trigger.setAttribute("role", "button");
      this._trigger.setAttribute("aria-haspopup", "menu");
      this._trigger.setAttribute("aria-expanded", String(this._open));
      this._syncDisabled();
    }

    const content = this._content;
    if (!content) return;
    if (!this._open) {
      // Focus that a press outside is about to take must not be in a hidden panel meanwhile.
      if (this._holdsFocus()) this._activeElement?.blur();
      // hp-toolbar makes the focused item its tab stop. The items leave the tab order before
      // the panel is marked closed: Tab must not stop on an item of a panel that fades out, and
      // the browser takes focus from an item whose tabindex is written in a closed panel.
      for (const item of this._items) {
        if (item.getAttribute("tabindex") !== "-1") item.setAttribute("tabindex", "-1");
      }
    }
    content.setAttribute("role", "menu");
    // Not a tab stop, but it keeps the keyboard working when no item has focus.
    content.setAttribute("tabindex", "-1");
    content.removeAttribute("data-hp-overlay-content");
    content.setAttribute("data-state", this._open ? "open" : "closed");
    content.setAttribute("aria-hidden", this._open ? "false" : "true");
    if (!content.id) content.id = `hp-dropdown-menu-content-${this.hpId}`;
    this._trigger?.setAttribute("aria-controls", content.id);
  }

  private _syncDisabled() {
    if (!this._trigger) return;
    // Also the trigger's own state: hp-toolbar skips items by aria-disabled.
    const disabled = this._disabled || this._trigger.hasAttribute("disabled");
    this._trigger.setAttribute("aria-disabled", String(disabled));
  }

  /** Torn down when the menu closes and also when it leaves the document while open. */
  private _listenWhileOpen() {
    this._openScope = new AbortController();
    const { signal } = this._openScope;
    // Keys with focus outside the menu. The ones it uses do not get here from inside.
    document.addEventListener("keydown", this._onGlobalKeydown, { signal });
    const options = { signal, passive: true };
    for (const parent of this._trigger ? getScrollParents(this._trigger) : []) {
      parent.addEventListener("scroll", this._onScroll, options);
    }
    window.addEventListener("resize", this._dismiss, options);
  }

  private _onGlobalKeydown = (e: KeyboardEvent) => {
    if (!this._open) return;
    if (e.key === "Escape") {
      if (e.defaultPrevented) return;
      // The nested menu closes first, as with focus inside it.
      if (this._isFocusNowhere() && this._openNestedContent) return;
      e.preventDefault();
      this.close();
      return;
    }
    // The browser takes focus from an item that is hidden, and nothing reports it.
    const edge = EDGE_OF_KEY[e.key];
    if (!edge || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
    if (!this._panelFocus || !this._isFocusNowhere() || this._openNestedContent) return;
    e.preventDefault();
    this._focusEdge(edge);
  };

  private _onScroll = () => {
    if (!this._isScrollFromFocus) this._dismiss();
  };

  private _dismiss = () => {
    // The page must not scroll back to a trigger that the user scrolled away from.
    if (this._holdsFocus()) this._trigger?.focus({ preventScroll: true });
    this.open = false;
  };

  // Trigger

  /** Whether this menu is inside another one, which would act on the same click or key. */
  private get _isNested(): boolean {
    return !!this.parentElement?.closest('[role="menu"]');
  }

  // A click on a nested menu, but not in its panel, is not a click on the item around it. Also
  // when its trigger is disabled, and then ignores the click or lets the pointer through.
  private _onClick = (e: Event) => {
    if (this._isNested && !this._content?.contains(e.target as Node)) e.stopPropagation();
  };

  private _onTriggerClick = (e: Event) => {
    if (this.disabled || (e.currentTarget as HeadlessDropdownMenuTrigger).disabled) return;
    e.stopPropagation();
    this.toggle();
  };

  private _onTriggerKeyDown = (e: KeyboardEvent) => {
    const isPress = e.key === "Enter" || e.key === " ";
    if (this.disabled || (e.currentTarget as HeadlessDropdownMenuTrigger).disabled) {
      if (isPress && this._isNested) e.stopPropagation();
      return;
    }
    if (e.key === "Tab") {
      this.open = false;
      return;
    }
    if (isPress || e.key === "ArrowDown" || e.key === "ArrowUp") {
      // Enter or Space held down acts once: the press that selected must not open the menu again.
      if (!(e.repeat && isPress)) this.openMenu(e.key === "ArrowUp" ? "last" : "first");
    } else if (e.key === "Escape" && this._open) {
      this.close();
    } else {
      return;
    }
    // The key is used up: hp-toolbar would move focus out of the menu with it, and a dialog or
    // a menu around this one would act on it too.
    e.preventDefault();
    e.stopPropagation();
  };

  // Items

  private get _items(): HeadlessDropdownMenuItem[] {
    const items = this._content?.querySelectorAll<HeadlessDropdownMenuItem>(ITEM) ?? [];
    return [...items].filter((item) => item.closest("hp-dropdown-menu") === this);
  }

  private _activateItem(item: HeadlessDropdownMenuItem) {
    const detail: DropdownMenuSelectDetail = {
      value: item.value,
      label: item.textContent?.trim() || null,
      item: item,
    };
    // Before the event: a dialog that a handler opens returns focus to where it was, and by
    // then the item is hidden.
    this._trigger?.focus({ preventScroll: true });
    this.emit("select", detail);
    this.open = false;
  }

  private _onHighlight(item: HeadlessDropdownMenuItem | null) {
    if (!item) return;
    this._edge = "first";
    this._ignoreScrollFromFocus();
    // A change of the list reports the new highlight at most once per task, which
    // is over when a timer has run: a handler that renders the list again in
    // response must not block the page.
    if (this._isMovingWithList) {
      if (this._listHighlightReported) return;
      this._listHighlightReported = true;
      setTimeout(() => {
        this._listHighlightReported = false;
      });
    }
    const detail: DropdownMenuHighlightDetail = {
      value: item.value,
      label: item.textContent?.trim() || null,
      item: item,
    };
    this.emit("highlight", detail);
  }

  /** The browser scrolls to an item that gets focus, and reports it before the next frame. */
  private _ignoreScrollFromFocus() {
    this._isScrollFromFocus = true;
    requestAnimationFrame(() => {
      this._isScrollFromFocus = false;
    });
  }

  private get _openNestedContent(): Element | null {
    return this._content?.querySelector('hp-dropdown-menu-content[data-state="open"]') ?? null;
  }

  // While a nested menu is open, the pointer crosses this one on its way to that panel. Moving
  // focus to the items below it would close the nested menu.
  private _onPointerMove = (e: Event) => {
    const nested = this._openNestedContent;
    if (nested && !nested.contains(e.target as Node)) e.stopPropagation();
  };

  // Focus

  /** Inside a shadow root, `document.activeElement` is only the host. */
  private get _activeElement(): HTMLElement | null {
    return (this.getRootNode() as Document | ShadowRoot).activeElement as HTMLElement | null;
  }

  private _isFocusNowhere(): boolean {
    return (document.activeElement ?? document.body) === document.body;
  }

  private _holdsFocus(): boolean {
    return this._content?.contains(this._activeElement ?? null) ?? false;
  }

  /** Focuses an item or, without one that can take it, the panel. */
  private _focusEdge(edge: Edge, deadline = performance.now() + FOCUS_TIMEOUT_MS) {
    const scope = this._openScope;
    this._edge = edge;
    this._controller?.open(edge);
    if (this._openScope !== scope || this._holdsFocus()) return;
    this._content?.focus({ preventScroll: true });
    if (this._holdsFocus() || performance.now() > deadline) return;
    // CSS with a transition of `visibility` keeps the panel hidden for a while.
    const before = this._activeElement;
    requestAnimationFrame(() => {
      const isCurrent = this._openScope === scope && this._activeElement === before;
      if (scope && isCurrent) this._focusEdge(this._edge, deadline);
    });
  }

  private _onFocusIn = (e: Event) => {
    const element = e.target as Element;
    this._panelFocus = this._content?.contains(element)
      ? {
          element,
          owner: element.closest("hp-dropdown-menu"),
          index: this._items.findIndex((item) => item.contains(element)),
        }
      : null;
  };

  // Items that arrive or leave while the menu is open, for example a list rendered from a
  // request. The controller finds them by itself, but focus does not follow them.
  private _onMutations(records: MutationRecord[]) {
    if (!this._controller?.isOpen) return;
    const hasItem = (node: Node) =>
      node instanceof Element && (node.matches(ITEM) || node.querySelector(ITEM) !== null);
    const focus = this._panelFocus;
    const isRemoved = records.some((record) =>
      [...record.removedNodes].some((node) => node.contains(focus?.element ?? null)),
    );
    if (focus && isRemoved && this._isFocusLost(focus)) {
      this._moveWithList(focus);
    } else if (this._activeElement === this._content) {
      // There was no item to focus when the menu opened.
      if (records.some((record) => [...record.addedNodes].some(hasItem))) this._moveWithList(null);
    } else if (focus) {
      focus.index = this._items.findIndex((item) => item.contains(focus.element));
    }
  }

  /** Removing the focused element leaves focus nowhere, and the keyboard would stop working. */
  private _isFocusLost({ owner }: PanelFocus): boolean {
    if (!this._isFocusNowhere()) return false;
    // From a frame without focus, this would take focus from the page the user is working in.
    if (window.parent !== window && !document.hasFocus()) return false;
    // A nested menu that is still there recovers its own focus.
    return owner === this || !this.contains(owner);
  }

  /**
   * When the menu was rendered again, the item with the same value takes over, the one in the
   * same place first. Otherwise focus goes where it is when the menu opens.
   */
  private _moveWithList(previous: PanelFocus | null) {
    const items = this._items;
    const { element, index = -1 } = previous ?? {};
    const candidates = [items.find((item) => item === element)];
    if (element instanceof HeadlessDropdownMenuItem) {
      const isSame = (item?: HeadlessDropdownMenuItem) => item?.value === element.value;
      candidates.push(
        [items[index]].find(isSame),
        items.find((i) => !i.disabled && isSame(i)),
      );
    }
    this._isMovingWithList = true;
    candidates.find((item) => item && !item.disabled)?.focus();
    if (!this._holdsFocus() || this._activeElement === this._content) this._focusEdge(this._edge);
    this._isMovingWithList = false;
  }

  // Public API
  openMenu(edge?: Edge) {
    if (this.disabled) return;
    if (this._controller?.isOpen) {
      if (edge) this._focusEdge(edge);
      return;
    }
    if (!this._open || edge) this._edge = edge ?? "first";
    this.open = true;
  }

  close() {
    // return focus to trigger, before `hp-close`
    this._trigger?.focus();
    this.open = false;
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
    if (this.isConnected) this._syncDisabled();
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "dropdown-menu-item");
    this.setAttribute("role", "menuitem");
    if (!this.id) this.id = `hp-dropdown-menu-item-${this.hpId}`;
    // The menu focuses it from code, so it is never a tab stop
    if (!this.hasAttribute("tabindex")) this.setAttribute("tabindex", "-1");
    this._syncDisabled();
  }

  private _syncDisabled() {
    this.setAttribute("aria-disabled", String(this._disabled));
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
