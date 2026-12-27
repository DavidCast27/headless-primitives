import { HeadlessElement, customElement } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import { collapseWhitespace, exactScore, fuzzyScore } from "./filter.js";
// Types only: a runtime import would register the parts before the root.
import type {
  HeadlessCommandGroup,
  HeadlessCommandInput,
  HeadlessCommandItem,
  HeadlessCommandList,
} from "./command-parts.js";
import type {
  CommandFilter,
  CommandFilterFunction,
  CommandHighlightDetail,
  CommandSelectDetail,
} from "./types.js";

// Unlike Lit's Boolean converter, the literal string "false" means false.
const loopConverter = { fromAttribute: (value: string | null) => value !== "false" };

/** Holds the generated `aria-label`, so that a label from the consumer can be told apart. */
const LABEL_MARKER = "data-hp-auto-label";

const HEADING_ATTRIBUTE = "data-hp-command-group-heading";
const STATUS_ATTRIBUTE = "data-hp-command-status";

// The whole shape and not just the prefix, which a consumer may use too.
const GENERATED_ID = /^hp-command-(?:item|list|heading)-hp-[\da-f-]{36}$/;

/** Sets an id based on `hpId`, also over the one that a clone copied, but not over a consumer's. */
function syncId(element: Element, name: "item" | "list" | "heading", hpId: string) {
  if (element.id && !GENERATED_ID.test(element.id)) return;
  const id = `hp-command-${name}-${hpId}`;
  if (element.id !== id) element.id = id;
}

/** Controls of the consumer that keep the focus they get when they are pressed. */
const CONTROLS =
  'input, textarea, select, button, a[href], [contenteditable]:not([contenteditable="false"])';

/** A `hidden` that removes the box. `hidden="until-found"` keeps it, for find in page to reveal. */
const HIDDEN_WITHOUT_BOX = '[hidden]:not([hidden="until-found" i])';

/** Finds a generated node in the DOM, so that a cloned palette reuses its own. */
function findGenerated(parent: HTMLElement, attribute: string): Element | undefined {
  return Array.from(parent.children).find((child) => child.hasAttribute(attribute));
}

function createGenerated(attribute: string, role: string): HTMLElement {
  const element = document.createElement("div");
  element.setAttribute(attribute, "");
  element.setAttribute("role", role);
  return element;
}

function setText(element: Element, text: string) {
  if (element.textContent !== text) element.textContent = text;
}

function toFilter(value: unknown): CommandFilter {
  if (typeof value === "function") return value as CommandFilterFunction;
  return value === "exact" || value === "none" ? value : "fuzzy";
}

function syncLabel(element: HTMLElement, label: string, isNamed: boolean) {
  const current = element.getAttribute("aria-label");
  const isOwn = current !== null && current === element.getAttribute(LABEL_MARKER);
  if (current !== null && !isOwn) {
    element.removeAttribute(LABEL_MARKER);
  } else if (!label || isNamed || element.hasAttribute("aria-labelledby")) {
    element.removeAttribute("aria-label");
    element.removeAttribute(LABEL_MARKER);
  } else {
    element.setAttribute("aria-label", label);
    element.setAttribute(LABEL_MARKER, label);
  }
}

/** What a sync left, to find out what the next one changes. */
interface SyncedState {
  active: HeadlessCommandItem | null;
  // Frameworks can reuse the active node for another item, which only changes its value.
  value: string;
  /** The visible items before the active one, which can push it out of view. */
  itemsBefore: HeadlessCommandItem[];
}

function hasSameActive(a: SyncedState, b: SyncedState): boolean {
  return a.active === b.active && a.value === b.value;
}

function hasSameItemsBefore(a: SyncedState, b: SyncedState): boolean {
  return (
    a.itemsBefore.length === b.itemsBefore.length &&
    a.itemsBefore.every((item, index) => item === b.itemsBefore[index])
  );
}

@customElement("hp-command")
export class HeadlessCommand extends HeadlessElement {
  private _filter: CommandFilter = "fuzzy";
  private _loop = true;
  private _search = "";
  private _loading = false;
  private _label = "";

  private _observer: MutationObserver | null = null;
  private _input: HTMLInputElement | null = null;
  /** `search` was assigned and the input does not have it yet. */
  private _isSearchAssigned = false;
  /** Visible, enabled items in DOM order. */
  private _enabledItems: HeadlessCommandItem[] = [];
  // An element and not its value, because values can be repeated.
  private _active: HeadlessCommandItem | null = null;
  private _synced: SyncedState = { active: null, value: "", itemsBefore: [] };
  /** A `value` that has no match yet. It waits for one until the user types or navigates. */
  private _requestedValue: string | null = null;
  /** The next sync picks the best item instead of keeping the active one. */
  private _reactivate = false;
  /** The first frame after connecting has passed. Activation before it is neither told nor shown. */
  private _settled = false;
  private _pointer: { x: number; y: number } | null = null;
  /** The active item may be out of view. It is shown when the palette gets the focus. */
  private _isScrollPending = true;

  /** Value of the active item, `""` when there is none. */
  @property({ type: String })
  get value(): string {
    return this._active?.value ?? "";
  }
  set value(value: string) {
    // Frameworks may bind numbers, `0` included.
    const text = String((value as unknown) ?? "");
    this._assign(() => {
      this._requestedValue = text || null;
    });
  }

  @property({ type: String })
  get filter(): CommandFilter {
    return this._filter;
  }
  set filter(value: CommandFilter) {
    this._assign(() => {
      const previous = this._filter;
      this._filter = toFilter(value);
      if (this._filter === previous) return;
      // Frameworks pass a new inline function on every render: that must not undo the navigation.
      if (typeof this._filter !== "function" || typeof previous !== "function") {
        this._reactivate = true;
      }
    });
  }

  @property({ converter: loopConverter })
  get loop(): boolean {
    return this._loop;
  }
  set loop(value: boolean) {
    // Frameworks may bind the string "false" as a property.
    this._loop = value !== false && (value as unknown) !== "false";
  }

  /** The current query. Set it to `""` to reset the palette. */
  @property({ attribute: false })
  get search(): string {
    return this._search;
  }
  set search(value: string) {
    // Before the item changes too, so that they do not take the text of a new input as the query.
    this._isSearchAssigned = true;
    this._assign(() => {
      this._isSearchAssigned = true;
      this._setSearch(value ?? "");
      if (this._search === "") this._reactivate = true;
    });
  }

  @property({ type: Boolean, reflect: true })
  get loading(): boolean {
    return this._loading;
  }
  set loading(value: boolean) {
    this._assign(() => {
      this._loading = Boolean(value);
    });
  }

  /** Accessible name of the input and the list when the consumer gives them none. */
  @property({ type: String })
  get label(): string {
    return this._label;
  }
  set label(value: string) {
    this._assign(() => {
      this._label = value ?? "";
    });
  }

  override connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "command");
    const options = { signal: this.signal };
    this.addEventListener("input", this._onInput, options);
    this.addEventListener("keydown", this._onKeydown, options);
    this.addEventListener("click", this._onClick, options);
    this.addEventListener("mousedown", this._onMousedown, options);
    this.addEventListener("pointermove", this._onPointermove, options);
    this.addEventListener("focusin", this._onFocusin, options);

    this._observer ??= new MutationObserver(() => this._onItemChanges());
    this._observer.observe(this, {
      childList: true,
      characterData: true,
      subtree: true,
      attributeFilter: ["value", "disabled", "label", "hidden"],
    });

    this._sync();
    requestAnimationFrame(() => {
      if (!this.isConnected) return;
      this._sync();
      this._settled = true;
      // The focus may have arrived before there was an active item to show.
      if (this._isScrollPending) this._scrollIfFocused();
    });
  }

  override disconnectedCallback() {
    super.disconnectedCallback();
    this._observer?.disconnect();
    this._settled = false;
    this._isScrollPending = true;
  }

  /** Parts of this palette, without those of a nested one or those not upgraded yet. */
  private _parts<T extends HeadlessElement>(tag: string): T[] {
    return Array.from(this.querySelectorAll<T>(tag)).filter(
      (part) => part.closest("hp-command") === this && part.hpId !== undefined,
    );
  }

  /**
   * Reads the DOM and writes the whole state. It never emits nor scrolls: its callers do. Returns
   * whether it activated the item of a requested `value`.
   */
  private _sync(): boolean {
    if (!this.isConnected) return false;
    const [inputPart] = this._parts<HeadlessCommandInput>("hp-command-input");
    const [list] = this._parts<HeadlessCommandList>("hp-command-list");
    const items = this._parts<HeadlessCommandItem>("hp-command-item");

    this._adoptInput(inputPart?.nativeInput ?? null);
    const { visibleItems, boxedItems, best } = this._applyFilter(items);
    const isFulfilled = this._chooseActive(best);
    this._syncItems(items);
    this._syncGroups(boxedItems);
    this._syncSeparators();
    this._syncMessages(visibleItems.length === 0);
    this._syncList(list);
    this._syncInput(list, visibleItems.length > 0);
    // Discards the writes above. Changes made by the consumer were read by this sync.
    this._observer?.takeRecords();
    const itemsBefore = this._active
      ? visibleItems.slice(0, visibleItems.indexOf(this._active))
      : [];
    this._synced = { active: this._active, value: this.value, itemsBefore };
    return isFulfilled;
  }

  private _adoptInput(input: HTMLInputElement | null) {
    const isNew = input !== this._input;
    this._input = input;
    if (!input || (!isNew && !this._isSearchAssigned)) return;
    // The initial text of an input is the query, unless the owner has set one.
    if (this._search === "" && !this._isSearchAssigned) this._setSearch(input.value);
    else if (input.value !== this._search) input.value = this._search;
    this._isSearchAssigned = false;
  }

  private _setSearch(value: string) {
    if (value.trim() !== this._search.trim()) this._reactivate = true;
    this._search = value;
  }

  /** The consumer hides it, or something around it in the palette, with the `hidden` attribute. */
  private _isHiddenByConsumer(part: Element, selector = "[hidden]"): boolean {
    const hidden = part.closest(selector);
    return hidden !== null && hidden !== this && this.contains(hidden);
  }

  /**
   * Hides the items that do not match. Returns the visible ones, those that keep a box (the visible
   * ones and those of `hidden="until-found"`) and the best enabled one.
   */
  private _applyFilter(items: HeadlessCommandItem[]) {
    const query = this._search.trim();
    const visibleItems: HeadlessCommandItem[] = [];
    const boxedItems: HeadlessCommandItem[] = [];
    this._enabledItems = [];
    let best: HeadlessCommandItem | null = null;
    let bestScore = -Infinity;

    for (const item of items) {
      const score = this._score(item, query);
      item.toggleAttribute("data-hidden", score === 0);
      // `data-hidden` is only for the filter, but the items of the consumer's `hidden` do not count.
      if (score === 0 || this._isHiddenByConsumer(item, HIDDEN_WITHOUT_BOX)) continue;
      boxedItems.push(item);
      if (this._isHiddenByConsumer(item)) continue;
      visibleItems.push(item);
      if (item.disabled) continue;
      this._enabledItems.push(item);
      if (score > bestScore) {
        best = item;
        bestScore = score;
      }
    }
    return { visibleItems, boxedItems, best };
  }

  /** Returns whether it chose the item of a requested `value`. */
  private _chooseActive(best: HeadlessCommandItem | null): boolean {
    const current = this._active && this._enabledItems.includes(this._active) ? this._active : null;
    const requested = this._findRequested(current);
    if (requested) this._requestedValue = null;
    this._active = requested ?? (this._reactivate ? null : current) ?? best;
    this._reactivate = false;
    return requested !== undefined;
  }

  private _score(item: HeadlessCommandItem, query: string): number {
    if (query === "" || this._filter === "none") return 1;
    const text = collapseWhitespace(item.textContent ?? "");
    if (this._filter === "fuzzy") return fuzzyScore(text, query);
    if (this._filter === "exact") return exactScore(text, query);
    return Number(this._filter(text, query, item)) || 0;
  }

  private _findRequested(current: HeadlessCommandItem | null): HeadlessCommandItem | undefined {
    if (this._requestedValue === null) return undefined;
    // With repeated values, assigning the current one back must not jump to the first.
    if (current?.value === this._requestedValue) return current;
    return this._enabledItems.find((item) => item.value === this._requestedValue);
  }

  private _syncItems(items: HeadlessCommandItem[]) {
    for (const item of items) {
      const isActive = item === this._active;
      syncId(item, "item", item.hpId);
      item.setAttribute("role", "option");
      item.setAttribute("aria-selected", String(isActive));
      item.setAttribute("data-state", isActive ? "active" : "inactive");
      if (item.disabled) item.setAttribute("aria-disabled", "true");
      else item.removeAttribute("aria-disabled");
    }
  }

  /** `data-hidden` is `display: none`: a group keeps its box while find in page can reveal an item. */
  private _syncGroups(boxedItems: HeadlessCommandItem[]) {
    for (const group of this._parts<HeadlessCommandGroup>("hp-command-group")) {
      group.setAttribute("role", "group");
      group.toggleAttribute("data-hidden", !boxedItems.some((item) => group.contains(item)));
      this._syncHeading(group);
    }
  }

  private _syncHeading(group: HeadlessCommandGroup) {
    let heading = findGenerated(group, HEADING_ATTRIBUTE);
    if (group.label) {
      heading ??= createGenerated(HEADING_ATTRIBUTE, "presentation");
      syncId(heading, "heading", group.hpId);
      setText(heading, group.label);
      if (group.firstElementChild !== heading) group.prepend(heading);
    } else {
      heading?.remove();
    }

    const labelledBy = group.getAttribute("aria-labelledby");
    if (labelledBy !== null && !GENERATED_ID.test(labelledBy)) return;
    if (heading && group.label && !group.hasAttribute("aria-label")) {
      group.setAttribute("aria-labelledby", heading.id);
    } else {
      group.removeAttribute("aria-labelledby");
    }
  }

  private _syncSeparators() {
    for (const separator of this._parts("hp-command-separator")) {
      separator.setAttribute("aria-hidden", "true");
      separator.toggleAttribute("data-hidden", this._search.trim() !== "");
    }
  }

  private _syncMessages(isEmpty: boolean) {
    const empty = this._parts("hp-command-empty");
    const loading = this._parts("hp-command-loading");
    const visible = this._loading ? loading : isEmpty ? empty : [];
    for (const message of [...empty, ...loading]) {
      message.toggleAttribute("data-hidden", !visible.includes(message));
    }

    let status = findGenerated(this, STATUS_ATTRIBUTE);
    if (!status) {
      status = createGenerated(STATUS_ATTRIBUTE, "status");
      // Never moved afterwards: a live region that is inserted again may not be announced.
      this.append(status);
    }
    const texts = visible
      .filter((message) => !this._isHiddenByConsumer(message))
      .map((message) => collapseWhitespace(message.textContent ?? ""));
    setText(status, texts.join(" "));
  }

  private _syncList(list: HeadlessCommandList | undefined) {
    if (!list) return;
    syncId(list, "list", list.hpId);
    list.setAttribute("role", "listbox");
    // Browsers put a scroll container without focusable children in the tab order.
    if (!list.hasAttribute("tabindex")) list.setAttribute("tabindex", "-1");
    if (this._loading) list.setAttribute("aria-busy", "true");
    else list.removeAttribute("aria-busy");
    syncLabel(list, this._label, false);
  }

  private _syncInput(list: HeadlessCommandList | undefined, isExpanded: boolean) {
    const input = this._input;
    if (!input) return;
    input.setAttribute("role", "combobox");
    input.setAttribute("autocomplete", "off");
    input.setAttribute("aria-autocomplete", "list");
    input.setAttribute("aria-expanded", String(isExpanded));
    if (list) input.setAttribute("aria-controls", list.id);
    else input.removeAttribute("aria-controls");
    if (this._active) input.setAttribute("aria-activedescendant", this._active.id);
    else input.removeAttribute("aria-activedescendant");
    syncLabel(input, this._label, Boolean(input.labels?.length));
  }

  /**
   * Assigns a property, which is silent. Its sync would also hide the item changes that the
   * observer has not delivered yet, so they are applied first, under the old state. They are told
   * at the end, once everything is written, unless the property moved the active item elsewhere.
   */
  private _assign(write: () => void) {
    const previous = this._synced;
    const hasItemChanges = Boolean(this._observer?.takeRecords().length);
    const isFulfilledByItems = hasItemChanges && this._sync();
    const chosen = this._synced;
    write();
    const isFulfilled = this._sync() || isFulfilledByItems;
    if (!this._settled) return;
    this._revealChanges(previous);
    const isMovedByItems = !hasSameActive(chosen, previous) && hasSameActive(chosen, this._synced);
    if (isMovedByItems && !isFulfilled) this._emitHighlight();
  }

  private _onItemChanges() {
    const previous = this._synced;
    const isFulfilled = this._sync();
    if (!this._settled) return;
    this._revealChanges(previous);
    // Fulfilling a request is still the assignment of `value`.
    if (!hasSameActive(previous, this._synced) && !isFulfilled) this._emitHighlight();
  }

  /**
   * Shows the active item when it changes, or when the items before it do, because they can push it
   * out of view. Any other change, such as more results at the end, keeps the scroll position that
   * the user may have chosen.
   */
  private _revealChanges(previous: SyncedState) {
    if (hasSameActive(previous, this._synced) && hasSameItemsBefore(previous, this._synced)) return;
    this._scrollIfFocused();
  }

  /**
   * For changes made by code. Scrolling an item into view moves the page too, so late results would
   * drag it to a palette that nobody is using.
   */
  private _scrollIfFocused() {
    const { activeElement } = this.getRootNode() as Document | ShadowRoot;
    if (this.contains(activeElement)) this._scrollToActive();
    else this._isScrollPending = true;
  }

  private _onFocusin = () => {
    // Before the first frame the items may not be ready. That frame shows the active one.
    if (this._settled && this._isScrollPending) this._scrollToActive();
  };

  private _scrollToActive() {
    this._isScrollPending = !this._settled;
    this._active?.scrollIntoView?.({ block: "nearest" });
  }

  /** Applies a change made by the user, who is told about it, unlike the owner of a property. */
  private _syncFromUser(scroll: boolean) {
    const previous = this._synced;
    this._sync();
    // Also when it stays active, because the items around it may have changed.
    if (scroll) this._scrollToActive();
    if (!hasSameActive(previous, this._synced)) this._emitHighlight();
  }

  private _activate(item: HeadlessCommandItem, scroll: boolean) {
    this._active = item;
    this._syncFromUser(scroll);
  }

  private _emitHighlight() {
    const detail: CommandHighlightDetail = { value: this.value };
    this.emit("highlight", detail);
  }

  private _select(item: HeadlessCommandItem) {
    // The active item may have been disabled or hidden after the last sync.
    if (item.disabled || this._isHiddenByConsumer(item)) return;
    const detail: CommandSelectDetail = { value: item.value };
    this.emit("select", detail);
  }

  /** The native input of this palette, when the event comes from it. */
  private _inputFrom(event: Event): HTMLInputElement | null {
    const target = event.target as Element;
    if (target.closest("hp-command") !== this) return null;
    const input = target.closest<HeadlessCommandInput>("hp-command-input")?.nativeInput;
    return input && input === target ? input : null;
  }

  /** The item of this palette, and not of a nested one, where an event happened. */
  private _itemFrom(event: Event): HeadlessCommandItem | null {
    const target = event.target as Element;
    if (target.closest("hp-command") !== this) return null;
    const item = target.closest<HeadlessCommandItem>("hp-command-item");
    return item && this.contains(item) ? item : null;
  }

  private _onInput = (event: Event) => {
    const input = this._inputFrom(event);
    if (!input) return;
    // It may have replaced the one of the last sync.
    this._input = input;
    this._requestedValue = null;
    this._setSearch(input.value);
    this._syncFromUser(true);
  };

  private _onKeydown = (event: KeyboardEvent) => {
    if (event.defaultPrevented || !this._inputFrom(event)) return;
    // Safari ends the composition before the keydown of Enter, but still reports 229.
    if (event.isComposing || event.keyCode === 229) return;
    if (event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) return;

    const last = this._enabledItems.length - 1;
    const index = this._active ? this._enabledItems.indexOf(this._active) : -1;
    let next: number;
    switch (event.key) {
      case "ArrowDown":
        next = index < last ? index + 1 : this._loop ? 0 : last;
        break;
      case "ArrowUp":
        next = index > 0 ? index - 1 : this._loop ? last : 0;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = last;
        break;
      case "Enter":
        // Also without an active item, so that a surrounding form is not submitted.
        event.preventDefault();
        if (this._active) this._select(this._active);
        return;
      default:
        return;
    }
    event.preventDefault();
    // Also when there is no item to go to.
    this._requestedValue = null;
    const item = this._enabledItems[next];
    if (item) this._activate(item, true);
  };

  private _onClick = (event: MouseEvent) => {
    const item = this._itemFrom(event);
    if (item) this._select(item);
  };

  private _onMousedown = (event: MouseEvent) => {
    // Keeps the focus in the input, also when a heading or a gap in the list is pressed.
    const target = event.target as Element;
    const list = target.closest("hp-command-list");
    if (!list || target.closest("hp-command") !== this || !this.contains(list)) return;
    const control = this._itemFrom(event) ? null : target.closest(CONTROLS);
    if (!control || !list.contains(control)) event.preventDefault();
  };

  private _onPointermove = (event: PointerEvent) => {
    const { screenX: x, screenY: y } = event;
    // Scrolling the list under a still pointer also fires this event.
    const isStill = this._pointer?.x === x && this._pointer.y === y;
    this._pointer = { x, y };
    if (isStill) return;
    const item = this._itemFrom(event);
    if (!item || !this._enabledItems.includes(item)) return;
    // Pointing at the active item chooses it too, but there is nothing to update.
    this._requestedValue = null;
    if (item !== this._active) this._activate(item, false);
  };
}
