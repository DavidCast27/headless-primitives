import {
  HeadlessElement,
  ListFocus,
  ListNavigation,
  Parts,
  customElement,
  ownParts,
  removeFalse,
  type ListOptions,
} from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import { HeadlessTreeItem, _getVisibleTreeItems, _hasValue } from "./tree-item.js";

@customElement("hp-tree")
export class HeadlessTree extends HeadlessElement {
  private _selected = "";
  private _multiSelect = false;
  /** Whether the application wrote `selected` last, and not a click of the user. */
  private _isAssigned = false;

  @property({ type: String, reflect: true, useDefault: true })
  get selected(): string {
    return this._selected;
  }
  set selected(v: string) {
    const next = v ?? "";
    this._isAssigned = true;
    // Clearing an empty selection must not clear an item selected in the markup.
    if (next === this._selected) return;
    this._selected = next;
    // renderRoot exists from the first connection, after the initial attributes.
    if (this.renderRoot && !this._multiSelect) this._selectByValue(this._selected);
  }

  @property({ type: Boolean, reflect: true, attribute: "multi-select" })
  get multiSelect(): boolean {
    return this._multiSelect;
  }
  set multiSelect(v: boolean) {
    this._multiSelect = Boolean(v);
    if (this.isConnected) this._syncMultiselectable();
  }

  /** Tracks selected values when multiSelect is enabled */
  private _selectedValues = new Set<string>();
  /** The items of the last sync, with the value that each one had. */
  private _synced = new Map<HeadlessTreeItem, string>();

  private _parts = new Parts({
    root: this,
    names: [],
    // Observed, a thousand items that arrive one by one are one change. They report too, because
    // they write their own `tabindex`, and may be upgraded after the tree.
    observed: ["hp-tree-item", "hp-tree-group"],
    onChange: () => {
      // While the browser parses the page, each item is a change of its own: one sync for all the
      // ones of a frame.
      if (document.readyState !== "loading") this._sync();
      else this._frame ??= requestAnimationFrame(() => this._syncInFrame());
    },
  });
  private _frame: number | null = null;

  private _list: ListOptions = {
    root: this,
    items: () => this._getVisibleItems(),
    orientation: () => "vertical",
    wrap: () => false,
    // A screen reader can say that a disabled item is there
    isDisabled: () => false,
  };
  /** @internal */
  _navigation = new ListNavigation(this._list);
  private _focus = new ListFocus({
    list: this._list,
    mode: () => "tab-stop",
    entry: (lastUsed) => {
      if (this._selected === "") return null;
      const items = this._getVisibleItems();
      const matches = items.filter((item) => _hasValue(item, this._selected));
      if (!this._multiSelect) return matches.find((item) => item.selected);
      // There the tab stop does not follow the selection
      return lastUsed ?? items.find((item) => item.getAttribute("tabindex") === "0") ?? matches[0];
    },
    itemValue: (item) => String((item as HeadlessTreeItem).value),
  });

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "tree");
    if (!this.hasAttribute("role")) this.setAttribute("role", "tree");
    this.addEventListener("hp-item-select", this._handleItemSelect as EventListener);
    this._parts.connect();
    this._focus.connect();
    this._sync();
    this._frame ??= requestAnimationFrame(() => this._syncInFrame());
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener("hp-item-select", this._handleItemSelect as EventListener);
    this._parts.disconnect();
    this._focus.disconnect();
  }

  // Vue writes the text "false" in an attribute with a dash.
  attributeChangedCallback(name: string, old: string | null, next: string | null) {
    if (name === "multi-select" && removeFalse(this, name)) return;
    super.attributeChangedCallback(name, old, next);
  }

  /** Returns the set of selected values (useful in multi-select mode). */
  getSelectedValues(): Set<string> {
    return new Set(this._selectedValues);
  }

  private _handleItemSelect = (e: CustomEvent) => {
    const { value, item } = e.detail as { value: string; item: HeadlessTreeItem };
    // A tree inside an item keeps its own selection, and its events bubble up to here
    if (e.composedPath().find((node) => node instanceof HeadlessTree) !== this) return;

    if (this.multiSelect) {
      if (this._selectedValues.has(value)) {
        this._selectedValues.delete(value);
      } else {
        this._selectedValues.add(value);
      }
      this.selected = Array.from(this._selectedValues).join(",");
      this._isAssigned = false;
      this._updateMultiSelection();
      this.emit("select", { value, item, selectedValues: Array.from(this._selectedValues) });
    } else {
      this.selected = value;
      this._isAssigned = false;
      this._selectedValues.clear();
      this._selectedValues.add(value);
      this._updateSelection(item);
      this.emit("select", { value, item });
    }
  };

  /**
   * The keys that go from one item to another.
   *
   * @internal
   */
  _handleMoveKey(event: KeyboardEvent) {
    const next = this._navigation.next(event, this._focus.itemOf(event));
    if (next === undefined) return;
    event.preventDefault();
    if (next) this._focus.move(next);
  }

  /**
   * An item has opened or closed. Only what this changes is brought up to date at once, because the
   * page can open all the items, one by one.
   *
   * @internal
   */
  _syncToggled(item: HeadlessTreeItem) {
    const holds = (state: string) => !!item.getGroup()?.querySelector(`hp-tree-item[${state}]`);
    if (item.expanded) {
      // The selected item shows, and takes the tab stop
      if (!this._multiSelect && holds('aria-selected="true"')) this._focus.sync();
    } else if (holds('tabindex="0"')) {
      this._focus.sync();
      queueMicrotask(() => this._takeFocusOutOf(item));
    }
  }

  /**
   * `ListFocus` does it when the group is hidden, but the styles of the page can show it for
   * longer, as with a transition.
   */
  private _takeFocusOutOf(item: HeadlessTreeItem) {
    const { activeElement } = this.getRootNode() as Document | ShadowRoot;
    if (item.expanded || !item.getGroup()?.contains(activeElement)) return;
    // From a frame without the focus, it would take it from the page where the user is working.
    if (window.parent !== window && !document.hasFocus()) return;
    const { current } = this._focus;
    if (current) this._focus.move(current);
  }

  /** The items that the keys can reach. One that is not upgraded yet has no state. */
  private _getVisibleItems(): HeadlessTreeItem[] {
    return _getVisibleTreeItems(this).filter((item) => item instanceof HeadlessTreeItem);
  }

  /** All the items, also the hidden ones. One that is not upgraded yet reports when it is. */
  private _getItems(): HeadlessTreeItem[] {
    const items = ownParts<HeadlessTreeItem>(this, "hp-tree-item");
    return items.filter((item) => item instanceof HeadlessTreeItem);
  }

  private _selectByValue(value: string) {
    const allItems = this._getItems();
    this._selectedValues.clear();
    if (value !== "") this._selectedValues.add(value);
    this._updateSelection(allItems.find((item) => _hasValue(item, value)) ?? null);
  }

  private _updateSelection(selectedItem: HeadlessTreeItem | null) {
    const allItems = this._getItems();

    allItems.forEach((item) => {
      item.selected = item === selectedItem;
      item.setAttribute("aria-selected", String(item === selectedItem));
    });

    this._focus.sync();
  }

  private _updateMultiSelection() {
    const allItems = this._getItems();

    allItems.forEach((item) => {
      const isSelected = this._selectedValues.has(item.value);
      item.selected = isSelected;
      item.setAttribute("aria-selected", String(isSelected));
    });
  }

  // Set aria-multiselectable when in multi-select mode
  private _syncMultiselectable() {
    if (this._multiSelect) {
      this.setAttribute("aria-multiselectable", "true");
    } else {
      this.removeAttribute("aria-multiselectable");
    }
  }

  private _syncInFrame() {
    this._frame = null;
    this._sync();
  }

  private _sync() {
    this._syncMultiselectable();
    const items = this._getItems();
    this._syncPlaces(items);

    const matches =
      this._selected === "" ? [] : items.filter((item) => _hasValue(item, this._selected));

    if (!this._multiSelect) {
      // After a click the items have the selection, and the application can write it there. An item
      // that was here already is as somebody left it, so only one that arrives is selected.
      const isNew = (item: HeadlessTreeItem) => this._synced.get(item) !== String(item.value);
      const chosen = matches.find((item) => item.selected);
      const selected = this._isAssigned ? (chosen ?? matches.find(isNew)) : null;
      if (selected) {
        for (const item of items) item.selected = item === selected;
        this._selectedValues = new Set([selected.value]);
      }
    }
    this._synced = new Map(items.map((item) => [item, String(item.value)]));

    // `ListFocus` writes only on the items that the keys reach
    const reached = new Set(this._getVisibleItems());
    for (const item of items) {
      if (item.getAttribute("tabindex") === "0" && !reached.has(item)) {
        item.setAttribute("tabindex", "-1");
      }
    }
    this._focus.sync();
  }

  /** Tells each item its place among its siblings, which it does not see come and go. */
  private _syncPlaces(items: HeadlessTreeItem[]) {
    const lists = new Map<Element | null, HeadlessTreeItem[]>();
    for (const item of items) {
      const list = lists.get(item.parentElement);
      if (list) list.push(item);
      else lists.set(item.parentElement, [item]);
    }
    for (const list of lists.values()) {
      list.forEach((item, index) => item._syncPlace(index + 1, list.length));
    }
  }
}
