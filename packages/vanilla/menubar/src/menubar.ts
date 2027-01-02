import {
  HeadlessElement,
  Parts,
  Typeahead,
  customElement,
  ownParts,
} from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import type { HeadlessMenubarContent, HeadlessMenubarMenu } from "./menubar-menu.js";
import type { HeadlessMenubarSub, HeadlessMenubarSubContent } from "./menubar-sub.js";
import type { MenubarValueChangeDetail } from "./types.js";

type MenubarPanel = HeadlessMenubarContent | HeadlessMenubarSubContent;

const isEnabled = (menu: HeadlessMenubarMenu) =>
  menu.trigger !== null && menu.trigger.getAttribute("aria-disabled") !== "true";
const isUsable = (menu: HeadlessMenubarMenu) =>
  isEnabled(menu) && (menu.trigger?.checkVisibility?.({ checkVisibilityCSS: true }) ?? true);

/**
 * Row of menus following the WAI-ARIA menubar pattern. It handles the triggers and decides which
 * menu is open; each panel has a `MenuController` for everything inside it.
 *
 * @element hp-menubar
 *
 * @fires hp-value-change - The user opened, switched or closed a menu; detail: { value }
 */
@customElement("hp-menubar")
export class HeadlessMenubar extends HeadlessElement {
  private _value = "";
  private _disabled = false;
  private _lastFocused: HeadlessMenubarMenu | null = null;
  private _typeahead = new Typeahead();
  /** What last had focus while a menu was open, and the panels around it, inner ones first. */
  private _focusPath: { element: Element; panels: MenubarPanel[] } | null = null;
  private _parts = new Parts({
    root: this,
    names: ["menu", "trigger", "content", "sub", "sub-trigger", "sub-content"].map(
      (name) => `hp-menubar-${name}`,
    ),
    onChange: () => this.refresh(),
  });
  private _observer = new MutationObserver((records) => this._recoverFocus(records));

  /** The open menu, or `""` when all are closed. */
  @property({ type: String })
  get value(): string {
    return this._value;
  }
  set value(value: string | null) {
    this._value = String(value ?? "");
    this._syncOpen();
  }

  /** Keeps the user from opening menus, and closes the open one. Setting `value` still works. */
  @property({ type: Boolean })
  get disabled(): boolean {
    return this._disabled;
  }
  set disabled(value: boolean) {
    const closes = Boolean(value) && !this._disabled && this._openMenu?.content?.controller?.isOpen;
    this._disabled = Boolean(value);
    this.refresh();
    if (closes) this._change("");
  }

  connectedCallback() {
    super.connectedCallback();
    const options = { signal: this.signal };
    this.addEventListener("click", this._handleClick, options);
    this.addEventListener("keydown", this._handleKeyDown, options);
    this.addEventListener("focusin", this._handleFocusIn, options);
    this.addEventListener("focusout", this._handleFocusOut, options);
    this.addEventListener("pointermove", this._handlePointerMove, options);
    document.addEventListener("keydown", this._handleTab, { ...options, capture: true });
    this._observer.observe(this, { childList: true, subtree: true });
    this._parts.connect();
    this.refresh();
    requestAnimationFrame(() => this.refresh());
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._parts.disconnect();
    this._observer.disconnect();
    this._typeahead.reset();
  }

  /** @internal A part was added, removed or changed. */
  refresh() {
    if (!this.isConnected) return;
    this.setAttribute("data-hp-component", "menubar");
    this.setAttribute("role", "menubar");
    // Markup that the page inserts is upgraded from the outside in: its parts would have to wait.
    customElements.upgrade(this);
    // Parts that are not upgraded yet refresh the menubar once they are.
    const subs = this._subs;
    // All of them before any other takes a trigger that has moved to it.
    for (const content of ownParts<HeadlessMenubarContent>(this, "hp-menubar-content")) {
      content.release?.();
    }
    for (const sub of subs) sub.release?.();
    for (const menu of this._menus) menu.refresh();
    for (const sub of subs) sub.refresh?.();
    this._syncOpen();
    this._syncTabStop();
  }

  /** @internal A panel closed, by itself or because `value` changed. */
  panelClosed(content: HeadlessMenubarContent) {
    if (this._openMenu?.content === content) this._change("");
  }

  /** @internal Pressing or focusing another trigger must not dismiss the menu: a click switches. */
  hasEnabledTrigger(target: Node): boolean {
    const menu = this._menuOfTrigger(target);
    return menu !== undefined && isEnabled(menu);
  }

  /** @internal The user left a panel with an arrow key. */
  openAdjacent(content: HeadlessMenubarContent, direction: "previous" | "next") {
    const menu = this._menus.find((candidate) => candidate.content === content);
    if (!menu) return;
    const adjacent = this._adjacentTo(menu, direction);
    if (adjacent !== menu) this._enter(adjacent, "first");
  }

  private get _menus(): HeadlessMenubarMenu[] {
    const menus = ownParts<HeadlessMenubarMenu>(this, "hp-menubar-menu");
    // One that is not upgraded yet has no API; it refreshes the menubar once it is.
    return menus.filter((menu) => "trigger" in menu);
  }

  /** Outer ones first, because nested ones need their controllers. */
  private get _subs(): HeadlessMenubarSub[] {
    return ownParts<HeadlessMenubarSub>(this, "hp-menubar-sub");
  }

  private get _openMenu(): HeadlessMenubarMenu | undefined {
    return this._value ? this._menus.find((menu) => menu.value === this._value) : undefined;
  }

  private _menuOfTrigger(target: EventTarget | null): HeadlessMenubarMenu | undefined {
    const trigger = target instanceof Element && target.closest("hp-menubar-trigger");
    return trigger ? this._menus.find((menu) => menu.trigger === trigger) : undefined;
  }

  private _adjacentTo(
    menu: HeadlessMenubarMenu,
    direction: "previous" | "next",
  ): HeadlessMenubarMenu {
    const menus = this._menus.filter((candidate) => candidate === menu || isUsable(candidate));
    const index = menus.indexOf(menu) + (direction === "next" ? 1 : -1);
    return menus.at(index % menus.length)!;
  }

  // User actions

  /**
   * Every user action goes through here. The panels follow `value` before focus moves, because a
   * panel that loses focus while it is current counts as dismissed.
   */
  private _change(value: string, moveFocus?: () => void) {
    const changed = value !== this._value;
    this._value = value;
    this._syncOpen();
    moveFocus?.();
    if (!changed) return;
    const detail: MenubarValueChangeDetail = { value };
    this.emit("value-change", detail);
  }

  /** Opens a menu and focuses one of its items. */
  private _enter(menu: HeadlessMenubarMenu, item: "first" | "last") {
    this._typeahead.reset();
    this._change(menu.value, () => {
      // The trigger becomes the tab stop, and keeps focus if the panel has no items.
      menu.trigger?.focus();
      menu.content?.controller?.open(item);
    });
  }

  /** Focuses a trigger. If a menu was open, the one of that trigger is open afterwards. */
  private _moveTo(menu: HeadlessMenubarMenu, options?: FocusOptions) {
    const moveFocus = () => menu.trigger?.focus(options);
    if (this._openMenu) this._change(menu.value, moveFocus);
    else moveFocus();
  }

  private _handleClick = (event: MouseEvent) => {
    const menu = this._menuOfTrigger(event.target);
    if (!menu || !isEnabled(menu)) return;
    const value = menu === this._openMenu ? "" : menu.value;
    // Assistive technology clicks without focusing.
    this._change(value, () => menu.trigger?.focus());
  };

  private _handlePointerMove = (event: PointerEvent) => {
    // A tap would switch here and close the menu again with its click.
    if (event.pointerType === "touch") return;
    const menu = this._menuOfTrigger(event.target);
    const openMenu = this._openMenu;
    if (menu && openMenu && menu !== openMenu && isEnabled(menu)) {
      this._moveTo(menu, { preventScroll: true });
    }
  };

  private _handleFocusIn = (event: FocusEvent) => {
    this._rememberFocus(event.target as Element);
    const menu = this._menuOfTrigger(event.target);
    if (!menu || !isEnabled(menu)) return;
    this._lastFocused = menu;
    this._syncTabStop();
  };

  /**
   * A native dialog returns focus by itself when it closes, without calling `focus()`. Focus that
   * left an open menu for the dialog was on an item, which is hidden by then and cannot take it.
   */
  private _handleFocusOut = ({ relatedTarget }: FocusEvent) => {
    const menu = this._openMenu;
    if (!menu || !(relatedTarget instanceof Element)) return;
    const dialog = relatedTarget.closest("dialog");
    if (!dialog || dialog.contains(this)) return;

    // Whether focus last left the dialog while it was open: the user or code moved it elsewhere.
    let leftWhileOpen = false;
    const trackFocus = (event: FocusEvent) => {
      leftWhileOpen = dialog.open && !dialog.contains(event.relatedTarget as Node | null);
    };
    const returnFocus = () => {
      // The event of a dialog that opened again at once: the close that counts comes later.
      if (dialog.open) return;
      dialog.removeEventListener("focusout", trackFocus);
      dialog.removeEventListener("close", returnFocus);
      // Focus that the browser could not return is still in the closed dialog, or nowhere.
      const active = document.activeElement ?? document.body;
      const isLost = dialog.contains(active) || (active === document.body && !leftWhileOpen);
      if (isLost) menu.trigger?.focus({ preventScroll: true });
    };
    const options = { signal: this.signal };
    dialog.addEventListener("focusout", trackFocus, options);
    dialog.addEventListener("close", returnFocus, options);
  };

  private _handleKeyDown = (event: KeyboardEvent) => {
    const menu = this._menuOfTrigger(event.target);
    if (!menu || event.ctrlKey || event.metaKey) return;

    if (event.key === "Tab") {
      // The browser moves focus, so the event must stay untouched. In Safari it does with Option.
      if (this._openMenu) this._change("");
    } else if (!event.altKey && this._runKey(event, menu)) {
      event.preventDefault();
      event.stopPropagation();
    }
  };

  /** Returns whether the menubar uses the key. */
  private _runKey({ key, repeat }: KeyboardEvent, menu: HeadlessMenubarMenu): boolean {
    if ([...key].length === 1 && (key !== " " || this._typeahead.isSearching)) {
      this._search(key, menu);
      return true;
    }

    const usable = this._menus.filter(isUsable);
    switch (key) {
      case "ArrowLeft":
      case "ArrowRight": {
        this._typeahead.reset(); // otherwise Space right after moving would be search text
        const forward = (key === "ArrowRight") !== (getComputedStyle(this).direction === "rtl");
        this._moveTo(this._adjacentTo(menu, forward ? "next" : "previous"));
        return true;
      }
      case "Home":
      case "End": {
        this._typeahead.reset();
        const target = usable.at(key === "Home" ? 0 : -1);
        if (target) this._moveTo(target);
        return true;
      }
      case "ArrowDown":
      case "ArrowUp":
      case "Enter":
      case " ":
        if (!isEnabled(menu)) return false;
        // Holding the key that activated an item must not open the menu again.
        if (repeat && (key === "Enter" || key === " ")) return true;
        this._enter(menu, key === "ArrowUp" ? "last" : "first");
        return true;
    }
    return false;
  }

  private _search(key: string, current: HeadlessMenubarMenu) {
    const usable = this._menus.filter(isUsable);
    const triggers = usable.map((menu) => menu.trigger!);
    const match = this._typeahead.search(key, triggers, current.trigger);
    const menu = usable.find(({ trigger }) => trigger === match);
    if (menu) this._moveTo(menu);
  }

  /** Changes that nothing reports, such as hiding a trigger, are caught before focus moves. */
  private _handleTab = (event: KeyboardEvent) => {
    if (event.key === "Tab") this._syncTabStop();
  };

  // Focus of removed items

  private _rememberFocus(element: Element) {
    const panels: MenubarPanel[] = [];
    let panel = element.closest<MenubarPanel>('[role="menu"]');
    while (panel && this.contains(panel)) {
      panels.push(panel);
      panel = panel.parentElement!.closest<MenubarPanel>('[role="menu"]');
    }
    this._focusPath = { element, panels };
  }

  /** Removing the focused item leaves focus nowhere, and the keyboard would stop working. */
  private _recoverFocus(records: MutationRecord[]) {
    if (!this._focusPath || (document.activeElement ?? document.body) !== document.body) return;
    // From a frame without focus, this would take focus from the page the user is working in.
    if (window.parent !== window && !document.hasFocus()) return;
    const { element, panels } = this._focusPath;
    const removed = records.flatMap((record) => [...record.removedNodes]);
    if (!removed.some((node) => node.contains(element))) return;
    panels
      .find((panel) => this.contains(panel) && panel.controller?.isOpen)
      ?.focus({ preventScroll: true });
  }

  // State

  private _syncOpen() {
    const openMenu = this._openMenu;
    if (!openMenu) this._focusPath = null;
    const { activeElement } = this.getRootNode() as Document | ShadowRoot;
    let abandoned: HeadlessMenubarMenu | undefined;
    for (const menu of this._menus) {
      if (menu === openMenu) continue;
      const { content } = menu;
      // Activating an item moves focus to the trigger before the events that may run this.
      const holdsFocus = content?.contains(activeElement) || menu.trigger === activeElement;
      if (content?.controller?.isOpen && holdsFocus) abandoned = menu;
      content?.controller?.close();
    }
    openMenu?.content?.controller?.open();
    // Only now is it known which submenus are inside an open menu.
    this._subs.forEach((sub) => sub.syncOpen?.());
    // Focus must not stay in a hidden panel, or the keyboard stops working. On the trigger of a
    // menu that closed, the keys would not act on the menu that opened.
    if (abandoned) (openMenu ?? abandoned).trigger?.focus({ preventScroll: true });
  }

  /** The last focused trigger if possible, otherwise the first one that can take it. */
  private _syncTabStop() {
    const enabled = this._menus.filter(isEnabled);
    const visible = enabled.filter(isUsable);
    // A menubar that is hidden as a whole keeps its tab stop for when it is shown.
    const candidates = visible.length > 0 ? visible : enabled;
    const stop = candidates.find((menu) => menu === this._lastFocused) ?? candidates[0];
    for (const menu of this._menus) {
      menu.trigger?.setAttribute("tabindex", menu === stop ? "0" : "-1");
    }
  }
}
