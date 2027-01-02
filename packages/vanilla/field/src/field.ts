import {
  HeadlessElement,
  Parts,
  customElement,
  ownParts,
  reportPart,
} from "@headless-primitives/utils";
import { findControl, formComponentOf, giveRole, hasLegend, takeRole } from "./find-control.js";

/** An id that a field generates. In a copy, or in an element that moved, it is the one of another. */
const GENERATED_ID =
  /^hp-field-hp-[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}-(?:label|description|error|control)$/;

const isGenerated = (id: string) => GENERATED_ID.test(id);

/** The `for` that a field wrote in a label. Any other one is the author's. */
const writtenFor = new WeakMap<Element, string>();

/** The ids that a field writes in the attributes of a control. */
interface Links {
  names: string[];
  details: string[];
}

const idsOf = (element: Element, attribute: string) =>
  element.getAttribute(attribute)?.split(/\s+/).filter(Boolean) ?? [];

/**
 * Puts `ids` first, and keeps the ones of the author and of the component that has the control.
 *
 * @param before What it wrote the last time.
 * @param repeated What `ids` already say.
 */
function writeIds(
  control: Element,
  attribute: string,
  ids: string[],
  before?: string[],
  repeated: string[] = [],
) {
  // The first time there can be some of another field: it is a copy, or it comes from there.
  const isOld = (id: string) => (before ? before.includes(id) : isGenerated(id));
  const others = idsOf(control, attribute).filter(
    (id) => !ids.includes(id) && !isOld(id) && !repeated.includes(id),
  );
  const next = [...ids, ...others].join(" ");
  if (next === (control.getAttribute(attribute) ?? "")) return;
  if (next) control.setAttribute(attribute, next);
  else control.removeAttribute(attribute);
}

/** Gives the element this id, unless it has one of the author, or of another component. */
function giveId(element: HTMLElement, id: string) {
  if (element.id !== id && (!element.id || isGenerated(element.id))) element.id = id;
}

function takeId(element: HTMLElement) {
  if (isGenerated(element.id)) element.removeAttribute("id");
}

@customElement("hp-field")
export class HeadlessField extends HeadlessElement {
  private _parts = new Parts({
    root: this,
    names: ["hp-field-label", "hp-field-description", "hp-field-error", "hp-field-control"],
    onChange: () => this._sync(),
  });
  private _links = new Map<HTMLElement, Links>();

  get baseId() {
    return `hp-field-${this.hpId}`;
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "field");
    if (!this.hasAttribute("role")) this.setAttribute("role", "group");
    this._parts.connect();
    this._sync();
    requestAnimationFrame(() => this._sync());
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._parts.disconnect();
  }

  /** Looks for the control again. The field does it by itself when its content changes. */
  notifyControl() {
    this._sync();
  }

  private _sync() {
    const names = this._identify("label");
    const details = [...this._identify("description"), ...this._identify("error")];

    const found = ownParts(this, "hp-field-control").map(findControl);
    const controls = new Set(found.filter((control) => control !== null));
    for (const control of this._links.keys()) if (!controls.has(control)) this._unlink(control);

    const [first, ...others] = controls;
    others.forEach(takeId);
    if (first) giveId(first, `${this.baseId}-control`);
    for (const control of controls) {
      this._link(control, { names: hasLegend(control) ? [] : names, details });
    }
    this._syncLabels(first?.id ?? `${this.baseId}-control`);
  }

  /** Gives its id to the first part of that kind, and returns it. Only that one is linked. */
  private _identify(kind: string): string[] {
    const [part, ...others] = ownParts(this, `hp-field-${kind}`);
    others.forEach(takeId);
    if (!part) return [];
    giveId(part, `${this.baseId}-${kind}`);
    return [part.id];
  }

  private _link(control: HTMLElement, links: Links) {
    const before = this._links.get(control);
    giveRole(control);
    const repeated = idsOf(control, "aria-labelledby").filter((id) => this._isInName(id));
    writeIds(control, "aria-labelledby", links.names, before?.names, repeated);
    writeIds(control, "aria-describedby", links.details, before?.details);
    this._links.set(control, links);
  }

  /** Whether the element is in the label of the field or around it, so its text is there already. */
  private _isInName(id: string): boolean {
    const [label] = ownParts(this, "hp-field-label");
    const named = (this.getRootNode() as Document).getElementById?.(id);
    return Boolean(label && named && (label.contains(named) || named.contains(label)));
  }

  /** It is not the control any more, and can be in another field. */
  private _unlink(control: HTMLElement) {
    const before = this._links.get(control)!;
    this._links.delete(control);
    takeRole(control);
    writeIds(control, "aria-labelledby", [], before.names);
    writeIds(control, "aria-describedby", [], before.details);
    if (control.id === `${this.baseId}-control`) control.removeAttribute("id");
  }

  private _syncLabels(id: string) {
    for (const label of ownParts(this, "hp-field-label")) {
      const current = label.getAttribute("for");
      const isOurs = current === null || current === writtenFor.get(label) || isGenerated(current);
      if (!isOurs && current !== id) continue;
      writtenFor.set(label, id);
      if (current !== id) label.setAttribute("for", id);
    }
  }
}

/** What answers to a click by itself. As in a native label, the control does not get that click. */
const INTERACTIVE = "a[href], button, input, select, textarea, label, hp-label, [tabindex]";

@customElement("hp-field-label")
export class HeadlessFieldLabel extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "field-label");
    this.addEventListener("click", this._onClick, { signal: this.signal });
    reportPart(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    reportPart(this);
  }

  // As with a native label, the control takes the focus and the click.
  private _onClick = (event: MouseEvent) => {
    const root = this.getRootNode() as Document | ShadowRoot;
    const control = root.getElementById(this.getAttribute("for") ?? "");
    if (!control || event.defaultPrevented) return;
    // The component knows what to do with the click of a label: a select does not open.
    const target = formComponentOf(control) ?? control;

    const pressed = event.target as Element;
    const inside = pressed.closest(INTERACTIVE);
    const isHandled = inside && inside !== this && this.contains(inside);
    // A label around this one sends the click too.
    if (isHandled || target.contains(pressed) || this.closest("label, hp-label")) return;
    // A component whose control is a piece of it moves the focus there.
    if (target === control) target.focus();
    target.click();
  };
}

@customElement("hp-field-description")
export class HeadlessFieldDescription extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "field-description");
    reportPart(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    reportPart(this);
  }
}

@customElement("hp-field-error")
export class HeadlessFieldError extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "field-error");
    if (!this.hasAttribute("role")) this.setAttribute("role", "alert");
    reportPart(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    reportPart(this);
  }
}

/**
 * What can change the control, or the links that the field wrote in it. Each component of the
 * library writes `data-hp-component` when it is defined and connects.
 */
const OBSERVED = {
  childList: true,
  subtree: true,
  attributeFilter: [
    "aria-describedby",
    "aria-labelledby",
    "data-hp-component",
    "id",
    "role",
    "type",
  ],
};

@customElement("hp-field-control")
export class HeadlessFieldControl extends HeadlessElement {
  private _observer: MutationObserver | null = null;

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "field-control");
    this._observer ??= new MutationObserver(() => this.updateControl());
    this._observer.observe(this, OBSERVED);
    reportPart(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._observer?.disconnect();
    reportPart(this);
  }

  /** Looks for the control again. The field does it by itself when its content changes. */
  updateControl() {
    // It can be there before its package loads.
    this.closest<HeadlessField>("hp-field")?.notifyControl?.();
  }
}
