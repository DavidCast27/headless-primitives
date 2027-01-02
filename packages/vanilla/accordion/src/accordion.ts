import {
  HeadlessElement,
  customElement,
  mirrorAttribute,
  removeFalse,
  syncTriggerTabindex,
  toBoolean,
} from "@headless-primitives/utils";
import { property } from "lit/decorators.js";

// The outer accordion also disables the items of the ones nested in it.
function isInDisabledAccordion(item: Element): boolean {
  let accordion = item.parentElement?.closest<HeadlessAccordion>("hp-accordion");
  while (accordion) {
    // Before the upgrade there is only the attribute.
    if (accordion.disabled ?? accordion.hasAttribute("disabled")) return true;
    accordion = accordion.parentElement?.closest<HeadlessAccordion>("hp-accordion");
  }
  return false;
}

// On a trigger while its `aria-disabled` is the one written for an open panel that cannot be
// collapsed. In the DOM so that a copy of the trigger keeps it, and so that hp-toolbar and
// stylesheets can tell this trigger, which still takes focus, from a disabled one.
const LOCKED_ATTR = "data-hp-locked";

// Whether the user cannot collapse the panel of the item: it is open in single-panel mode.
function isLockedOpen(item: HeadlessAccordionItem | null): boolean {
  const accordion = item?.closest<HeadlessAccordion>("hp-accordion");
  if (!item || !accordion) return false;
  // Before the upgrade there are only the attributes.
  return (
    (accordion.singlePanel ?? accordion.hasAttribute("single-panel")) &&
    (item.open ?? item.hasAttribute("open"))
  );
}

// The container that takes each event that a part emits for it (the hp-trigger-click of a
// trigger for its item, the hp-item-open of an item for its accordion) and the target it
// was found from. `slotted` is set when no container is around the part: it only reaches
// them through a slot.
const eventOwners = new WeakMap<
  Event,
  { target: EventTarget; owner: EventTarget | null; slotted: boolean }
>();

// The items whose connectedCallback has run. An item that is still connecting neither takes
// the single panel nor loses it. Without this, the first of several open items that connect
// together would close the others, which are in the tree by then, while in parsed markup
// the last one does.
const settled = new WeakSet<Element>();

// The items that an accordion closed to keep a single panel, by the hp-item-open that told it.
const closedBy = new WeakMap<Event, HeadlessAccordionItem[]>();

// The nearest element that matches around the node, also from inside the shadow root of a wrapper.
function findAround(node: Node, selector: string): Element | null {
  for (let el: Node | undefined = node; el; el = (el.getRootNode() as ShadowRoot).host) {
    const found = (el as Element).closest?.(selector);
    if (found) return found;
  }
  return null;
}

// These events bubble, so they also arrive from what is nested in the content. A part
// belongs to the nearest container around it in the light DOM; one that has none, to the
// nearest container that it reaches through a slot.
//
// `shared` is for an event that a part of another component emits too: `own` and `foreign`
// are the tags of the two parts, `other` the tag of the container of the foreign one.
//
// Runs in the capture phase, before a listener can replace or move the part, so that every
// container on the path agrees on the owner whenever it handles the event. The first one to
// get here decides. Two kinds of container change the answer: one in a closed shadow root,
// which sees a target that the outer ones cannot, and one that a slotted part reaches after
// another, because it is nearer to it.
function resolveOwner(
  event: Event,
  container: Element,
  shared?: { own: string; foreign: string; other: string },
) {
  const target = event.composedPath()[0];
  const known = eventOwners.get(event);
  if (known?.target === target) {
    if (known.slotted) known.owner = container;
    return;
  }
  const tag = (target as Element).localName;
  // The foreign part emits it for its own container, never for this one.
  if (shared && tag === shared.foreign) {
    eventOwners.set(event, { target, owner: null, slotted: false });
    return;
  }
  // A target that is neither part is the host of a closed shadow root with the part in it,
  // or an event dispatched from code. Its kind cannot be read, so it goes to the nearest
  // container of either component around it, whichever comes first.
  const kinds = shared && tag !== shared.own ? `, ${shared.other}` : "";
  const around = findAround(target as Node, container.localName + kinds);
  const owner = !around ? container : around.localName === container.localName ? around : null;
  eventOwners.set(event, { target, owner, slotted: !around });
}

@customElement("hp-accordion")
export class HeadlessAccordion extends HeadlessElement {
  private _singlePanel = false;
  private _disabled = false;

  @property({ type: Boolean, reflect: true, attribute: "single-panel" })
  get singlePanel(): boolean {
    return this._singlePanel;
  }
  set singlePanel(v: boolean) {
    this._singlePanel = Boolean(v);
    if (!this.isConnected) return;
    const items = this._getOwnItems();
    // Of several open items, the last one stays open.
    const last = this._singlePanel && items.findLast((item) => item.open);
    if (last) this._closeOthers(last);
    for (const item of items) item.syncState?.();
  }

  @property({ type: Boolean, reflect: true })
  get disabled(): boolean {
    return this._disabled;
  }
  set disabled(v: boolean) {
    this._disabled = Boolean(v);
    if (this.hasUpdated) this._updateItems();
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "accordion");
    this.addEventListener("hp-item-open", (event) => resolveOwner(event, this), {
      capture: true,
      signal: this.signal,
    });
    this.addEventListener("hp-item-open", this._handleItemOpen as EventListener, {
      signal: this.signal,
    });
    this.addEventListener("slotchange", () => this._updateItems(), { signal: this.signal });
    requestAnimationFrame(() => this._updateItems());
  }

  // Vue writes the text "false" in an attribute with a dash.
  attributeChangedCallback(name: string, old: string | null, next: string | null) {
    if (name === "single-panel" && removeFalse(this, name)) return;
    super.attributeChangedCallback(name, old, next);
  }

  private _handleItemOpen = (event: CustomEvent) => {
    if (!this.singlePanel) return;
    if (eventOwners.get(event)?.owner !== this) return;
    closedBy.set(event, this._closeOthers(event.target as HeadlessAccordionItem));
  };

  // Closes every open item but that one, as code does: nothing is emitted. Returns the
  // items that it closed.
  private _closeOthers(keep: HeadlessAccordionItem) {
    const closed = this._getOwnItems().filter(
      (item) => item !== keep && settled.has(item) && item.open,
    );
    for (const item of closed) item.open = false;
    return closed;
  }

  private _updateItems() {
    this._getItems().forEach((item) => {
      if (typeof item.setInheritedDisabled === "function") {
        item.setInheritedDisabled(isInDisabledAccordion(item));
      }
    });
  }

  private _getItems() {
    return Array.from(this.querySelectorAll("hp-accordion-item")) as HeadlessAccordionItem[];
  }

  // The items of nested accordions follow their own.
  private _getOwnItems() {
    return this._getItems().filter((item) => item.closest("hp-accordion") === this);
  }

  handleArrowNavigation(event: KeyboardEvent, current: HeadlessAccordionTrigger) {
    // The query also returns the triggers of nested accordions, which have their own keys.
    const triggers = Array.from(
      this.querySelectorAll<HeadlessAccordionTrigger>("hp-accordion-trigger"),
    ).filter((trigger) => trigger.closest("hp-accordion") === this);
    const idx = triggers.indexOf(current);
    let next = idx;
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        next = idx < triggers.length - 1 ? idx + 1 : 0;
        break;
      case "ArrowUp":
        event.preventDefault();
        next = idx > 0 ? idx - 1 : triggers.length - 1;
        break;
      case "Home":
        event.preventDefault();
        next = 0;
        break;
      case "End":
        event.preventDefault();
        next = triggers.length - 1;
        break;
      default:
        return;
    }
    if (next !== idx) triggers[next].focus();
  }
}

@customElement("hp-accordion-item")
export class HeadlessAccordionItem extends HeadlessElement {
  @property({ type: Boolean, reflect: true })
  get open(): boolean {
    return this._open;
  }
  set open(val: boolean) {
    this._setOpen(toBoolean(val));
  }

  @property({ type: Boolean, reflect: true })
  get disabled(): boolean {
    return this._disabled || this._inheritedDisabled;
  }
  // Only the state of the item: what the accordion adds goes through setInheritedDisabled().
  set disabled(val: boolean) {
    this._disabled = Boolean(val);
    if (this.isConnected) this._sync();
  }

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

  private _value = "";
  private _open = false;
  // How many times `open` has changed.
  private _changes = 0;
  private _disabled = false;
  private _inheritedDisabled = false;
  private _triggerId = "";
  private _contentId = "";
  // The trigger that got the generated id.
  private _idTrigger?: HTMLElement;

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "accordion-item");
    this.setInheritedDisabled(isInDisabledAccordion(this));
    // Not for 0, which is a value.
    if (this._value === "") this._value = this.hpId;
    this._triggerId = `hp-accordion-trigger-${this.value}`;
    this._contentId = `hp-accordion-content-${this.value}`;
    // The trigger of a collapsible emits the same event, which is for its collapsible.
    const shared = {
      own: "hp-accordion-trigger",
      foreign: "hp-collapsible-trigger",
      other: "hp-collapsible",
    };
    this.addEventListener("hp-trigger-click", (event) => resolveOwner(event, this, shared), {
      capture: true,
      signal: this.signal,
    });
    this.addEventListener("hp-trigger-click", this._handleTriggerClick as EventListener, {
      signal: this.signal,
    });
    this.addEventListener("slotchange", () => this._sync(), { signal: this.signal });
    this._sync();
    settled.add(this);
    this._takeSinglePanel();
    requestAnimationFrame(() => this._sync());
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    // It connects again with the other items of the tree that it is in by then.
    settled.delete(this);
  }

  attributeChangedCallback(name: string, old: string | null, next: string | null) {
    super.attributeChangedCallback(name, old, next);
    if (name === "open" && (next !== null) !== this._open) {
      // Written again while the attribute was read, which Lit does not reflect.
      this.requestUpdate("open", !this._open);
    }
    if (name === "disabled" && this.disabled && next === null) {
      // Removed by the consumer while the accordion is disabled: reflect it again.
      this.requestUpdate("disabled", false);
    }
    if ((name === "open" || name === "disabled") && old !== next && this.isConnected) {
      this._sync();
    }
  }

  setInheritedDisabled(val: boolean) {
    const old = this.disabled;
    this._inheritedDisabled = val;
    this.requestUpdate("disabled", old);
    if (this.isConnected && this.disabled !== old) this._sync();
  }

  syncState() {
    this._sync();
  }

  // Returns the items that the accordion closed to keep a single panel.
  private _setOpen(val: boolean): HeadlessAccordionItem[] {
    const old = this._open;
    this._open = val;
    if (val !== old) this._changes++;
    this.requestUpdate("open", old);
    if (!this.isConnected) return [];
    this._sync();
    return val && !old ? this._takeSinglePanel() : [];
  }

  // Tells the accordion that the item is open, however it opened: one with a single panel
  // closes the others. Returns the items that it closed.
  private _takeSinglePanel(): HeadlessAccordionItem[] {
    if (!settled.has(this) || !this._open) return [];
    return closedBy.get(this.emit("item-open", { value: this.value })) ?? [];
  }

  // Emits the events of a change that a user action made, when `open` had changed that
  // many times. A listener of an earlier event may have changed it again since: that
  // change has the last word and, like any other from code, it is not announced.
  private _announce(changes: number) {
    const open = this._open;
    const value = this.value;
    if (this._changes === changes) this.emit("change", { open, value });
    if (this._changes === changes) this.emit(open ? "open" : "close", { value });
  }

  private _handleTriggerClick = (event: Event) => {
    if (eventOwners.get(event)?.owner !== this) return;
    if (this.disabled) return;
    const accordion = this.closest("hp-accordion") as HeadlessAccordion | null;
    if (accordion?.hasAttribute("disabled")) return;
    if (isLockedOpen(this)) return;

    // Only here are events emitted, also for the items that the accordion closes: every
    // other change of `open` comes from code. The items that closed come first, and all of
    // them are in their final state before the first event.
    const changed = [...this._setOpen(!this.open), this];
    const changes = changed.map((item) => item._changes);
    changed.forEach((item, i) => item._announce(changes[i]));
  };

  // The parts in an item nested in this one belong to that one, wherever they come in
  // document order.
  private _own(selector: string) {
    return Array.from(this.querySelectorAll<HTMLElement>(selector)).filter(
      (part) => part.closest("hp-accordion-item") === this,
    );
  }

  private _sync() {
    const triggers = this._own("hp-accordion-trigger");
    const content: HTMLElement | undefined = this._own("hp-accordion-content")[0];

    // The first trigger labels the content. The generated id goes to that one only: it is
    // taken back from the trigger that had it, which may belong to another item by now.
    const labelTrigger: HTMLElement | undefined = triggers[0];
    if (labelTrigger && !labelTrigger.id) {
      const last = this._idTrigger;
      if (last !== labelTrigger && last?.id === this._triggerId) last.removeAttribute("id");
      labelTrigger.id = this._triggerId;
      this._idTrigger = labelTrigger;
    }

    // The content keeps an id of the author, and every trigger names the one it has.
    if (content && !content.id) content.id = this._contentId;
    const contentId = content?.id ?? this._contentId;

    for (const trigger of triggers) {
      trigger.setAttribute("aria-expanded", String(this.open));
      trigger.setAttribute("aria-controls", contentId);
    }

    // Added to the own `disabled` of each trigger, which stays as the consumer set it.
    // Every trigger inherited it when it connected; the ones of a nested item are not ours.
    for (const own of this.querySelectorAll<HeadlessAccordionTrigger>("hp-accordion-trigger")) {
      if (own.closest("hp-accordion-item") !== this) continue;
      own.setInheritedDisabled?.(this.disabled);
      own.syncLocked?.();
    }

    if (content) {
      if (!content.hasAttribute("role")) content.setAttribute("role", "region");
      if (labelTrigger?.id) content.setAttribute("aria-labelledby", labelTrigger.id);
      content.setAttribute("data-hp-panel", "");
      content.setAttribute("data-state", this.open ? "open" : "closed");
    }
  }
}

@customElement("hp-accordion-trigger")
export class HeadlessAccordionTrigger extends HeadlessElement {
  private _disabled = false;
  private _inheritedDisabled = false;
  private _writingDisabled = false;
  // The state that `aria-disabled` and `tabindex` were last written for.
  private _syncedDisabled = false;

  // Not reflected by Lit, which would write the attribute a microtask later: see _syncDisabled().
  @property({ type: Boolean })
  get disabled(): boolean {
    return this._disabled || this._inheritedDisabled;
  }
  // Only the state of the trigger: what the item adds goes through setInheritedDisabled().
  set disabled(val: boolean) {
    this._disabled = Boolean(val);
    if (this.isConnected) this._syncDisabled();
  }

  setInheritedDisabled(val: boolean) {
    this._inheritedDisabled = val;
    if (this.isConnected) this._syncDisabled();
  }

  connectedCallback() {
    super.connectedCallback();
    // Before the item is upgraded there is only its attribute
    const item = this.closest<HeadlessAccordionItem>("hp-accordion-item");
    this._inheritedDisabled = Boolean(item && (item.disabled ?? item.hasAttribute("disabled")));
    // Nothing has written what changed while it was not connected. With `disabled` set
    // before `tabindex`, the attribute callback ran too early: write it again.
    this._syncDisabled(this.disabled);
    this.setAttribute("data-hp-component", "accordion-trigger");
    if (!this.hasAttribute("role")) this.setAttribute("role", "button");
    if (!this.disabled && !this.hasAttribute("tabindex")) this.setAttribute("tabindex", "0");
    this.addEventListener("click", this._handleClick, { signal: this.signal });
    this.addEventListener("keydown", this._handleKeyDown, { signal: this.signal });
  }

  attributeChangedCallback(name: string, old: string | null, next: string | null) {
    // Written by _syncDisabled(): it is not the state of the trigger itself.
    if (name === "disabled" && this._writingDisabled) return;
    super.attributeChangedCallback(name, old, next);
    if (name === "disabled") this._syncDisabled(true);
  }

  // Writes the attribute too, so that it never trails the property. The ARIA state and the
  // tab stop are written when the state differs from the last one written, or with `force`.
  private _syncDisabled(force = false) {
    const disabled = this.disabled;
    if (this.hasAttribute("disabled") !== disabled) {
      this._writingDisabled = true;
      this.toggleAttribute("disabled", disabled);
      this._writingDisabled = false;
    }
    if (force || disabled !== this._syncedDisabled) {
      this._syncedDisabled = disabled;
      if (disabled) {
        this.setAttribute("aria-disabled", "true");
      } else {
        this.removeAttribute("aria-disabled");
      }
      syncTriggerTabindex(this, disabled);
    }
    this.syncLocked();
  }

  // A trigger that cannot collapse its open panel is `aria-disabled` too, but it keeps its
  // tab stop. A disabled one already has the attribute, and an author's value is left alone.
  syncLocked() {
    if (!this.disabled && isLockedOpen(this.closest("hp-accordion-item"))) {
      if (this.hasAttribute("aria-disabled")) return;
      this.setAttribute(LOCKED_ATTR, "");
      this.setAttribute("aria-disabled", "true");
    } else if (this.hasAttribute(LOCKED_ATTR)) {
      this.removeAttribute(LOCKED_ATTR);
      if (!this.disabled && this.getAttribute("aria-disabled") === "true") {
        this.removeAttribute("aria-disabled");
      }
    }
  }

  private _handleClick = () => {
    if (this.disabled) return;
    this.emit("trigger-click");
  };

  private _handleKeyDown = (e: KeyboardEvent) => {
    if (this.disabled) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      this._handleClick();
    }
    const accordion = this.closest("hp-accordion") as HeadlessAccordion | null;
    if (accordion && ["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
      accordion.handleArrowNavigation(e, this);
    }
  };
}

@customElement("hp-accordion-content")
export class HeadlessAccordionContent extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "accordion-content");
    if (!this.hasAttribute("role")) this.setAttribute("role", "region");
  }
}
