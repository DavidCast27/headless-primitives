import {
  HeadlessElement,
  Parts,
  customElement,
  ownParts,
  removeFalse,
} from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import { HeadlessTreeItem, _getVisibleTreeItems, _hasValue } from "./tree-item.js";

@customElement("hp-tree")
export class HeadlessTree extends HeadlessElement {
  private _selected = "";
  private _multiSelect = false;

  @property({ type: String, reflect: true, useDefault: true })
  get selected(): string {
    return this._selected;
  }
  set selected(v: string) {
    const next = v ?? "";
    // Clearing an empty selection must not clear an item selected in the markup.
    if (next === this._selected) return;
    this._selected = next;
    this._undone.clear();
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
  /** The values that the application has cleared in the items since the last choice. */
  private _undone = new Set<string>();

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

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "tree");
    if (!this.hasAttribute("role")) this.setAttribute("role", "tree");
    this.addEventListener("hp-item-select", this._handleItemSelect as EventListener);
    this._parts.connect();
    this._sync();
    this._frame ??= requestAnimationFrame(() => this._syncInFrame());
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener("hp-item-select", this._handleItemSelect as EventListener);
    this._parts.disconnect();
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
    this._undone.clear();

    if (this.multiSelect) {
      if (this._selectedValues.has(value)) {
        this._selectedValues.delete(value);
      } else {
        this._selectedValues.add(value);
      }
      this.selected = Array.from(this._selectedValues).join(",");
      this._updateMultiSelection();
      this.emit("select", { value, item, selectedValues: Array.from(this._selectedValues) });
    } else {
      this.selected = value;
      this._selectedValues.clear();
      this._selectedValues.add(value);
      this._updateSelection(item);
      this.emit("select", { value, item });
    }
  };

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

    this._updateTabindex(selectedItem);
  }

  private _updateMultiSelection() {
    const allItems = this._getItems();

    allItems.forEach((item) => {
      const isSelected = this._selectedValues.has(item.value);
      item.selected = isSelected;
      item.setAttribute("aria-selected", String(isSelected));
    });
  }

  /** The tab stop is the first of `candidates` that is visible. Without one, the first item. */
  private _updateTabindex(...candidates: (HeadlessTreeItem | null | undefined)[]) {
    const visible = _getVisibleTreeItems(this).filter((item) => item instanceof HeadlessTreeItem);
    const stop = candidates.find((item) => item && visible.includes(item)) ?? visible[0];
    for (const item of this._getItems()) {
      item.setAttribute("tabindex", item === stop ? "0" : "-1");
    }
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

    this._findUndone();
    const isNew = (item: HeadlessTreeItem) => this._synced.get(item) !== String(item.value);
    const isUndone = (item: HeadlessTreeItem) => this._undone.has(String(item.value));
    const matches =
      this._selected === "" ? [] : items.filter((item) => _hasValue(item, this._selected));
    const current = items.find((item) => item.getAttribute("tabindex") === "0");

    if (this._multiSelect) {
      for (const item of items) {
        if (!isNew(item) || isUndone(item)) continue;
        if (this._selectedValues.has(item.value)) item.selected = true;
      }
      this._updateTabindex(current, matches[0]);
    } else {
      // Two items can have the same value: the one that the user chose stays.
      const remembered = matches.filter((item) => !isUndone(item));
      const selected = remembered.find((item) => item.selected) ?? remembered.find(isNew);
      if (selected) {
        for (const item of items) item.selected = item === selected;
        this._selectedValues = new Set([selected.value]);
      }
      this._updateTabindex(selected, current);
    }
    this._synced = new Map(items.map((item) => [item, String(item.value)]));
  }

  /**
   * The tree selects an item that arrives with a value that it remembers. Not if the application has
   * cleared that value in the items or, without `multi-select`, has selected another one.
   */
  private _findUndone() {
    const known = [...this._synced].filter(([item, value]) => String(item.value) === value);
    const selected = new Set(known.filter(([item]) => item.selected).map(([, value]) => value));
    for (const [, value] of known) if (!selected.has(value)) this._undone.add(value);
    const own = String(this._selected);
    if (!this._multiSelect && selected.size > 0 && !selected.has(own)) this._undone.add(own);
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
