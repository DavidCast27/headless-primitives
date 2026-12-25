/**
 * Headless Tag Group Primitive
 *
 * A grid of tags with a single tab stop and optional removal. The component
 * never removes a tag: it emits "hp-remove" and the consumer updates the DOM,
 * so that frameworks keep ownership of their nodes.
 */
import { HeadlessElement, RovingTabindex, customElement } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import type { TagRemoveEvent } from "./types.js";

/** Holds the row name this element generated. It lives in the DOM so that clones carry it. */
const OWN_LABEL_ATTR = "data-hp-label";
/** Marks a tabindex that the group added itself. */
const OWN_TABINDEX_ATTR = "data-hp-tabindex";

/** Content that never contributes to the name of a tag. */
const UNNAMED =
  'hp-tag-dismiss, hp-tag-group, [aria-hidden="true"], [hidden], desc, metadata, script, style';

const EDITABLE = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])';

const NAVIGATION_KEYS = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"];

/** Elements whose alternative text browsers set apart from the text around it. */
const REPLACED = "img, svg";

/**
 * Text that content contributes to a name, after what browsers compute: hidden
 * content is skipped, and whatever is not laid out inline is set apart by
 * spaces. Generated content, text transforms and aria-labelledby are not read.
 */
function contentName(node: Element, visible: boolean, skipInvisible: boolean): string {
  if (node.matches(UNNAMED)) return "";
  if (node.localName === "br") return " ";
  const style = getComputedStyle(node);
  if (style.display === "none") return "";
  // Computed visibility is inherited, and a descendant can turn it back on
  if (skipInvisible) visible = style.visibility !== "hidden";
  const alternative = visible && (node.getAttribute("aria-label") || node.getAttribute("alt"));
  const text = alternative || childrenName(node, visible, skipInvisible);
  const inline = ["", "inline", "contents"].includes(style.display);
  return inline && !alternative && !node.matches(REPLACED) ? text : ` ${text} `;
}

function childrenName(node: Element, visible: boolean, skipInvisible: boolean): string {
  return Array.from(node.childNodes, (child) => {
    if (child instanceof Element) return contentName(child, visible, skipInvisible);
    return visible && child instanceof Text ? child.data : "";
  }).join("");
}

/** Writes only on change, so that the group's observer settles. */
function setAttr(el: Element, name: string, value: string | null) {
  if (value === null) el.removeAttribute(name);
  else if (el.getAttribute(name) !== value) el.setAttribute(name, value);
}

const isShown = (el: Element) =>
  !el.closest("[hidden], [inert]") && (el.checkVisibility?.({ checkVisibilityCSS: true }) ?? true);

/** True when no element holds the focus, as after the focused one leaves the DOM. */
function isFocusLost() {
  let active = document.activeElement;
  while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
  return (
    !active ||
    !active.isConnected ||
    active === document.body ||
    active === document.documentElement
  );
}

/** The focused tag and the list around it, as they were before any removal. */
interface FocusRecord {
  tag: HeadlessTag;
  index: number;
  entries: { tag: HeadlessTag; value: string }[];
}

@customElement("hp-tag-group")
export class HeadlessTagGroup extends HeadlessElement {
  private _disabled = false;
  private _focused: FocusRecord | null = null;
  private _lastUsed: HeadlessTag | null = null;
  private _batching = false;
  private _observer = new MutationObserver((records) => this._handleMutations(records));
  private _roving = new RovingTabindex([], () => {});

  @property({ type: Boolean, reflect: true })
  get disabled(): boolean {
    return this._disabled;
  }
  set disabled(value: boolean) {
    this._disabled = value;
    this._sync();
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "tag-group");
    const { signal } = this;
    this.addEventListener("keydown", this._handleKeyDown, { signal });
    this.addEventListener("focusin", this._handleFocusIn, { signal });
    this.addEventListener("focusout", this._handleFocusOut, { signal });
    // Changes outside the group (an ancestor, a stylesheet) are not observed, so
    // check again right before the browser moves focus.
    document.addEventListener("keydown", this._handleTab, { capture: true, signal });
    this._observer.observe(this, {
      attributes: true,
      childList: true,
      characterData: true,
      subtree: true,
    });
    this._sync();
    requestAnimationFrame(() => this._sync());
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._observer.disconnect();
    this._focused = null;
  }

  /**
   * @internal Called by the tags when they connect or change. Syncs at once, but
   * only once per task, so that changing many tags does not walk the list for
   * each. The observer covers the later changes: each one writes an attribute.
   */
  _requestSync() {
    if (this._batching) return;
    this._batching = true;
    this._sync();
    queueMicrotask(() => (this._batching = false));
  }

  /** @internal */
  _sync() {
    if (!this.isConnected) return;

    const tags = this._tags;
    for (const tag of tags) tag._syncTag?.();
    setAttr(this, "role", tags.length > 0 ? "grid" : "group");
    setAttr(this, "aria-disabled", this._disabled ? "true" : null);
    this._syncTabStop();

    const focused = this._focused?.tag;
    if (focused && this._owns(focused)) this._record(focused);
  }

  /** Tags of this group, without those of nested groups. */
  private get _tags() {
    return Array.from(this.querySelectorAll<HeadlessTag>("hp-tag")).filter((tag) =>
      this._owns(tag),
    );
  }

  private _owns(el: Element) {
    return el.isConnected && el.parentElement?.closest("hp-tag-group") === this;
  }

  /** The tag of this group that contains the target, even through a nested group. */
  private _ownTag(target: EventTarget | null) {
    let tag = (target as Element).closest<HeadlessTag>("hp-tag");
    while (tag && !this._owns(tag)) {
      tag = tag.parentElement?.closest<HeadlessTag>("hp-tag") ?? null;
    }
    return tag;
  }

  private get _usableTags() {
    if (this._disabled) return [];
    return this._tags.filter((tag) => !tag.disabled);
  }

  private _syncTabStop() {
    const usable = this._usableTags;
    const shown = usable.filter(isShown);
    // In a hidden group, keep a stop for when it is shown
    const candidates = shown.length > 0 ? shown : usable;
    const { activeElement } = this.getRootNode() as Document | ShadowRoot;
    const stop =
      candidates.find((tag) => tag.contains(activeElement)) ??
      candidates.find((tag) => tag === this._lastUsed) ??
      candidates[0];

    for (const tag of this._tags) setAttr(tag, "tabindex", tag === stop ? "0" : "-1");

    // Without a tag that can take the focus, the group has to be able to
    if (shown.length === 0) {
      if (this.hasAttribute("tabindex")) return;
      this.setAttribute("tabindex", "-1");
      this.setAttribute(OWN_TABINDEX_ATTR, "");
    } else if (this.hasAttribute(OWN_TABINDEX_ATTR) && activeElement !== this) {
      this.removeAttribute("tabindex");
      this.removeAttribute(OWN_TABINDEX_ATTR);
    }
  }

  private _record(tag: HeadlessTag) {
    const tags = this._tags;
    this._focused = {
      tag,
      index: tags.indexOf(tag),
      entries: tags.map((item) => ({ tag: item, value: item.value })),
    };
  }

  private _handleFocusIn = (event: FocusEvent) => {
    const tag = this._ownTag(event.target);
    if (!tag) {
      this._focused = null;
      return;
    }
    this._lastUsed = tag;
    this._record(tag);
    this._syncTabStop();
  };

  private _handleFocusOut = (event: FocusEvent) => {
    const record = this._focused;
    if (!record) return;

    const next = event.relatedTarget as Node | null;
    if (next) {
      if (!record.tag.contains(next)) this._focused = null;
      return;
    }
    // Without a next element it is either a blur, which must be forgotten, or a
    // browser blurring a node it is removing or moving. The observer runs before
    // this timer, and a tag that was removed is not connected anymore.
    setTimeout(() => {
      const { tag } = this._focused ?? {};
      if (!tag?.isConnected) return;
      const { activeElement } = tag.getRootNode() as Document | ShadowRoot;
      if (!tag.contains(activeElement)) this._focused = null;
    });
  };

  private _handleMutations(records: MutationRecord[]) {
    this._sync();

    const record = this._focused;
    if (!record) return;

    if (this._owns(record.tag)) {
      // Moving a focused node blurs it; that is not a removal
      const moved = records.some(({ removedNodes }) =>
        Array.from(removedNodes).some((node) => node.contains(record.tag)),
      );
      if (moved && isFocusLost()) record.tag.focus();
      return;
    }

    this._focused = null;
    if (isFocusLost()) (this._successor(record) ?? this).focus();
  }

  /**
   * Where the focus goes when the focused tag leaves: the same value if the list
   * was rendered again, else the next usable tag, else the previous one.
   */
  private _successor({ tag, index, entries }: FocusRecord) {
    const usable = this._usableTags.filter(isShown);
    const nodes = new Set(usable);
    // In reverse, so that the first tag with a value wins
    const values = new Map(usable.map((item) => [item.value, item] as const).reverse());
    values.delete("");
    const match = (entry: FocusRecord["entries"][number]) =>
      nodes.has(entry.tag) ? entry.tag : values.get(entry.value);

    const neighbours = [...entries.slice(index + 1), ...entries.slice(0, index).reverse()];
    for (const entry of [{ tag, value: entries[index].value }, ...neighbours]) {
      const found = match(entry);
      if (found) return found;
    }
    // Every node and value changed: stay at the same position
    return usable[Math.min(index, usable.length - 1)];
  }

  private _handleKeyDown = (event: KeyboardEvent) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;

    const target = event.target as HTMLElement;
    // A nested group handles its own keys
    if (target.closest("hp-tag-group") !== this) return;
    // From the element typed in, even in a shadow root, up to the group: an editor
    // around the group does not count
    const path = event.composedPath();
    const inside = path.slice(0, path.indexOf(this));
    if (inside.some((node) => node instanceof Element && node.matches(EDITABLE))) return;
    const current = this._ownTag(target);
    if (!current) return;

    if (event.key === "Delete" || event.key === "Backspace") {
      if (current._requestRemove()) event.preventDefault();
      return;
    }

    if (this._disabled || !NAVIGATION_KEYS.includes(event.key)) return;
    // Arrows start from the current tag, even if it became unusable
    const fromCurrent = event.key.startsWith("Arrow");
    const tags = this._tags.filter(
      (tag) => (fromCurrent && tag === current) || (!tag.disabled && isShown(tag)),
    );
    if (tags.length === 0) return;
    this._roving.updateElements(tags);
    this._roving.handleKeyDown(event, current);
  };

  private _handleTab = (event: KeyboardEvent) => {
    if (event.key === "Tab") this._syncTabStop();
  };
}

@customElement("hp-tag")
export class HeadlessTag extends HeadlessElement {
  private _value = "";
  private _disabled = false;
  private _removable = false;

  @property({ type: String, reflect: true, useDefault: true })
  get value(): string {
    return this._value;
  }
  set value(value: string | null | undefined) {
    this._value = value ?? "";
    this._update();
  }

  @property({ type: Boolean, reflect: true })
  get disabled(): boolean {
    return this._disabled;
  }
  set disabled(value: boolean) {
    this._disabled = value;
    this._update();
  }

  @property({ type: Boolean, reflect: true })
  get removable(): boolean {
    return this._removable;
  }
  set removable(value: boolean) {
    this._removable = value;
    this._update();
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "tag");
    this._update();
    // Only its own state: the group has a frame of its own
    requestAnimationFrame(() => this._syncTag());
  }

  private get _group() {
    return this.parentElement?.closest<HeadlessTagGroup>("hp-tag-group");
  }

  /** Own state or the group's, which never overwrites it. */
  private get _isDisabled() {
    return this._disabled || Boolean(this._group?.disabled);
  }

  private _update() {
    if (!this.isConnected) return;
    this._syncTag();
    this._group?._requestSync?.();
  }

  /** @internal Also called by the group and by the parts of the tag. */
  _syncTag() {
    const disabled = this._isDisabled;
    setAttr(this, "role", "row");
    setAttr(this, "aria-disabled", disabled ? "true" : null);
    setAttr(this, "data-disabled", disabled ? "" : null);
    setAttr(this, "data-removable", this._removable ? "" : null);
    this._syncLabel();

    for (const button of this.querySelectorAll("hp-tag-dismiss")) {
      if (button.closest("hp-tag") !== this) continue;
      setAttr(button, "data-state", this._removable ? "open" : "closed");
      setAttr(button, "aria-disabled", disabled ? "true" : null);
    }
  }

  /** Names the row after its text, unless the author names it. */
  private _syncLabel() {
    const label = this.getAttribute("aria-label");
    const own = this.getAttribute(OWN_LABEL_ATTR);
    const labelledBy = this.hasAttribute("aria-labelledby");

    if (labelledBy || (label !== null && label !== own)) {
      if (label !== null && label === own) this.removeAttribute("aria-label");
      this.removeAttribute(OWN_LABEL_ATTR);
      return;
    }
    // A tag that is invisible as a whole is still named after its content
    const skipInvisible = getComputedStyle(this).visibility !== "hidden";
    const text = childrenName(this, true, skipInvisible).replace(/\s+/g, " ").trim();
    setAttr(this, "aria-label", text || null);
    setAttr(this, OWN_LABEL_ATTR, text || null);
  }

  /** @internal Emits "hp-remove" if the tag can be removed. */
  _requestRemove() {
    if (!this._removable || this._isDisabled) return false;
    this.emit("remove", { value: this._value } satisfies TagRemoveEvent);
    return true;
  }
}

@customElement("hp-tag-content")
export class HeadlessTagContent extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "tag-content");
    this.setAttribute("role", "gridcell");
  }
}

@customElement("hp-tag-dismiss")
export class HeadlessTagDismiss extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "tag-dismiss");
    this.setAttribute("role", "button");
    // Out of the tab sequence: the keyboard removes with Delete or Backspace
    this.setAttribute("tabindex", "-1");
    this.addEventListener("click", this._handleClick, { signal: this.signal });
    this.addEventListener("keydown", this._handleKeyDown, { signal: this.signal });
    this.closest<HeadlessTag>("hp-tag")?._syncTag?.();
  }

  private _handleClick = () => {
    const tag = this.closest<HeadlessTag>("hp-tag");
    if (!tag?.removable || tag.hasAttribute("data-disabled")) return;
    // As with the keyboard, the tag holds the focus when it is asked to leave.
    // Browsers and screen readers differ on whether a click moves it.
    tag.focus();
    tag._requestRemove();
  };

  private _handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      this.click();
    }
  };
}
