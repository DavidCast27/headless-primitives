import {
  FormAssociatedElement,
  HeadlessElement,
  Layer,
  customElement,
  positionOverlay,
  startPositionLoop,
  syncTriggerTabindex,
} from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import type { SelectChangeDetail, SelectHighlightDetail } from "./types.js";

/** Distance in px between the trigger and the list. */
const GAP = 6;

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

const CUTS = /auto|scroll|hidden|clip|overlay/;

/** The properties that can make an element hold the `position: fixed` ones in it, when unset. */
const UNSET = {
  transform: "none",
  translate: "none",
  scale: "none",
  rotate: "none",
  perspective: "none",
  filter: "none",
  backdropFilter: "none",
  contain: "none",
  contentVisibility: "visible",
  containerType: "normal",
  willChange: "auto",
} as const;

/** Some values of them do not. Then a container counts that does not cut the list. */
function holdsFixed(style: CSSStyleDeclaration): boolean {
  return Object.entries(UNSET).some(([name, unset]) => {
    const value = style[name as keyof typeof UNSET];
    return !!value && value !== unset;
  });
}

const CONTROLS = "a[href], button, input, select, textarea, label";

/** Whether `event` is on a control inside `item`, also in a shadow root. */
function isOnControl(event: Event, item: Element): boolean {
  const path = event.composedPath();
  return path
    .slice(0, path.indexOf(item))
    .some((node) => node instanceof Element && node.matches(CONTROLS));
}

@customElement("hp-select")
export class HeadlessSelect extends FormAssociatedElement {
  private _value: string | null = null;
  /** The value when it first connects. `undefined` until then. */
  private _defaultValue: string | null | undefined;
  private _open = false;
  private _prevOpen = false;
  private _trigger: HeadlessSelectTrigger | null = null;
  private _content: HeadlessSelectContent | null = null;
  private _valueDisplay: HeadlessSelectValue | null = null;
  private _items: HeadlessSelectItem[] = [];
  private _activeIndex: number = -1;
  private _highlighted: HeadlessSelectItem | null = null;
  /**
   * The containers that the list starts level with, because it is too wide for them. Its items are
   * inside its border, and a scroll to one would move the container by that much with each key.
   */
  private _boxesInPlace: Element[] = [];
  /** Stops the position loop. */
  private _positioning: AbortController | null = null;
  private _layer: Layer = new Layer({
    root: this,
    // Open before its content arrives, it still closes with an Escape or a scroll.
    content: () => this._content ?? this,
    trigger: () => this._trigger,
    // Also what the page puts beside the trigger and the list, as a button that clears the value.
    isInside: (path) => path.includes(this),
    onClose: (reason) => {
      // A listener of hp-change can move the focus. hp-close comes after every one of them.
      if (reason !== "focus-out" || !this._isSelecting) this.open = false;
    },
  });
  // Never disconnected: an item removed while the select is out of the document
  // must lose its click listener too.
  private _itemObserver = new MutationObserver((records) => this._onMutations(records));
  private _boundItems = new Set<HeadlessSelectItem>();
  private _boundTrigger: HeadlessSelectTrigger | null = null;
  private _boundContent: HeadlessSelectContent | null = null;
  private _listHighlightReported = false;
  private _isSelecting = false;
  // The value of the option that the arrows, Home or End reached since the list opened:
  // the one that Tab selects. The option that is highlighted when the list opens is not a
  // choice of the user.
  private _keyChoice: string | null = null;

  private _wasDisabled = false;
  private _required = false;
  private _placeholder = "";

  /** Only for assistive technologies: the form is sent without a value too. */
  @property({ type: Boolean, reflect: true })
  get required(): boolean {
    return this._required;
  }
  set required(v: boolean) {
    this._required = Boolean(v);
    if (this._required) this._trigger?.setAttribute("aria-required", "true");
    else this._trigger?.removeAttribute("aria-required");
  }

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
    if (v) this._show();
    else this._hide();
  }

  @property({ type: String, reflect: true })
  get value(): string | null {
    return this._value;
  }
  set value(v: string | null) {
    // React clears a property with null or undefined.
    this._value = v ?? null;
    this._sync();
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "select");
    // The attribute follows the value, so it does not keep the default.
    if (this._defaultValue === undefined) this._defaultValue = this._value;
    this._setupRefs();
    this._bind();
    this.addEventListener("mousedown", this._onMouseDown);
    this.addEventListener("click", this._onClick);
    // Moved, or removed and added again, while open: it stays open.
    this._layer.reconnect();
    this._sync();
    requestAnimationFrame(() => this._sync());
    this._itemObserver.observe(this, { childList: true, characterData: true, subtree: true });
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._layer.disconnect();
    this._positioning?.abort();
  }

  override formDisabledCallback() {
    this._syncDisabled();
  }

  // As with a native select, neither of these reports a change.
  formResetCallback() {
    this.value = this._defaultValue ?? null;
  }

  formStateRestoreCallback(state: string, mode?: "restore" | "autocomplete") {
    this.value = mode === "autocomplete" ? state : JSON.parse(state);
  }

  private _setupRefs() {
    this._trigger = this.querySelector("hp-select-trigger");
    this._content = this.querySelector("hp-select-content");
    this._valueDisplay = this.querySelector("hp-select-value");
    // Without the ones of a nested hp-select, which has its own value and its own highlight.
    const items = this.querySelectorAll<HeadlessSelectItem>("hp-select-item");
    this._items = Array.from(items).filter((item) => item.closest("hp-select") === this);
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
    const trigger = this._trigger;
    const content = this._content;
    if (!trigger || !content) return;
    const field = this.getBoundingClientRect();
    const rect = trigger.getBoundingClientRect();
    const margin = getComputedStyle(content);
    const scale = this.offsetWidth ? field.width / this.offsetWidth : 1;
    const width = content.offsetWidth * scale;
    const height = content.offsetHeight * scale;
    const windowWidth = document.documentElement.clientWidth;

    // `positionOverlay` cancels the margins that the page gives the list: they are added here.
    const start = rect.left + (parseFloat(margin.marginLeft) || 0);
    const below = rect.bottom + GAP + (parseFloat(margin.marginTop) || 0);
    const above = rect.top - GAP - (parseFloat(margin.marginBottom) || 0);

    // Its gap is also the distance to the sides of the window, where a list as wide as its field
    // needs none. The list may leave the window as far as its field does, and no further. Moved
    // more than that, it would have more room in `hp-select` and its text would make it wider in
    // each frame.
    let gap = Math.min(0, field.left, windowWidth - field.right);
    const fitsBelow = window.innerHeight - below >= height;
    const fitsBeside = windowWidth - gap - start >= width;
    const clip = fitsBelow && fitsBeside ? { top: 0, left: 0, boxes: [] } : this._clip(content);
    // No scroll gets to what a container cuts at its start. The list does not move past it: it goes
    // on out of the window on the other side, as its text does.
    const limit = Math.min(start, clip.left);
    if (windowWidth - gap - width < limit) gap = limit;
    this._boxesInPlace = gap === limit && limit < start ? clip.boxes : [];
    // Above, a list that would be cut gets no room, and stays below.
    const top = !fitsBelow && above - height < clip.top ? gap : above + gap;
    const around = { left: start, right: rect.right, top, bottom: below - gap } as DOMRect;
    positionOverlay({
      anchor: {
        getClientRects: () => trigger.getClientRects(),
        getBoundingClientRect: () => around,
      },
      content,
      align: "start",
      gap,
    });
  }

  /** Places the list as if it had never moved: how far it is changes the room that its text has. */
  private _resetPosition() {
    if (this._content) this._content.style.left = "0px";
    this._computePosition();
  }

  /** The containers that cut the list, and where they start. */
  private _clip(content: HTMLElement) {
    const clip = { top: 0, left: 0, boxes: [] as Element[] };
    let { position } = getComputedStyle(content);
    let node: Node | null = content;
    while ((node = (node as Element).assignedSlot ?? node.parentNode)) {
      if (node instanceof ShadowRoot) node = node.host;
      if (!(node instanceof Element) || node === document.body) break;
      const style = getComputedStyle(node);
      // What is out of the flow is not cut by what is between it and the element that holds it.
      const isHeld =
        position === "fixed" || (position === "absolute" && style.position === "static")
          ? holdsFixed(style)
          : true;
      if (!isHeld) continue;
      position = style.position;
      const rect = node.getBoundingClientRect();
      if (CUTS.test(style.overflowY)) clip.top = Math.max(clip.top, rect.top + node.clientTop);
      if (!CUTS.test(style.overflowX)) continue;
      clip.left = Math.max(clip.left, rect.left + node.clientLeft);
      clip.boxes.push(node);
    }
    return clip;
  }

  /** Whether the user can not use it: the select or its trigger is disabled. */
  private _isBlocked(): boolean {
    // The property of the trigger is ahead of its attribute, which Lit reflects later.
    return this.isDisabled || !!this._trigger?.disabled;
  }

  /** Whether `e` comes from this select and not from one nested in it. */
  private _isOwn(e: Event): boolean {
    // The path, because a listener that ran before this one may have detached the target.
    const root = e
      .composedPath()
      .find((node) => node instanceof Element && node.localName === "hp-select");
    return root === this;
  }

  // The browser and hp-label send the click on a label to the select itself. As in a native
  // select, it takes the focus and does not open.
  private _onClick = (e: Event) => {
    if (e.target === this && !this._isBlocked() && !this._isFocusIn(this)) this._trigger?.focus();
  };

  private _onTriggerClick = (e: Event) => {
    if (this._isBlocked()) return;
    e.stopPropagation();
    this.toggle();
  };

  private _onTriggerKeyDown = (e: KeyboardEvent) => {
    if (this._isBlocked()) {
      this._onListboxKeyDown(e);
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
    if (!this.open || !this._isOwn(e)) return;
    if (this._isBlocked()) {
      // Code can open the list of a disabled select. It takes no other key, but the list must
      // not stay open behind the focus that leaves.
      if (e.key === "Tab") this._leaveWithTab(e);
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
          this._selectItem(activeItem);
        }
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
    if (e.defaultPrevented || e.ctrlKey || e.metaKey) return;
    const chosen = highlighted && !highlighted.disabled && highlighted.value === this._keyChoice;
    if (chosen) {
      this._selectItem(highlighted);
    } else {
      this.close();
    }
    // A listener of hp-change or hp-close can move the focus to another control. The browser
    // would go on from there, to the one after it, and so would the focus trap of a modal, which
    // hears the key on the document and does not look at whether it is cancelled.
    const isElsewhere = !this._isFocusIn(this._trigger) && !this._isFocusIn(this._content);
    if (isElsewhere && document.activeElement !== document.body) {
      e.preventDefault();
      e.stopPropagation();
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
    if (!this._isOwn(e) || item.disabled || this._isBlocked()) return;
    // A label around the select would click a button in the trigger, and that opens the list
    // again. The browser does not do it for a click on a control, which needs its click.
    if (this.closest("label") && !isOnControl(e, item)) e.preventDefault();
    this._selectItem(item);
  };

  private _onMutations(records: MutationRecord[]) {
    if (this._open) this._resetPosition();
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
    // Before hp-change, so that a listener can move it to another field.
    if (this._open) this._focusTrigger();
    this._isSelecting = true;
    // With the item: a click listener of the page may have removed it by now.
    this._emitChange(item);
    this._isSelecting = false;
    this.open = false;
  }

  private _emitChange(item = this._currentItem()) {
    const detail: SelectChangeDetail = {
      value: this._value,
      label: item ? item.textContent?.trim() || null : null,
      item,
    };
    this.emit("change", detail);
  }

  // The scroll may reach the page or a container of the trigger, and it must not close the list.
  // It is instant so that it is over when `Layer` hears the scroll of the user again, also where
  // the page sets `scroll-behavior: smooth`.
  private _scrollToHighlighted(item: HeadlessSelectItem) {
    this._layer.ignoreScroll(() => {
      const boxes = this._boxesInPlace.map((box) => [box, box.scrollLeft] as const);
      item.scrollIntoView({ block: "nearest", behavior: "instant" });
      for (const [box, left] of boxes) box.scrollTo({ left, behavior: "instant" });
    });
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

  // While the list is open, aria-activedescendant names the item and data-highlighted is on it.
  // While it is closed, neither is there: the item is not rendered. Focus is not on the item, so
  // data-highlighted is what the page styles.
  private _markHighlighted(item: HeadlessSelectItem | null) {
    if (item !== this._highlighted) this._highlighted?.removeAttribute("data-highlighted");
    if (item) {
      if (!item.id) item.id = `hp-select-item-${item.hpId}`;
      item.setAttribute("data-highlighted", "");
      this._trigger?.setAttribute("aria-activedescendant", item.id);
    } else {
      this._trigger?.removeAttribute("aria-activedescendant");
    }
    this._highlighted = item;
  }

  private _setActiveIndex(index: number, fromList = false) {
    if (!this._open || !this._trigger || !this._content) return;
    if (index < 0 || index >= this._items.length) return;
    this._activeIndex = index;
    const active = this._items[index];
    if (active) {
      this._markHighlighted(active);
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
    const isDisabled = this.isDisabled;
    const isNew = isDisabled && !this._wasDisabled;
    this._wasDisabled = isDisabled;
    this._syncFormValue();
    // `Layer` does it for the `disabled` of the select, and does not know of the fieldset.
    if (isNew && !this.disabled) this.open = false;
    if (!this._trigger) return;
    // Also the trigger's own state: hp-toolbar skips items by aria-disabled.
    const disabled = isDisabled || this._trigger.hasAttribute("disabled");
    this._trigger.setAttribute("aria-disabled", String(disabled));
    this._trigger["_syncTabStop"]?.();
  }

  private _syncFormValue() {
    // An empty value is the one of an option, such as "None", or what the page writes to clear it.
    const isEmpty = this._value === "" && !this._currentItem();
    const entry = this.isDisabled || isEmpty ? null : this._value;
    // As JSON: a browser does not give a null back, and the value of the markup would return.
    this.setFormValue(entry, JSON.stringify(this._value));
  }

  private _sync() {
    // sync structure refs on every cycle (SSR/hydration safety)
    this._setupRefs();
    this._bindParts();

    // trigger ARIA/state
    if (this._trigger) {
      this._trigger.setAttribute("role", "combobox");
      this._trigger.setAttribute("aria-expanded", String(this._open));
      // Not removed here: the page may have written its own.
      if (this._required) this._trigger.setAttribute("aria-required", "true");
    }
    this._syncDisabled();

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

    // highlight and position when open
    if (this._open) {
      const selected = this._currentItem();
      const startIndex = selected
        ? this._items.indexOf(selected)
        : this._items.findIndex((i) => !i.disabled);
      // Before the highlight, which scrolls to where its item is.
      this._resetPosition();
      if (startIndex >= 0) this._setActiveIndex(startIndex);
      // A listener of hp-highlight can close it.
      if (!this._open) return;

      this._positioning?.abort();
      if (this.isConnected) {
        this._positioning = new AbortController();
        startPositionLoop(() => this._computePosition(), this._positioning.signal);
      }
    } else {
      this._positioning?.abort();
      this._content?.removeAttribute("data-side");
      this._content?.removeAttribute("data-align");
    }

    if (this._open === this._prevOpen) return;
    // Before the event: a listener can open or close it again.
    this._prevOpen = this._open;
    this.emit(this._open ? "open" : "close");
  }

  private _show() {
    // Also when it is open: then the press in progress does not close it.
    this._layer.open();
    if (!this._open) this._keyChoice = null;
    this._open = true;
    this._sync();
  }

  private _hide() {
    // Closes the layers inside and gives the focus back, so it goes before the state changes.
    // A listener of the page that runs then can close the select, and open it again.
    this._layer.close();
    if (!this._open || this._layer.isOpen) return;
    this._open = false;
    this._sync();
  }

  private _isFocusIn(part: HTMLElement | null): boolean {
    const { activeElement } = this.getRootNode() as Document | ShadowRoot;
    // The selector also finds a control that a slot shows in it.
    return !!part && (part.contains(activeElement) || part.matches(":focus-within"));
  }

  /** From wherever the focus is, and not only from the list as the other ways to close. */
  private _focusTrigger() {
    if (!this._isFocusIn(this._trigger)) this._trigger?.focus({ preventScroll: true });
  }

  // Public API
  openSelect(edge?: "first" | "last") {
    if (this.isDisabled) return;
    this.open = true;
    if (edge) this._moveToEdge(edge);
  }

  close() {
    if (!this._open) return;
    this._focusTrigger();
    this.open = false;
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
    this._syncFormValue();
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

  private _disabled = false;
  private _isOutOfTabOrder = false;

  @property({ type: Boolean, reflect: true })
  get disabled(): boolean {
    return this._disabled;
  }
  set disabled(v: boolean) {
    const isNew = Boolean(v) && !this._disabled;
    this._disabled = Boolean(v);
    // `Layer` does the same for the root. Not when it connects disabled in an open select.
    const root = this.closest<HeadlessSelect>("hp-select");
    if (isNew && root && root === this._root) root.open = false;
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "select-trigger");
    this._syncTabStop();
    if (!this._isOutOfTabOrder) {
      if (!this.hasAttribute("tabindex")) this.setAttribute("tabindex", "0");
    } else if (this.hasAttribute("tabindex")) {
      // With `disabled` set before `tabindex`, the attribute callback ran too early
      syncTriggerTabindex(this, true);
    }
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
    this._syncTabStop();
    this.closest<HeadlessSelect>("hp-select")?.["_syncDisabled"]?.();
  }

  private _syncTabStop() {
    const root = this.closest<HeadlessSelect>("hp-select");
    const isOut = this.hasAttribute("disabled") || !!root?.["isDisabled"];
    // Only on a change: while it is enabled, the tabindex belongs to the author or a container.
    if (isOut === this._isOutOfTabOrder) return;
    this._isOutOfTabOrder = isOut;
    syncTriggerTabindex(this, isOut);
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
