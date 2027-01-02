import {
  HeadlessElement,
  canTakeFocus,
  customElement,
  isRtl,
  mirrorAttribute,
  reportPart,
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
    // The browser upgrades the tree after its items.
    this._getTree()?._syncToggled?.(this);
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
    reportPart(this);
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

    if (e.key === "Enter" || e.key === " ") {
      // The click that a control inside the item makes with them gets here too
      if (e.target !== this) return;
      e.preventDefault();
      if (!this.disabled) this._activate();
      return;
    }

    // Something inside the item has used the key, or the browser has its own use for it
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    const tree = this._getTree();
    if (tree?._navigation.isForContent(e, this)) return;
    // The focus can be on a disabled item, so the keys that move work there too
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      if ((e.key === "ArrowRight") !== isRtl(tree ?? this)) this._goIn();
      else this._goOut();
      return;
    }
    tree?._handleMoveKey(e);
  };

  /** Opens the item, or goes to its first child. */
  private _goIn() {
    const group = this.getGroup();
    if (this._expanded) {
      const children = Array.from(group?.children ?? []);
      const isChild = (child: Element) => child instanceof HeadlessTreeItem && canTakeFocus(child);
      (children.find(isChild) as HeadlessTreeItem | undefined)?.focus();
    } else if (group && !this.disabled) {
      this.expanded = true;
      this.emit("expand", { value: this.value, item: this });
    }
  }

  /** Closes the item, or goes to its parent. */
  private _goOut() {
    if (this.isExpandable() && this._expanded && !this.disabled) {
      this.expanded = false;
      this.emit("collapse", { value: this.value, item: this });
    } else {
      this.getParentItem()?.focus();
    }
  }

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

  private _getTree(): HeadlessTree | null {
    return this.closest<HeadlessTree>("hp-tree");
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

  /**
   * Writes only a change. Each item asks for its own frame to sync, and the browser tells the
   * observer of the tree after each one: with the focus in the tree, a thousand items that arrive
   * would make it go through all of them a thousand times.
   */
  private _write(name: string, value: string) {
    if (this.getAttribute(name) !== value) this.setAttribute(name, value);
  }

  private _sync() {
    const expandable = this.isExpandable();

    if (expandable) {
      this._write("aria-expanded", String(this._expanded));
      this._write("data-state", this._expanded ? "open" : "closed");
    } else {
      this.removeAttribute("aria-expanded");
      this._write("data-state", "leaf");
    }

    this._write("aria-selected", String(this.selected));
    this._write("aria-disabled", String(this.disabled));
  }

  /**
   * The tree calls it when its items or groups change. APG: expose hierarchy/position for screen
   * readers.
   *
   * @internal
   */
  _syncPlace(posinset: number, setsize: number) {
    this._sync();
    this._write("aria-level", String(this._computeDepth()));
    this._write("aria-posinset", String(posinset));
    this._write("aria-setsize", String(setsize));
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
        const group = item.expanded && item.querySelector(":scope > hp-tree-group");
        if (group) walk(group);
      } else if (child.tagName.toLowerCase() === "hp-tree-group") {
        // Direct group child (shouldn't happen outside tree-item, but be safe)
        walk(child);
      }
    }
  }

  walk(container);
  return result;
}
