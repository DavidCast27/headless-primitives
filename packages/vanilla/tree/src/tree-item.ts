import {
  HeadlessElement,
  customElement,
  mirrorAttribute,
  toBoolean,
} from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import type { HeadlessTree } from "./tree.js";

@customElement("hp-tree-item")
export class HeadlessTreeItem extends HeadlessElement {
  private _value = "";
  private _disabled = false;
  private _selected = false;
  private _expanded = false;

  // Not reflected by Lit, which would write a generated value too.
  @property({ type: String })
  get value(): string {
    return this._value;
  }
  set value(v: string) {
    const isEmpty = (v ?? "") === "";
    mirrorAttribute(this, "value", isEmpty ? null : String(v));
    // Before the first connection, connectedCallback() generates it.
    this._value = !isEmpty ? v : this.isConnected ? this.hpId : "";
  }

  @property({ type: Boolean, reflect: true })
  get disabled(): boolean {
    return this._disabled;
  }
  set disabled(v: boolean) {
    this._disabled = Boolean(v);
    if (this.isConnected) this._sync();
  }

  @property({ type: Boolean, reflect: true })
  get selected(): boolean {
    return this._selected;
  }
  set selected(v: boolean) {
    this._selected = Boolean(v);
    if (this.isConnected) this._sync();
  }

  @property({ type: Boolean, reflect: true })
  get expanded(): boolean {
    return this._expanded;
  }
  set expanded(v: boolean) {
    this._expanded = toBoolean(v);
    this._sync();
    if (this._expanded) this._returnTabStop();
    else this._takeTabStop();
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "tree-item");
    if (!this.hasAttribute("role")) this.setAttribute("role", "treeitem");
    // Not for 0, which is a value.
    if (this._value === "") this._value = this.hpId;
    this.setAttribute("tabindex", "-1");
    this.addEventListener("click", this._handleClick);
    this.addEventListener("keydown", this._handleKeyDown);
    this._sync();
    requestAnimationFrame(() => this._sync());
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener("click", this._handleClick);
    this.removeEventListener("keydown", this._handleKeyDown);
  }

  /**
   * Returns true if this item has a hp-tree-group child (making it a parent node).
   */
  isExpandable(): boolean {
    return !!this.getGroup();
  }

  /**
   * Returns the hp-tree-group child, if any.
   */
  getGroup(): Element | null {
    // A group of a tree inside this item belongs to that tree
    const tree = this._getTree();
    const isOwn = (group: Element) => group.closest("hp-tree") === tree;
    const first = this.querySelector("hp-tree-group");
    if (!first || isOwn(first)) return first;
    return Array.from(this.querySelectorAll("hp-tree-group")).find(isOwn) ?? null;
  }

  /**
   * Returns the parent hp-tree-item, if this item is nested inside one.
   */
  getParentItem(): HeadlessTreeItem | null {
    // The first level of a tree has no parent, even if the tree is inside an item of another one
    const group = this.closest("hp-tree-group, hp-tree");
    if (group?.localName !== "hp-tree-group") return null;
    return group.closest("hp-tree-item") as HeadlessTreeItem | null;
  }

  /** An event of a nested item bubbles up to here: only the innermost item handles it. */
  private _isOwnEvent(e: Event): boolean {
    return e.composedPath().find((node) => node instanceof HeadlessTreeItem) === this;
  }

  private _handleClick = (e: MouseEvent) => {
    if (this.disabled || !this._isOwnEvent(e)) return;

    e.stopPropagation();
    this._activate();
  };

  private _handleKeyDown = (e: KeyboardEvent) => {
    // A control inside a disabled item keeps its keys
    if (!this._isOwnEvent(e) || (this.disabled && e.target !== this)) return;

    // The focus can be on a disabled item, so the keys that move work there too
    switch (e.key) {
      case "Enter":
      case " ":
        e.preventDefault();
        if (!this.disabled) this._activate();
        break;
      case "ArrowRight":
        e.preventDefault();
        if (this._expanded) {
          // Move focus to first child item
          this.getGroup()?.querySelector<HeadlessTreeItem>(":scope > hp-tree-item")?.focus();
        } else if (this.isExpandable() && !this.disabled) {
          this.expanded = true;
          this.emit("expand", { value: this.value, item: this });
        }
        break;
      case "ArrowLeft":
        e.preventDefault();
        if (this.isExpandable() && this._expanded && !this.disabled) {
          this.expanded = false;
          this.emit("collapse", { value: this.value, item: this });
        } else {
          // Move focus to parent item
          const parent = this.getParentItem();
          if (parent) parent.focus();
        }
        break;
      case "ArrowDown":
        e.preventDefault();
        this._moveFocus(1);
        break;
      case "ArrowUp":
        e.preventDefault();
        this._moveFocus(-1);
        break;
      case "Home":
        e.preventDefault();
        this._focusFirst();
        break;
      case "End":
        e.preventDefault();
        this._focusLast();
        break;
    }
  };

  private _activate() {
    if (this.isExpandable()) {
      if (this._expanded) {
        this.expanded = false;
        this.emit("collapse", { value: this.value, item: this });
      } else {
        this.expanded = true;
        this.emit("expand", { value: this.value, item: this });
      }
    }
    // Always notify selection to the tree root
    this.emit("item-select", { value: this.value, item: this });
  }

  /** Tab could not enter the tree if its only tab stop were in the group that this item hides. */
  private _takeTabStop() {
    const tree = this._getTree();
    const stops = this.getGroup()?.querySelectorAll('hp-tree-item[tabindex="0"]') ?? [];
    for (const stop of stops) {
      if (stop.closest("hp-tree") !== tree) continue;
      stop.setAttribute("tabindex", "-1");
      this.setAttribute("tabindex", "0");
    }
  }

  /** The selected item is the tab stop again when it is visible because this item opened. */
  private _returnTabStop() {
    const tree = this._getTree() as HeadlessTree | null;
    // In multi-select the tab stop does not follow the selection
    if (!tree || tree.selected === "" || tree.multiSelect) return;
    const items = this._getVisibleItems();
    const selected = items.find(
      (item) => item.selected && _hasValue(item, tree.selected) && this.contains(item),
    );
    if (!selected) return;
    for (const item of items) item.setAttribute("tabindex", item === selected ? "0" : "-1");
  }

  private _getTree(): Element | null {
    return this.closest("hp-tree");
  }

  private _getVisibleItems(): HeadlessTreeItem[] {
    const tree = this._getTree();
    if (!tree) return [];
    return _getVisibleTreeItems(tree as HTMLElement);
  }

  private _moveFocus(offset: 1 | -1) {
    const items = this._getVisibleItems();
    // An item that is not in the list, as in a group with a wrapper, moves from its ancestor
    const from = items.findLastIndex((item) => item.contains(this));
    if (from !== -1) items[from + offset]?.focus();
  }

  private _focusFirst() {
    const items = this._getVisibleItems();
    if (items.length > 0) items[0].focus();
  }

  private _focusLast() {
    const items = this._getVisibleItems();
    if (items.length > 0) items[items.length - 1].focus();
  }

  private _computeDepth(): number {
    let depth = 1;
    let current = this.parentElement;
    while (current && current.tagName.toLowerCase() !== "hp-tree") {
      if (current.tagName.toLowerCase() === "hp-tree-item") depth++;
      current = current.parentElement;
    }
    return depth;
  }

  private _computeSetInfo(): { posinset: number; setsize: number } {
    const parent = this.parentElement;
    if (!parent) return { posinset: 1, setsize: 1 };
    const siblings = Array.from(parent.children).filter(
      (el) => el.tagName.toLowerCase() === "hp-tree-item",
    );
    return {
      posinset: siblings.indexOf(this) + 1,
      setsize: siblings.length,
    };
  }

  private _sync() {
    const expandable = this.isExpandable();

    if (expandable) {
      this.setAttribute("aria-expanded", String(this._expanded));
      this.setAttribute("data-state", this._expanded ? "open" : "closed");
    } else {
      this.removeAttribute("aria-expanded");
      this.setAttribute("data-state", "leaf");
    }

    this.setAttribute("aria-selected", String(this.selected));
    this.setAttribute("aria-disabled", String(this.disabled));

    // APG: expose hierarchy/position for screen readers
    this.setAttribute("aria-level", String(this._computeDepth()));
    const { posinset, setsize } = this._computeSetInfo();
    this.setAttribute("aria-posinset", String(posinset));
    this.setAttribute("aria-setsize", String(setsize));
  }
}

/**
 * Whether the item has that value. One of the two can be a number, and the other its text.
 *
 * @internal
 */
export function _hasValue(item: HeadlessTreeItem, value: string): boolean {
  return String(item.value) === String(value);
}

/**
 * Utility: collects all visible (non-hidden by collapsed ancestors) tree items
 * in DOM order within a container.
 */
export function _getVisibleTreeItems(container: HTMLElement): HeadlessTreeItem[] {
  const result: HeadlessTreeItem[] = [];

  function walk(node: Element) {
    for (const child of Array.from(node.children)) {
      if (child.tagName.toLowerCase() === "hp-tree-item") {
        const item = child as HeadlessTreeItem;
        result.push(item);
        // Only recurse into the group if the parent item is expanded
        const group = item.querySelector(":scope > hp-tree-group");
        if (group && item.expanded) {
          walk(group);
        }
      } else if (child.tagName.toLowerCase() === "hp-tree-group") {
        // Direct group child (shouldn't happen outside tree-item, but be safe)
        walk(child);
      }
    }
  }

  walk(container);
  return result;
}
