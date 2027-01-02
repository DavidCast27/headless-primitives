import { canTakeFocus } from "./focusable.js";
import { isComposing, isRtl } from "./keyboard.js";
import { Typeahead } from "./menu-controller.js";

export interface ListOptions {
  /** The list element: its direction is read, and `inert` and `hidden` count only inside it. */
  root: HTMLElement;
  /**
   * The items in their order, also the ones that cannot be used. Not the ones of a list inside
   * this one.
   */
  items(): HTMLElement[];
  /** The arrows that move. With `"both"`, all four do. */
  orientation(): "horizontal" | "vertical" | "both";
  /** Whether the last item leads to the first one, and back. It does by default. */
  wrap?(): boolean;
  /** Whether the user can type the start of an item to go to it. */
  typeahead?: boolean;
  /**
   * The items that the user cannot use, apart from the ones that the browser does not let take the
   * focus. By default, the ones with `disabled` or `aria-disabled="true"`. A list that lets the
   * user reach some of these says which ones it does not.
   */
  isDisabled?(item: HTMLElement): boolean;
  /**
   * Whether it also moves with a key that something inside has already used. Only for a list whose
   * items can belong to another one that moves too, as a toolbar with groups.
   */
  sharesKeys?: boolean;
}

/** The ones that use no arrow. */
const BUTTON_INPUTS = ["button", "checkbox", "color", "file", "image", "reset", "submit"]
  .map((type) => `:not([type="${type}" i])`)
  .join("");

/** What needs the keys of a list for itself. */
const KEEPS_KEYS = `input${BUTTON_INPUTS}, textarea, select, [contenteditable]:not([contenteditable="false" i])`;

/**
 * Says which item of a list a key leads to. It moves nothing: the component selects the item,
 * focuses it with `ListFocus` or names it with `aria-activedescendant`.
 *
 * An item that the user cannot use is never the answer, and does not stop the way to the others.
 */
export class ListNavigation {
  private readonly _list: ListOptions;
  private readonly _typeahead = new Typeahead();

  constructor(list: ListOptions) {
    this._list = list;
  }

  /**
   * The item that the key leads to from `current`, which can be `current` itself if there is no
   * other. Without a current item, the arrows start at one of the ends: a list whose items take the
   * focus has to leave out first the keys that come from outside them.
   *
   * - `undefined`: the key is not for the list. Leave it alone.
   * - `null`: it is for the list, but there is nowhere to go. Cancel it, as when there is an item.
   *
   * With `typeahead`, call it before you handle Space, which can be part of the text.
   */
  next(event: KeyboardEvent, current: HTMLElement | null): HTMLElement | null | undefined {
    if (event.defaultPrevented && !this._list.sharesKeys) return undefined;
    if (isComposing(event) || event.altKey || event.ctrlKey || event.metaKey) return undefined;
    if (current && this.isForContent(event, current)) return undefined;

    const { key } = event;
    const step = this._stepOf(key);
    if (!step && key !== "Home" && key !== "End") return this._search(key, current);

    // Otherwise Space right after moving would still be part of the text.
    this.reset();
    const items = this._list.items();
    if (key === "Home") return this._find(items, -1, 1);
    if (key === "End") return this._find(items, items.length, -1);
    const index = current ? items.indexOf(current) : -1;
    return this._find(items, index === -1 && step === -1 ? items.length : index, step!);
  }

  /** Whether the user can go to the item: it is not disabled, and it can take the focus. */
  isUsable(item: HTMLElement): boolean {
    return !isItemDisabled(this._list, item) && canTakeFocus(item, this._list.root);
  }

  /**
   * Whether the key is for something inside the item: a field, or a list like this one. `next()`
   * looks at it. Ask it before you handle other keys of an item, such as Delete.
   */
  isForContent(event: KeyboardEvent, item: HTMLElement): boolean {
    const path = event.composedPath();
    return path
      .slice(0, Math.max(path.indexOf(item), 0))
      .some(
        (node) =>
          node instanceof Element &&
          (node.matches(KEEPS_KEYS) || node.localName === this._list.root.localName),
      );
  }

  /** Forgets what the user has typed. Call it when the list closes. */
  reset(): void {
    this._typeahead.reset();
  }

  private _stepOf(key: string): 1 | -1 | undefined {
    const { root, orientation } = this._list;
    const isVertical = key === "ArrowDown" || key === "ArrowUp";
    if (!isVertical && key !== "ArrowRight" && key !== "ArrowLeft") return undefined;
    if (orientation() === (isVertical ? "horizontal" : "vertical")) return undefined;
    const isForward = isVertical ? key === "ArrowDown" : (key === "ArrowRight") !== isRtl(root);
    return isForward ? 1 : -1;
  }

  /** The first one that can be used after the place `from`, which can be just outside the list. */
  private _find(items: HTMLElement[], from: number, step: 1 | -1): HTMLElement | null {
    const { length } = items;
    const wraps = this._list.wrap?.() ?? true;
    for (let moved = 1; moved <= length; moved++) {
      const index = from + step * moved;
      const isInside = index >= 0 && index < length;
      if (!isInside && !wraps) return null;
      const item = items[(index + length) % length];
      if (this.isUsable(item)) return item;
    }
    return null;
  }

  private _search(key: string, current: HTMLElement | null) {
    if (!this._list.typeahead || [...key].length !== 1) return undefined;
    if (key === " " && !this._typeahead.isSearching) return undefined;
    const usable = this._list.items().filter((item) => this.isUsable(item));
    return this._typeahead.search(key, usable, current);
  }
}

/** @internal Shared with `ListFocus`. */
export function isItemDisabled({ isDisabled }: ListOptions, item: HTMLElement): boolean {
  if (isDisabled) return isDisabled(item);
  // The property of an element of ours is ahead of its attribute.
  const { disabled = item.hasAttribute("disabled") } = item as { disabled?: boolean };
  return disabled || item.getAttribute("aria-disabled") === "true";
}
