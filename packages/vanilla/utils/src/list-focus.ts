import { composedPathOf, deepActiveElement } from "./composed-tree.js";
import { canTakeFocus } from "./focusable.js";
import { ListNavigation, isItemDisabled, type ListOptions } from "./list-navigation.js";

/**
 * - `"tab-stop"`: `Tab` stops at one item, which has `tabindex="0"`. The others have `-1`.
 * - `"focus-only"`: each item has its own `tabindex`, and this class does not write it. For a list
 *   where `Tab` stops at every item, or whose tab stop belongs to something around it.
 */
export type ListFocusMode = "tab-stop" | "focus-only";

export interface ListFocusOptions {
  list: ListOptions;
  /** Read on each use, because a list can go into a toolbar, which has one tab stop for all. */
  mode(): ListFocusMode;
  /**
   * The item that `Tab` enters through, such as the selected one. While the focus is in the list,
   * the tab stop is the item that has it. If the answer cannot be used, or is nothing, it is the
   * last one that had the focus, and then the first one that can be used. While every item is
   * hidden, a hidden one counts.
   *
   * @param lastUsed The last item that had the focus, if it can be used: a list that prefers it to
   * the selected one returns it.
   */
  entry?(lastUsed: HTMLElement | null): HTMLElement | null | undefined;
  /**
   * What tells an item from the others, to find the focused one again when the page renders the
   * list with new elements.
   */
  itemValue?(item: HTMLElement): string | null;
  /** Gets the focus when the focused item leaves and no other can take it. */
  fallback?(): HTMLElement | null;
}

/** The item that has the focus, with the list as it was then. */
interface Place {
  item: HTMLElement;
  /** The item, or what has the focus inside it. */
  focused: Element;
  /** Whether it lost the focus while it could have it, so not because of a change in it. */
  wasTaken?: boolean;
  entries: { item: HTMLElement; value: string | null }[];
}

/** Whether it tells an item from the others. The page can set a number, and `0` does. */
const isValue = (value: string | null | undefined): value is string => (value ?? "") !== "";

/** Whether no element has the focus, as after the focused one leaves the document. */
const isLost = (active: Element | null) =>
  !active?.isConnected || active === document.body || active === document.documentElement;

/**
 * hp-toolbar tells the tabindex of a component from the one of the author by the order of the
 * attributes, so nothing writes one on an element of ours before it connects.
 */
const hasConnected = (item: HTMLElement) =>
  !item.localName.startsWith("hp-") || item.hasAttribute("data-hp-component");

/**
 * Keeps the focus of a list whose items take it: one tab stop while an item can be used, and the
 * focus on a neighbour when the focused item is removed, hidden or disabled.
 *
 * The focus goes to a neighbour only if what had it cannot have it any more: it left, or it is
 * hidden, inert or disabled. It never does because the user or the page took the focus away. What
 * has it can be the item, or a control inside it, which can still work in a disabled item.
 *
 * It finds out by itself about the items that come, leave or change their attributes: it moves the
 * focus in a microtask, and brings the tab stop up to date in the next frame. `ListNavigation` says
 * where a key leads to.
 */
export class ListFocus {
  private readonly _options: ListFocusOptions;
  private readonly _navigation: ListNavigation;
  private _place: Place | null = null;
  private _lastUsed: HTMLElement | null = null;
  private _stop: HTMLElement | null = null;
  /** Whether the next frame is going to bring the tab stop up to date. */
  private _isWaiting = false;
  private _observer: MutationObserver | null = null;
  private _viewObserver: IntersectionObserver | null = null;
  /** Whether the item of `_place` is in view. The focus has just scrolled to a new one. */
  private _isInView = true;
  private _listeners: AbortController | null = null;

  constructor(options: ListFocusOptions) {
    this._options = options;
    this._navigation = new ListNavigation(options.list);
  }

  /** The item that has the focus, itself or on something inside it. */
  get current(): HTMLElement | null {
    const active = deepActiveElement(this._root);
    return active && this._itemAround(active, this._options.list.items());
  }

  /**
   * The item that an event comes from, itself or something inside it. It is the current one of
   * `ListNavigation.next()`: without it, the key is not for the list.
   */
  itemOf(event: Event): HTMLElement | null {
    return this._findIn(event.composedPath(), this._options.list.items());
  }

  /** Call it in `connectedCallback()`, and `sync()` after it. */
  connect(): void {
    if (this._listeners) return;
    this._listeners = new AbortController();
    const { signal } = this._listeners;
    this._root.addEventListener("focusin", () => this.sync(), { signal });
    // In the capture phase, to run before the page answers by disabling or hiding it.
    this._root.addEventListener("blur", this._handleBlur, { capture: true, signal });
    this._root.addEventListener("focusout", this._handleFocusOut, { signal });
    // What changes around the list, or in a stylesheet, is not observed: look again right before
    // the browser moves the focus.
    document.addEventListener("keydown", this._handleTab, { capture: true, signal });
    // The last ones to run, to know whether the page has cancelled the event.
    window.addEventListener("keydown", this._handleTabEnd, { signal });
    // Not `pointerdown`: the focus moves with this one, which a tap sends when it ends.
    window.addEventListener("mousedown", this._handlePress, { signal });
    this._observer ??= new MutationObserver(this._handleRecords);
    // Every attribute, because a stylesheet can hide an item by any of them.
    this._observer.observe(this._root, { childList: true, subtree: true, attributes: true });
  }

  /** Call it in `disconnectedCallback()`. */
  disconnect(): void {
    this._listeners?.abort();
    this._listeners = null;
    this._observer?.disconnect();
    this._forget();
  }

  /** Moves the focus to the item. */
  move(item: HTMLElement): void {
    this._focusItem(item);
  }

  private _focusItem(item: HTMLElement, options?: FocusOptions) {
    // One that has just come cannot take the focus without it.
    if (this._options.mode() === "tab-stop" && !item.hasAttribute("tabindex")) {
      item.setAttribute("tabindex", "-1");
    }
    item.focus(options);
    // In a window without the focus, the browser can leave out the event.
    if (this._place?.item !== item) this.sync();
  }

  /**
   * Counts the item as the last one used. Call it when the user can use one without giving it the
   * focus, as with a click that the page or an assistive technology makes.
   */
  markUsed(item: HTMLElement): void {
    this._lastUsed = item;
    this.sync();
  }

  /**
   * Brings the tab stop up to date at once, and moves the focus in a microtask if its item left, so
   * that the page can first put another one in its place. Call it when the answer of an option
   * changes: another item is selected, or `items()` leaves out some of them.
   */
  sync(): void {
    // A component can call this before it connects, when its items must not have a tabindex yet.
    if (!this._root.isConnected) return;
    const items = this._options.list.items();
    const active = deepActiveElement(this._root);
    const current = active && this._itemAround(active, items);
    const isCurrentUsable = !!current && this._navigation.isUsable(current);
    if (current && this._canHaveFocus(current, active!)) {
      this._remember(current, active!, items);
    } else if (this._place) {
      queueMicrotask(() => this._recover());
    }
    if (this._options.mode() !== "tab-stop") return;
    this._writeTabStop(items, isCurrentUsable ? current : this._findEntry(items));
  }

  private get _root() {
    return this._options.list.root;
  }

  /** Once in each frame, so that the page goes on if other code answers each write with another. */
  private _syncSoon() {
    if (this._isWaiting) return;
    this._isWaiting = true;
    requestAnimationFrame(() => {
      this._isWaiting = false;
      if (this._listeners) this.sync();
    });
  }

  /** The nearest item of the path. The items of a tree are one inside the other. */
  private _findIn(
    path: EventTarget[],
    items: HTMLElement[],
    accepts: (item: HTMLElement) => boolean = () => true,
  ): HTMLElement | null {
    if (!path.includes(this._root)) return null;
    const own = new Set<EventTarget>(items);
    const isItem = (target: EventTarget): target is HTMLElement => own.has(target);
    return path.filter(isItem).find(accepts) ?? null;
  }

  private _itemAround(node: Node, items: HTMLElement[]) {
    return this._findIn(composedPathOf(node), items);
  }

  private _usableAround(node: Node, items: HTMLElement[]) {
    return this._findIn(composedPathOf(node), items, this._isUsable);
  }

  private _isUsable = (item: HTMLElement) => this._navigation.isUsable(item);

  private _isEnabled = (item: HTMLElement) => !isItemDisabled(this._options.list, item);

  private _remember(item: HTMLElement, focused: Element, items: HTMLElement[]) {
    const { itemValue } = this._options;
    const entries = items.map((each) => ({ item: each, value: itemValue?.(each) ?? null }));
    const isNew = this._place?.item !== item;
    this._place = { item, focused, entries };
    // `markUsed()` can have named another one since this one got the focus.
    if (!isNew) return;
    if (this._isUsable(item)) this._lastUsed = item;
    this._isInView = true;
    this._viewObserver?.disconnect();
    // jsdom does not have it.
    if (typeof IntersectionObserver === "undefined") return;
    this._viewObserver ??= new IntersectionObserver((records) => {
      this._isInView = records.at(-1)!.isIntersecting;
    });
    this._viewObserver.observe(item);
  }

  /** From now on, nothing brings the focus back to the list. */
  private _forget() {
    this._place = null;
    this._viewObserver?.disconnect();
  }

  // The tab stop

  private _findEntry(items: HTMLElement[]): HTMLElement | null {
    // While all of them are hidden, one keeps the tab stop for when they show: nothing tells the
    // list about a change in a stylesheet.
    const accepts = items.some(this._isUsable) ? this._isUsable : this._isEnabled;
    const find = (node: Node | null | undefined) =>
      node ? this._findIn(composedPathOf(node), items, accepts) : null;

    // In a tree, the item that closes over the tab stop keeps it.
    const closed = this._stop && !items.includes(this._stop);
    this._lastUsed = (closed && find(this._stop)) || this._lastUsed;
    const lastUsed = find(this._lastUsed);
    return find(this._options.entry?.(lastUsed)) ?? lastUsed ?? items.find(accepts) ?? null;
  }

  private _writeTabStop(items: HTMLElement[], stop: HTMLElement | null) {
    const last = this._stop;
    this._stop = stop;
    // One that the list leaves out now, as in a closed group of a tree.
    if (last && !items.includes(last) && this._root.contains(last)) {
      last.setAttribute("tabindex", "-1");
    }
    for (const item of items) {
      const tabindex = item === stop ? "0" : "-1";
      const written = item.getAttribute("tabindex");
      if (written === tabindex || !hasConnected(item)) continue;
      // Without it, a click does not focus a disabled item. A component can keep its own "-1" there.
      if (isItemDisabled(this._options.list, item)) item.removeAttribute("tabindex");
      else item.setAttribute("tabindex", tabindex);
    }
  }

  // The focused item leaves

  private _handleTab = (event: KeyboardEvent) => {
    if (event.key === "Tab") this.sync();
  };

  private _handleTabEnd = (event: KeyboardEvent) => {
    if (event.key === "Tab" && !event.defaultPrevented) this._letGo();
  };

  private _handlePress = (event: MouseEvent) => {
    // A button that cancels it leaves the focus where it is.
    if (!this._place || event.defaultPrevented) return;
    if (!event.composedPath().includes(this._place.item)) this._letGo();
  };

  /**
   * The user is about to take the focus to another place. What the page removes when that happens,
   * as a field that is there only while it has the focus, must not bring it back.
   */
  private _letGo() {
    if (!this._place) return;
    this._forget();
    // The page can keep the focus where it is.
    setTimeout(() => {
      if (this._listeners) this.sync();
    });
  }

  private _handleBlur = () => {
    const place = this._place;
    // When the window loses the focus, the element keeps it for when the user comes back.
    if (!place || this._holdsFocus(place.item)) return;
    place.wasTaken = this._canHaveFocus(place.item, place.focused);
    // After a press of the user, this runs before the page can answer by removing the item. After
    // a script, it runs when that ends, and the records tell whether the item moved.
    queueMicrotask(() => {
      if (this._place !== place) return;
      const records = this._observer!.takeRecords();
      if (records.length) this._handleRecords(records);
      else if (this._canHaveFocus(place.item, place.focused)) this._forget();
    });
  };

  private _handleRecords = (records: MutationRecord[]) => {
    this._recover(records);
    this._syncSoon();
  };

  private _handleFocusOut = (event: FocusEvent) => {
    const next = event.relatedTarget as Node | null;
    // The `focusin` of the next one does it all.
    if (next && composedPathOf(next).includes(this._root)) return;
    if (next) this._forget();
    // Without a next one, the page took the focus away, or the browser did because the item was
    // removed, moved or hidden. This brings it back for an item that cannot be used.
    this.sync();
    setTimeout(() => {
      if (this._place && !this._holdsFocus(this._place.item)) this._forget();
    });
  };

  private _isInUse(item: HTMLElement) {
    return this._options.list.items().includes(item) && this._navigation.isUsable(item);
  }

  private _holdsFocus(item: HTMLElement) {
    const active = deepActiveElement(this._root);
    return !!active && composedPathOf(active).includes(item);
  }

  /** Whether the item, or the control inside it, is in the list and works. */
  private _canHaveFocus(item: HTMLElement, focused: Element) {
    if (focused === item) return this._isInUse(item);
    const path = composedPathOf(focused);
    return (
      path.includes(item) &&
      path.includes(this._root) &&
      canTakeFocus(focused, this._root) &&
      // `canTakeFocus()` does not read it on our elements, such as hp-button.
      !(focused as { disabled?: boolean }).disabled
    );
  }

  private _recover(records: MutationRecord[] = []) {
    const place = this._place;
    if (!place) return;
    const { item, focused } = place;
    const active = deepActiveElement(this._root);
    const isInUse = this._isInUse(item);
    if (active && composedPathOf(active).includes(item)) {
      if (isInUse || this._canHaveFocus(item, active)) return;
      // The user pressed the disabled item, and left a control inside it that still works.
      if (active !== focused && this._canHaveFocus(item, focused)) return;
      return this._giveFocus(this._successorOf(place));
    }
    if (!isLost(active)) return this._forget();

    // To move an element, or to remove it, takes the focus from it. Some browsers tell it as if
    // the page had taken it.
    const path = composedPathOf(focused);
    const hasMoved = records.some(({ removedNodes }) =>
      Array.from(removedNodes).some((node) => path.includes(node)),
    );
    if (this._canHaveFocus(item, focused)) {
      if (hasMoved) this._giveFocus(focused);
      return;
    }
    const isThere = !hasMoved && path.includes(this._root);
    if (isThere && (isInUse || place.wasTaken)) return;
    if (focused === item) return this._giveFocus(this._successorOf(place));
    // It was inside the item, maybe in a list that is going to give the focus to another of its own
    // items. If not, it is for the item, while that can be used.
    queueMicrotask(() => {
      if (this._place === place && this._isFocusLost()) this._giveFocus(this._successorOf(place));
    });
  }

  private _isFocusLost() {
    return isLost(deepActiveElement(this._root));
  }

  /** Gives back the focus that was lost, to `target` or else to the fallback. */
  private _giveFocus(target: Element | null) {
    const isInView = this._isInView;
    this._forget();
    // From a frame without the focus, it would take it from the page where the user is working.
    if (window.parent !== window && !document.hasFocus()) return;
    // The user has scrolled to another part of the page, and stays there.
    const options = { preventScroll: !isInView };
    const element = (target ?? this._options.fallback?.()) as HTMLElement | null | undefined;
    if (element && this._options.list.items().includes(element)) this._focusItem(element, options);
    else element?.focus(options);
    this._isInView = isInView;
  }

  /**
   * The same item if the page rendered it again, or else the next one that was in the list and can
   * be used, or else the one before.
   */
  private _successorOf({ item, entries }: Place): HTMLElement | null {
    const items = this._options.list.items();
    // In a tree, the one that closed over it.
    const around = this._usableAround(item, items);
    if (around) return around;

    const usable = items.filter(this._isUsable);
    const { itemValue } = this._options;
    const elements = new Set(usable);
    const byValue = new Map<string, HTMLElement>();
    for (const each of usable) {
      const value = itemValue?.(each);
      if (isValue(value) && !byValue.has(value)) byValue.set(value, each);
    }
    const index = entries.findIndex((entry) => entry.item === item);
    const before = entries.slice(0, index).reverse();
    for (const entry of [...entries.slice(index), ...before]) {
      if (elements.has(entry.item)) return entry.item;
      const same = isValue(entry.value) && byValue.get(entry.value);
      if (same) return same;
    }
    // Every element and value is new: stay at the same place.
    return usable[Math.min(index, usable.length - 1)] ?? null;
  }
}
