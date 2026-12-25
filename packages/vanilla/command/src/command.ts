import { HeadlessElement, customElement } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import { collapseWhitespace, exactScore, fuzzyScore } from "./filter.js";
// Types only: a runtime import would register the parts before the root.
import type {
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

@customElement("hp-command")
export class HeadlessCommand extends HeadlessElement {
  private _filter: CommandFilter = "fuzzy";
  private _loop = true;
  private _search = "";
  private _loading = false;
  private _label = "";

  private _input: HTMLInputElement | null = null;
  /** Visible, enabled items in DOM order. */
  private _enabledItems: HeadlessCommandItem[] = [];
  // An element and not its value, because values can be repeated.
  private _active: HeadlessCommandItem | null = null;
  /** A `value` that has not been matched yet. */
  private _requestedValue: string | null = null;
  /** The next sync picks the best item instead of keeping the active one. */
  private _reactivate = false;
  /** The first frame after connecting has passed. */
  private _settled = false;
  private _pointer: { x: number; y: number } | null = null;

  /** Value of the active item, `""` when there is none. */
  @property({ type: String })
  get value(): string {
    return this._active?.value ?? "";
  }
  set value(value: string) {
    this._requestedValue = value || null;
    this._syncAndReveal();
    // Before the first frame the items may still be missing.
    if (this._settled) this._requestedValue = null;
  }

  @property({ type: String })
  get filter(): CommandFilter {
    return this._filter;
  }
  set filter(value: CommandFilter) {
    const previous = this._filter;
    this._filter = toFilter(value);
    if (this._filter === previous) return;
    // Frameworks pass a new inline function on every render: that must not undo the navigation.
    if (typeof this._filter !== "function" || typeof previous !== "function") {
      this._reactivate = true;
    }
    this._syncAndReveal();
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
    this._setSearch(value ?? "");
    if (this._search === "") this._reactivate = true;
    if (this._input && this._input.value !== this._search) this._input.value = this._search;
    this._syncAndReveal();
  }

  @property({ type: Boolean, reflect: true })
  get loading(): boolean {
    return this._loading;
  }
  set loading(value: boolean) {
    this._loading = Boolean(value);
    this._sync();
  }

  /** Accessible name of the input and the list when the consumer gives them none. */
  @property({ type: String })
  get label(): string {
    return this._label;
  }
  set label(value: string) {
    this._label = value ?? "";
    this._sync();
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

    this._sync();
    requestAnimationFrame(() => {
      if (!this.isConnected) return;
      this._sync();
      this._settled = true;
      this._requestedValue = null;
    });
  }

  override disconnectedCallback() {
    super.disconnectedCallback();
    this._settled = false;
  }

  /** Parts of this palette, without those of a nested one or those not upgraded yet. */
  private _parts<T extends HeadlessElement>(tag: string): T[] {
    return Array.from(this.querySelectorAll<T>(tag)).filter(
      (part) => part.closest("hp-command") === this && part.hpId !== undefined,
    );
  }

  /** Reads the DOM and writes the whole state. It never emits nor scrolls: its callers do. */
  private _sync() {
    if (!this.isConnected) return;
    const [inputPart] = this._parts<HeadlessCommandInput>("hp-command-input");
    const [list] = this._parts<HeadlessCommandList>("hp-command-list");
    const items = this._parts<HeadlessCommandItem>("hp-command-item");

    this._adoptInput(inputPart?.nativeInput ?? null);
    const visibleItems = this._applyFilter(items);
    this._syncItems(items);
    this._syncList(list);
    this._syncInput(list, visibleItems.length > 0);
  }

  private _adoptInput(input: HTMLInputElement | null) {
    if (input === this._input) return;
    this._input = input;
    if (!input) return;
    if (this._search === "") this._setSearch(input.value);
    else input.value = this._search;
  }

  private _setSearch(value: string) {
    if (value.trim() !== this._search.trim()) this._reactivate = true;
    this._search = value;
  }

  /** Hides the items that do not match, chooses the active one and returns the visible ones. */
  private _applyFilter(items: HeadlessCommandItem[]): HeadlessCommandItem[] {
    const query = this._search.trim();
    const visibleItems: HeadlessCommandItem[] = [];
    this._enabledItems = [];
    let best: HeadlessCommandItem | null = null;
    let bestScore = -Infinity;

    for (const item of items) {
      const score = this._score(item, query);
      item.toggleAttribute("data-hidden", score === 0);
      if (score === 0) continue;
      visibleItems.push(item);
      if (item.disabled) continue;
      this._enabledItems.push(item);
      if (score > bestScore) {
        best = item;
        bestScore = score;
      }
    }

    const current = this._active && this._enabledItems.includes(this._active) ? this._active : null;
    const requested = this._findRequested(current);
    if (requested) this._requestedValue = null;
    this._active = requested ?? (this._reactivate ? null : current) ?? best;
    this._reactivate = false;
    return visibleItems;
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
      if (!item.id) item.id = `hp-command-item-${item.hpId}`;
      item.setAttribute("role", "option");
      item.setAttribute("aria-selected", String(isActive));
      item.setAttribute("data-state", isActive ? "active" : "inactive");
      if (item.disabled) item.setAttribute("aria-disabled", "true");
      else item.removeAttribute("aria-disabled");
    }
  }

  private _syncList(list: HeadlessCommandList | undefined) {
    if (!list) return;
    if (!list.id) list.id = `hp-command-list-${list.hpId}`;
    list.setAttribute("role", "listbox");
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

  private _syncAndReveal() {
    const previous = this._active;
    this._sync();
    // Only on a change: assigning the same value back after a pointer move must not scroll.
    if (this._settled && this._active !== previous) this._scrollToActive();
  }

  private _scrollToActive() {
    this._active?.scrollIntoView?.({ block: "nearest" });
  }

  /** Applies a change made by the user, who is told about it, unlike the owner of a property. */
  private _syncFromUser(previous: HeadlessCommandItem | null, scroll: boolean) {
    this._sync();
    // Also when it stays active, because the items around it may have changed.
    if (scroll) this._scrollToActive();
    if (this._active !== previous) this._emitHighlight();
  }

  private _activate(item: HeadlessCommandItem, scroll: boolean) {
    const previous = this._active;
    this._active = item;
    this._syncFromUser(previous, scroll);
  }

  private _emitHighlight() {
    const detail: CommandHighlightDetail = { value: this.value };
    this.emit("highlight", detail);
  }

  private _select(item: HeadlessCommandItem) {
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
    this._setSearch(input.value);
    this._syncFromUser(this._active, true);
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
    const item = this._enabledItems[next];
    if (item) this._activate(item, true);
  };

  private _onClick = (event: MouseEvent) => {
    const item = this._itemFrom(event);
    if (item && !item.disabled) this._select(item);
  };

  private _onMousedown = (event: MouseEvent) => {
    // Keeps the focus in the input.
    if (this._itemFrom(event)) event.preventDefault();
  };

  private _onPointermove = (event: PointerEvent) => {
    const { screenX: x, screenY: y } = event;
    // Scrolling the list under a still pointer also fires this event.
    const isStill = this._pointer?.x === x && this._pointer.y === y;
    this._pointer = { x, y };
    if (isStill) return;
    const item = this._itemFrom(event);
    if (item && this._enabledItems.includes(item)) this._activate(item, false);
  };
}
