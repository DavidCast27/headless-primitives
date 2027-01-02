import { HeadlessElement, customElement, removeFalse } from "@headless-primitives/utils";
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

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "tree");
    if (!this.hasAttribute("role")) this.setAttribute("role", "tree");
    this.addEventListener("hp-item-select", this._handleItemSelect as EventListener);
    this._sync();
    requestAnimationFrame(() => this._sync());
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener("hp-item-select", this._handleItemSelect as EventListener);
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

  /** All the items, also the hidden ones, without those of a tree inside an item. */
  private _getItems(): HeadlessTreeItem[] {
    const items = Array.from(this.querySelectorAll<HeadlessTreeItem>("hp-tree-item"));
    return items.filter((item) => {
      const tree = item.closest("hp-tree");
      return !tree || tree.contains(this);
    });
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

  private _updateTabindex(activeItem: HeadlessTreeItem | null) {
    const visibleItems = _getVisibleTreeItems(this);

    visibleItems.forEach((item) => {
      item.setAttribute("tabindex", item === activeItem ? "0" : "-1");
    });

    if (!activeItem && visibleItems.length > 0) {
      visibleItems[0].setAttribute("tabindex", "0");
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

  private _sync() {
    this._syncMultiselectable();

    const visibleItems = _getVisibleTreeItems(this);
    if (visibleItems.length === 0) return;

    const selectedItem = visibleItems.find((i) => _hasValue(i, this.selected)) ?? null;
    this._updateTabindex(selectedItem ?? visibleItems[0]);

    // Apply pre-selected value from attribute
    if (this.selected !== "" && !this.multiSelect) {
      const target = visibleItems.find((i) => _hasValue(i, this.selected));
      if (target) {
        target.selected = true;
        target.setAttribute("aria-selected", "true");
        this._selectedValues.add(target.value);
      }
    }
  }
}
