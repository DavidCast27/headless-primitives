import {
  HeadlessElement,
  Parts,
  customElement,
  ensureId,
  ownPart,
  ownParts,
  reportPart,
  syncTriggerTabindex,
  toBoolean,
} from "@headless-primitives/utils";
import { property } from "lit/decorators.js";

// The collapsible that takes each hp-trigger-click and the target it was found from.
// `slotted` is set when no collapsible is around the trigger: it only reaches them through a slot.
const clickOwners = new WeakMap<
  Event,
  { target: EventTarget; owner: EventTarget | null; slotted: boolean }
>();

// The nearest element that matches around the node, also from inside the shadow root of a wrapper.
function findAround(node: Node, selector: string): Element | null {
  for (let el: Node | undefined = node; el; el = (el.getRootNode() as ShadowRoot).host) {
    const found = (el as Element).closest?.(selector);
    if (found) return found;
  }
  return null;
}

/**
 * Gives `part` the id that its root generates, and takes it from `last`, which had it before. The
 * id of the author stays. One that came with a copy or from another root does not.
 */
function passId(id: string, last: HTMLElement | null, part: HTMLElement | null) {
  if (last !== part && last?.id === id) last.removeAttribute("id");
  const old = part?.id;
  // ensureId() replaces only an id that was generated for another element.
  if (part && old !== id && (!old || ensureId(part) !== old)) part.id = id;
  return part;
}

// A class that extends one of ours can have another tag name.
const TRIGGER = 'hp-collapsible-trigger, [data-hp-component="collapsible-trigger"]';
const CONTENT = 'hp-collapsible-content, [data-hp-component="collapsible-content"]';

@customElement("hp-collapsible")
export class HeadlessCollapsible extends HeadlessElement {
  @property({ type: Boolean, reflect: true })
  get open() {
    return this._open;
  }
  set open(val: boolean) {
    if (this._open === toBoolean(val)) return;
    this._open = toBoolean(val);
    if (this.isConnected) this._sync();
  }

  @property({ type: Boolean, reflect: true })
  get disabled() {
    return this._disabled;
  }
  set disabled(val: boolean) {
    if (this._disabled === toBoolean(val)) return;
    this._disabled = toBoolean(val);
    if (this.isConnected) this._sync();
  }

  private _open = false;
  private _disabled = false;

  private _parts = new Parts({
    root: this,
    names: [TRIGGER, CONTENT],
    onChange: () => this._sync(),
  });
  // The ones of the last sync.
  private _labelTrigger: HTMLElement | null = null;
  private _labelId?: string;
  private _content: HTMLElement | null = null;

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "collapsible");
    this.addEventListener("hp-trigger-click", this._resolveClickOwner, true);
    this.addEventListener("hp-trigger-click", this._handleTriggerClick as EventListener);
    this._parts.connect();
    this._sync();
    requestAnimationFrame(() => this._sync());
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener("hp-trigger-click", this._resolveClickOwner, true);
    this.removeEventListener("hp-trigger-click", this._handleTriggerClick as EventListener);
    this._parts.disconnect();
  }

  // hp-trigger-click bubbles, so it also arrives from the triggers of what is nested in the
  // content. A trigger belongs to the nearest collapsible around it in the light DOM; one
  // that has none, to the nearest collapsible that it reaches through a slot.
  //
  // Runs in the capture phase, before a listener can replace or move the trigger, so that
  // every collapsible on the path agrees on the owner whenever it handles the event. The
  // first one to get here decides. Two kinds of collapsible change the answer: one in a
  // closed shadow root, which sees a target that the outer ones cannot, and one that a
  // slotted trigger reaches after another, because it is nearer to it.
  private _resolveClickOwner = (event: Event) => {
    const target = event.composedPath()[0];
    const known = clickOwners.get(event);
    if (known?.target === target) {
      if (known.slotted) known.owner = this;
      return;
    }
    // The trigger of an accordion emits the same event, which is for its item.
    const tag = (target as Element).localName;
    if (tag === "hp-accordion-trigger") {
      clickOwners.set(event, { target, owner: null, slotted: false });
      return;
    }
    // A target that is no trigger is the host of a closed shadow root with the trigger in
    // it, or an event dispatched from code. Its kind cannot be read, so it goes to the
    // nearest collapsible or accordion item around it, whichever comes first.
    const kinds = tag === "hp-collapsible-trigger" ? "" : ", hp-accordion-item";
    const around = findAround(target as Node, `hp-collapsible${kinds}`);
    const owner = !around ? this : around.localName === "hp-collapsible" ? around : null;
    clickOwners.set(event, { target, owner, slotted: !around });
  };

  private _handleTriggerClick = (event: Event) => {
    if (clickOwners.get(event)?.owner !== this) return;
    if (this._disabled) return;
    const newOpen = !this._open;
    this.open = newOpen;
    this.emit(newOpen ? "open" : "close", { open: newOpen });
    this.emit("change", { open: newOpen });
  };

  private _sync() {
    const triggers = ownParts<HeadlessCollapsibleTrigger>(this, TRIGGER);
    const content = ownPart(this, CONTENT);
    const label = triggers[0] ?? null;
    const triggerId = `hp-collapsible-trigger-${this.hpId}`;
    const contentId = `hp-collapsible-content-${this.hpId}`;

    // The first trigger labels the content, and only that one gets the generated id.
    this._labelTrigger = passId(triggerId, this._labelTrigger, label);
    this._content = passId(contentId, this._content, content);

    for (const trigger of triggers) {
      // A copy of the first one.
      if (trigger !== label && trigger.id === triggerId) trigger.removeAttribute("id");
      trigger.setAttribute("aria-expanded", String(this._open));
      trigger.setAttribute("aria-controls", content?.id ?? contentId);
      // Added to the own `disabled` of each trigger, which stays as the consumer set it.
      trigger.setInheritedDisabled?.(this._disabled);
    }

    if (content) {
      if (!content.hasAttribute("role")) content.setAttribute("role", "region");
      if (label) content.setAttribute("aria-labelledby", label.id);
      else if (content.getAttribute("aria-labelledby") === this._labelId) {
        content.removeAttribute("aria-labelledby");
      }
      content.setAttribute("data-hp-panel", "");
      content.setAttribute("data-state", this._open ? "open" : "closed");
    }
    this._labelId = label?.id;
  }
}

@customElement("hp-collapsible-trigger")
export class HeadlessCollapsibleTrigger extends HeadlessElement {
  private _disabled = false;
  private _inheritedDisabled = false;

  @property({ type: Boolean, reflect: true })
  get disabled(): boolean {
    return this._disabled || this._inheritedDisabled;
  }
  // Only the state of the trigger: what the collapsible adds goes through setInheritedDisabled().
  set disabled(val: boolean) {
    const old = this.disabled;
    this._disabled = Boolean(val);
    if (this.isConnected && this.disabled !== old) this._syncDisabled();
  }

  setInheritedDisabled(val: boolean) {
    const old = this.disabled;
    this._inheritedDisabled = val;
    this.requestUpdate("disabled", old);
    if (this.isConnected && this.disabled !== old) this._syncDisabled();
  }

  connectedCallback() {
    super.connectedCallback();
    // Before the collapsible is upgraded there is only its attribute
    const root = this.closest<HeadlessCollapsible>("hp-collapsible");
    this.setInheritedDisabled(Boolean(root?.disabled || root?.hasAttribute("disabled")));
    // With `disabled` set before `tabindex`, the attribute callback ran too early
    if (this.disabled) this._syncDisabled(true);
    this.setAttribute("data-hp-component", "collapsible-trigger");
    if (!this.hasAttribute("role")) this.setAttribute("role", "button");
    if (!this.disabled && !this.hasAttribute("tabindex")) this.setAttribute("tabindex", "0");
    this.addEventListener("click", this._handleClick);
    this.addEventListener("keydown", this._handleKeyDown);
    reportPart(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener("click", this._handleClick);
    this.removeEventListener("keydown", this._handleKeyDown);
    reportPart(this);
  }

  attributeChangedCallback(name: string, old: string | null, next: string | null) {
    super.attributeChangedCallback(name, old, next);
    if (name === "disabled") {
      // Removed by the consumer while the collapsible is disabled: reflect it again.
      if (next === null && this.disabled) this.requestUpdate("disabled", false);
      this._syncDisabled(this.disabled || next !== null);
    }
  }

  private _syncDisabled(disabled = this.disabled) {
    if (disabled) {
      this.setAttribute("aria-disabled", "true");
    } else {
      this.removeAttribute("aria-disabled");
    }
    syncTriggerTabindex(this, disabled);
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
  };
}

@customElement("hp-collapsible-content")
export class HeadlessCollapsibleContent extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "collapsible-content");
    if (!this.hasAttribute("role")) this.setAttribute("role", "region");
    reportPart(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    reportPart(this);
  }
}
