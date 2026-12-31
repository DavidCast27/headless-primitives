import {
  HeadlessElement,
  customElement,
  getScrollParents,
  startPositionLoop,
  syncTriggerTabindex,
} from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import type { SelectChangeDetail, SelectHighlightDetail } from "./types.js";

/** The keys that move the highlight in an open list. */
const HIGHLIGHT_KEYS = ["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home", "End"];

/** The elements that a press gives focus to: the controls of the page, and what has a tabindex. */
const TAKES_FOCUS = [
  "a[href]",
  "area[href]",
  "button",
  "input",
  "select",
  "textarea",
  "summary",
  "iframe",
  "audio[controls]",
  "video[controls]",
  "[tabindex]",
  '[contenteditable]:not([contenteditable="false"])',
].join(",");

function takesFocus(element: Element): boolean {
  return element.matches(TAKES_FOCUS) && !element.matches(":disabled");
}

@customElement("hp-select")
export class HeadlessSelect extends HeadlessElement {
  private _value: string | null = null;
  private _open = false;
  private _prevOpen = false;
  private _hiddenInput: HTMLInputElement | null = null;
  private _trigger: HeadlessSelectTrigger | null = null;
  private _content: HeadlessSelectContent | null = null;
  private _valueDisplay: HeadlessSelectValue | null = null;
  private _items: HeadlessSelectItem[] = [];
  private _activeIndex: number = -1;
  private _highlighted: HeadlessSelectItem | null = null;
  private _scrollParents: EventTarget[] = [];
  /** Pending while the scroll to the highlighted item may still be reported. */
  private _highlightScrollFrame: number | null = null;
  private _openController: AbortController | null = null;
  // Never disconnected: an item removed while the select is out of the document
  // must lose its click listener too.
  private _itemObserver = new MutationObserver((records) => this._onMutations(records));
  private _boundItems = new Set<HeadlessSelectItem>();
  private _boundTrigger: HeadlessSelectTrigger | null = null;
  private _boundContent: HeadlessSelectContent | null = null;
  private _listHighlightReported = false;
  // The value of the option that the arrows, Home or End reached since the list opened:
  // the one that Tab selects. The option that is highlighted when the list opens is not a
  // choice of the user.
  private _keyChoice: string | null = null;

  private _disabled = false;
  private _name = "";
  private _placeholder = "";

  @property({ type: Boolean, reflect: true })
  get disabled(): boolean {
    return this._disabled;
  }
  set disabled(v: boolean) {
    this._disabled = Boolean(v);
    this._syncDisabled();
  }

  @property({ type: String, reflect: true, useDefault: true })
  get name(): string {
    return this._name;
  }
  set name(v: string) {
    this._name = v ?? "";
    this._syncSelection();
  }

  @property({ type: Boolean, reflect: true }) required = false;

  @property({ type: String, reflect: true, useDefault: true })
  get placeholder(): string {
    return this._placeholder;
  }
  set placeholder(v: string) {
    this._placeholder = v ?? "";
    this._syncSelection();
  }

  @property({ type: Boolean, reflect: true })
  get open(): boolean {
    return this._open;
  }
  set open(v: boolean) {
    const open = Boolean(v);
    if (open !== this._open) this._keyChoice = null;
    this._open = open;
    this._sync();
  }

  @property({ type: String, reflect: true })
  get value(): string | null {
    return this._value;
  }
  set value(v: string | null) {
    this._value = v;
    this._sync();
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "select");
    this._setupRefs();
    this._ensureHiddenInput();
    this._bind();
    this.addEventListener("mousedown", this._onMouseDown);
    this._sync();
    requestAnimationFrame(() => this._sync());
    this._itemObserver.observe(this, { childList: true, characterData: true, subtree: true });
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._removeGlobalListeners();
    if (this._highlightScrollFrame !== null) cancelAnimationFrame(this._highlightScrollFrame);
    this._highlightScrollFrame = null;
  }

  private _setupRefs() {
    this._trigger = this.querySelector("hp-select-trigger");
    this._content = this.querySelector("hp-select-content");
    this._valueDisplay = this.querySelector("hp-select-value");
    // Without the ones of a nested hp-select, which has its own value and its own highlight.
    const items = this.querySelectorAll<HeadlessSelectItem>("hp-select-item");
    this._items = Array.from(items).filter((item) => item.closest("hp-select") === this);
  }

  private _ensureHiddenInput() {
    if (!this._hiddenInput) {
      this._hiddenInput = document.createElement("input");
      this._hiddenInput.type = "hidden";
      this._hiddenInput.setAttribute("data-hp-select-hidden-input", "");
      this.appendChild(this._hiddenInput);
    }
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
      this._boundContent?.removeEventListener("keydown", this._onListboxKeyDown);
      this._content?.addEventListener("keydown", this._onListboxKeyDown);
      this._boundContent = this._content;
    }
  }

  // Called by the trigger and the content when they connect. When the definitions
  // are loaded before the markup, the root connects before its children exist.
  private _syncParts() {
    const trigger = this.querySelector("hp-select-trigger");
    const content = this.querySelector("hp-select-content");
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

  // One click listener on each item of this select, none on the items that left it.
  private _bindItems() {
    const own = new Set(this._items);
    for (const item of own) item.addEventListener("click", this._onItemClick);
    const left = [...this._boundItems].filter((item) => !own.has(item));
    this._boundItems = own;
    if (left.length === 0) return;
    // In a later task. When a click listener of the page removes the item, this
    // runs before the click reaches the listener of the select, which must still run.
    setTimeout(() => {
      for (const item of left) {
        if (!this._boundItems.has(item)) item.removeEventListener("click", this._onItemClick);
      }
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
    if (this.disabled || (e.currentTarget as HeadlessSelectTrigger).disabled) return;
    e.stopPropagation();
    this.toggle();
  };

  private _onTriggerKeyDown = (e: KeyboardEvent) => {
    if (this.disabled || (e.currentTarget as HeadlessSelectTrigger).disabled) {
      // A select that is disabled while its list is open takes no other key, but the list
      // must not stay open behind the focus that leaves.
      if (this.open && e.key === "Tab") this._leaveWithTab(e);
      return;
    }
    // Enter or Space held down acts once: the press that opened the list must not
    // select as well, and the press that selected must not open the list again.
    if (e.repeat && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      return;
    }
    // Opening leaves focus here, with aria-activedescendant on the highlighted
    // option: while the list is open, its keys are pressed on the trigger.
    if (this.open) {
      this._onListboxKeyDown(e);
      return;
    }
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      this.openSelect();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      this.openSelect("first");
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      this.openSelect("last");
    }
  };

  private _onListboxKeyDown = (e: KeyboardEvent) => {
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
          this._selectItem(activeItem);
        }
        break;
      case "Escape":
        e.preventDefault();
        this.close();
        break;
      case "Tab":
        this._leaveWithTab(e, activeItem);
        break;
    }
    if (HIGHLIGHT_KEYS.includes(e.key)) {
      this._keyChoice = this._items[this._activeIndex]?.value ?? null;
    }
  };

  // Tab and Shift+Tab close the list. Focus is on the trigger then and the event stays
  // untouched: the browser moves on from the trigger, to the control after or before the
  // select. The highlighted option is selected, as with Enter, only when the keys took the
  // highlight there. Where the list put it, on opening or when its options change, is not a
  // choice of the user, and Tab must not write it as the value.
  private _leaveWithTab(e: KeyboardEvent, highlighted?: HeadlessSelectItem) {
    // Ctrl+Tab and Meta+Tab are shortcuts of the browser or the system: focus stays here.
    // Alt+Tab is not one of them, on macOS it moves focus as Tab does.
    if (e.ctrlKey || e.metaKey) return;
    const chosen = highlighted && !highlighted.disabled && highlighted.value === this._keyChoice;
    if (chosen) {
      this._selectItem(highlighted);
    } else {
      this.close();
    }
  }

  // While the list is open, focus stays on the trigger, which names the highlighted option
  // with aria-activedescendant. A press would move it to the option, or to the page when
  // what is pressed takes no focus, and Tab would go on from there with the list open. So
  // the press is cancelled; the click still follows. The trigger and the controls of the
  // page inside the select take focus as usual.
  // Cancelling is the only way to keep focus in place, and it has a cost: the press starts
  // no selection of the text of the list, and no drag. A drag matters more than the focus,
  // so the press on a draggable element of the select, or in one, is left alone.
  private _onMouseDown = (e: MouseEvent) => {
    if (!this._open) return;
    for (const node of e.composedPath()) {
      if (!(node instanceof Element)) continue;
      if (node.matches('[draggable="true"]')) return;
      if (node === this) break;
      const isOwnOption = node.localName === "hp-select-item" && node.closest("hp-select") === this;
      if (!isOwnOption && takesFocus(node)) return;
    }
    e.preventDefault();
  };

  private _onItemClick = (e: Event) => {
    const item = e.currentTarget as HeadlessSelectItem;
    // A click inside a nested hp-select belongs to that select. The path is used
    // because a listener that ran before this one may have detached the target.
    const root = e
      .composedPath()
      .find((node) => node instanceof Element && node.localName === "hp-select");
    if (root !== this || item.disabled) return;
    this._selectItem(item);
  };

  private _onMutations(records: MutationRecord[]) {
    const hasItem = (node: Node) =>
      node instanceof Element &&
      (node.matches("hp-select-item") || node.querySelector("hp-select-item") !== null);
    const changed = records.some(
      (record) =>
        Array.from(record.addedNodes).some(hasItem) ||
        Array.from(record.removedNodes).some(hasItem),
    );
    if (changed) {
      this._syncItems();
      return;
    }
    // The text of the selected item changed, or its children: hp-select-value shows
    // it. A hp-select nested in that item has its own items and its own
    // hp-select-value: what changes there is not a change of this label, and only the
    // label is written, so that the nested items keep their state. What the select
    // writes in hp-select-value must not bring it back here either.
    const own = (node: Node) =>
      (node instanceof Element ? node : node.parentElement)?.closest("hp-select") === this;
    const selected = this._currentItem();
    const display = this._valueDisplay;
    if (!selected || !display || !own(selected) || !own(display)) return;
    const inLabel = (node: Node) => own(node) && selected.contains(node) && !display.contains(node);
    if (records.some((record) => inLabel(record.target))) {
      display.textContent = this._currentLabel() ?? this.placeholder ?? "";
    }
  }

  // The observer reports after the current task. select() and the keyboard may run
  // before that, right after a render, and ask for the pending changes here.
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
      item.setAttribute("role", "option");
      item.setAttribute("aria-disabled", String(item.disabled));
    }
    this._syncSelection();

    // The highlight stays on its item, whatever its new position.
    this._activeIndex = previous ? this._items.indexOf(previous) : -1;
    if (previous && this._activeIndex === -1) {
      this._trigger?.removeAttribute("aria-activedescendant");
      this._markHighlighted(null);
    }
    if (!this._open) return;
    if (this._activeIndex !== -1) return;

    // The highlighted item left, or there was none. When the list was rendered
    // again, the item with the same value takes over, the one in the same place
    // first. Otherwise the highlight goes where it is when the list opens.
    const same = (item?: HeadlessSelectItem) =>
      !!previous && !!item && !item.disabled && item.value === previous.value;
    const sameIndex = same(this._items[previousIndex])
      ? previousIndex
      : this._items.findIndex(same);
    if (sameIndex >= 0) {
      this._setActiveIndex(sameIndex, true);
      return;
    }
    const selected = this._currentItem();
    const startIndex = selected
      ? this._items.indexOf(selected)
      : this._items.findIndex((i) => !i.disabled);
    if (startIndex >= 0) this._setActiveIndex(startIndex, true);
  }

  private _selectItem(item: HeadlessSelectItem) {
    const newValue = item.value;
    if (newValue === this._value) {
      this.close();
      return;
    }
    this._value = newValue;
    this._syncSelection();
    // With the item: a click listener of the page may have removed it by now.
    this._emitChange(item);
    this.close();
  }

  private _emitChange(item = this._currentItem()) {
    const detail: SelectChangeDetail = {
      value: this._value,
      label: item ? item.textContent?.trim() || null : null,
      item,
    };
    this.emit("change", detail);
  }

  // The scroll may reach the page or a container of the trigger, and for the next two frames
  // a scroll there does not close the list. The browser reports this one in the next frame,
  // or in the one after it: when the highlight changes between the scroll events and the
  // callbacks of a frame, as in a listener of `transitionend`, or when the page scrolls back
  // because the list got shorter. It is instant so that it does not last longer than that,
  // also where the page sets `scroll-behavior: smooth`.
  private _scrollToHighlighted(item: HeadlessSelectItem) {
    if (this._highlightScrollFrame !== null) cancelAnimationFrame(this._highlightScrollFrame);
    this._highlightScrollFrame = requestAnimationFrame(() => {
      this._highlightScrollFrame = requestAnimationFrame(() => {
        this._highlightScrollFrame = null;
      });
    });
    item.scrollIntoView({ block: "nearest", behavior: "instant" });
  }

  private _emitHighlight() {
    const active = this._items[this._activeIndex] || null;
    const detail: SelectHighlightDetail = {
      value: active ? active.value : null,
      label: active ? active.textContent?.trim() || null : null,
      item: active,
    };
    this.emit("highlight", detail);
  }

  private _currentItem(): HeadlessSelectItem | null {
    return this._items.find((i) => i.value === this._value) || null;
  }

  private _currentLabel(): string | null {
    const item = this._currentItem();
    return item ? item.textContent?.trim() || null : null;
  }

  private _moveActive(delta: number) {
    const enabled = this._items.filter((i) => !i.disabled);
    if (enabled.length === 0) return;
    const current = this._items[this._activeIndex];
    let idx = enabled.indexOf(current as HeadlessSelectItem);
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

  // data-highlighted is on the item that aria-activedescendant names while the list
  // is open, and on no item while it is closed. Focus is not on the item, so this is
  // what the page styles.
  private _markHighlighted(item: HeadlessSelectItem | null) {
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
      if (!active.id) active.id = `hp-select-item-${active.hpId}`;
      this._trigger.setAttribute("aria-activedescendant", active.id);
      this._markHighlighted(this._open ? active : null);
      this._scrollToHighlighted(active);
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

    // form integration
    if (this._hiddenInput) {
      this._hiddenInput.name = this.name || "";
      this._hiddenInput.value = this._value ?? "";
    }

    // trigger ARIA/state
    if (this._trigger) {
      this._trigger.setAttribute("role", "combobox");
      this._trigger.setAttribute("aria-expanded", String(this._open));
      this._syncDisabled();
    }

    // On close, the items leave the tab order before the panel is marked closed. Tab from
    // the trigger must not stop on an item of a panel that fades out, and the browser takes
    // focus from an item whose tabindex is written in a closed panel.
    if (!this._open && this._prevOpen) {
      for (const item of this._items) item.setAttribute("tabindex", "-1");
    }

    // content ARIA/state
    if (this._content) {
      this._content.setAttribute("role", "listbox");
      this._content.removeAttribute("data-hp-overlay-content");
      this._content.setAttribute("data-state", this._open ? "open" : "closed");
      this._content.setAttribute("aria-hidden", this._open ? "false" : "true");
      if (!this._content.id) this._content.id = `hp-select-content-${this.hpId}`;
      if (this._trigger) {
        this._trigger.setAttribute("aria-controls", this._content.id);
      }
    }

    // items ARIA
    for (const item of this._items) {
      item.setAttribute("role", "option");
      item.setAttribute("aria-selected", String(item.value === this._value));
      item.setAttribute("aria-disabled", String(item.disabled));
    }
    if (!this._open) this._markHighlighted(null);

    // value display text
    if (this._valueDisplay) {
      const label = this._currentLabel();
      const placeholder = this.placeholder || "";
      this._valueDisplay.textContent = label ?? placeholder;
    }

    // highlight and page listeners when open
    if (this._open) {
      const selected = this._currentItem();
      const startIndex = selected
        ? this._items.indexOf(selected)
        : this._items.findIndex((i) => !i.disabled);
      // Before the highlight, which scrolls to where its item is.
      this._computePosition();
      if (startIndex >= 0) this._setActiveIndex(startIndex);

      this._openController?.abort();
      this._openController = new AbortController();
      const sig = this._openController.signal;

      startPositionLoop(() => this._computePosition(), sig);

      document.addEventListener("click", this._onClickOutside, { signal: sig });
      document.addEventListener("keydown", this._onGlobalKeydown, { signal: sig });

      if (this._trigger) {
        this._scrollParents = getScrollParents(this._trigger);
        for (const parent of this._scrollParents) {
          parent.addEventListener("scroll", this._onScroll, {
            signal: sig,
            passive: true,
          } as AddEventListenerOptions);
        }
      }
      window.addEventListener("resize", this._dismiss, {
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
    if (e.composedPath().includes(this)) return;
    // Not close(): the press has already moved focus to what the user wants to use.
    this.open = false;
    // Focus that is still in the list would be lost with it.
    const { activeElement } = this.getRootNode() as Document | ShadowRoot;
    if (this._content.contains(activeElement)) this._trigger.focus({ preventScroll: true });
  };

  private _onGlobalKeydown = (e: KeyboardEvent) => {
    if (e.key === "Escape" && this._open) {
      e.preventDefault();
      this.close();
    }
  };

  private _onScroll = () => {
    if (this._highlightScrollFrame === null) this._dismiss();
  };

  private _dismiss = () => {
    if (this._open) this.close();
  };

  // Public API
  openSelect(edge?: "first" | "last") {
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

  select(value: string) {
    this._flushItemChanges();
    const item = this._items.find((i) => i.value === value);
    if (item && !item.disabled) this._selectItem(item);
  }

  clear() {
    this.value = null;
    this._syncSelection();
    this._emitChange();
  }

  private _syncSelection() {
    for (const item of this._items) {
      item.setAttribute("aria-selected", String(item.value === this._value));
    }
    if (this._hiddenInput) {
      this._hiddenInput.name = this._name || "";
      this._hiddenInput.value = this._value ?? "";
    }
    if (this._valueDisplay) {
      const label = this._currentLabel();
      this._valueDisplay.textContent = label ?? this.placeholder ?? "";
    }
  }
}

@customElement("hp-select-trigger")
export class HeadlessSelectTrigger extends HeadlessElement {
  // The root it reported to. A trigger or a content that leaves it is released there.
  private _root: HeadlessSelect | null = null;

  @property({ type: Boolean, reflect: true }) disabled = false;

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "select-trigger");
    if (!this.hasAttribute("tabindex") && !this.disabled) {
      this.setAttribute("tabindex", "0");
    }
    // With `disabled` set before `tabindex`, the attribute callback ran too early
    if (this.disabled) syncTriggerTabindex(this, true);
    const root = this.closest<HeadlessSelect>("hp-select");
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
    this.closest<HeadlessSelect>("hp-select")?.["_syncDisabled"]?.();
  }
}

@customElement("hp-select-value")
export class HeadlessSelectValue extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "select-value");
  }
}

@customElement("hp-select-content")
export class HeadlessSelectContent extends HeadlessElement {
  // The root it reported to. A trigger or a content that leaves it is released there.
  private _root: HeadlessSelect | null = null;

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "select-content");
    if (!this.id) this.id = `hp-select-content-${this.hpId}`;
    // absolute positioned floating content via base.css
    const root = this.closest<HeadlessSelect>("hp-select");
    if (root !== this._root) this._root?.["_syncParts"]?.();
    this._root = root;
    root?.["_syncParts"]?.();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._root?.["_syncParts"]?.();
  }
}

@customElement("hp-select-item")
export class HeadlessSelectItem extends HeadlessElement {
  private _value = "";
  private _disabled = false;

  @property({ type: String, reflect: true, useDefault: true })
  get value(): string {
    return this._value;
  }
  set value(v: string) {
    this._value = v ?? "";
    if (this.hasUpdated) this.closest<HeadlessSelect>("hp-select")?.["_syncSelection"]?.();
  }

  @property({ type: Boolean, reflect: true })
  get disabled(): boolean {
    return this._disabled;
  }
  set disabled(v: boolean) {
    this._disabled = Boolean(v);
    // hp-select writes the attribute first; keep it current from then on.
    if (this.hasAttribute("aria-disabled")) {
      this.setAttribute("aria-disabled", String(this._disabled));
    }
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "select-item");
    if (!this.id) this.id = `hp-select-item-${this.hpId}`;
    // Focusable from code, never a tab stop: focus stays on the trigger while the list is open
    if (!this.hasAttribute("tabindex")) this.setAttribute("tabindex", "-1");
  }
}
