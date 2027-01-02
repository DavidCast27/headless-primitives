import { uid } from "./uid.js";

// Each package can bring its own copy of this module, so nothing here is module state: what one
// copy has to know about another is on the elements, under keys of the global symbol registry. A
// clone does not get it, which is how a clone is told from its original.

/** The id that this module generated for the element. */
const GENERATED = Symbol.for("headless-primitives.generatedId");
/** What setReference() wrote in each attribute of the element. */
const REFERENCES = Symbol.for("headless-primitives.references");
/** On a root in the document: how to tell it about a part. */
const PARTS = Symbol.for("headless-primitives.parts");
/**
 * On a part that reports: the roots that know it. One that leaves can no longer find them. They are
 * weak, because the page can keep a part for longer than its root.
 */
const PART_OF = Symbol.for("headless-primitives.partOf");

/** Another version of this package can read or create one: add fields, and never change or remove one. */
interface PartsRecord {
  /** The version of the copy that created it. */
  readonly version: number;
  /** `part` connected or left, in this root or anywhere else. */
  report(part: HTMLElement): void;
}

interface Shared {
  [GENERATED]?: string;
  [REFERENCES]?: Record<string, string>;
  [PARTS]?: PartsRecord[];
  [PART_OF]?: WeakRef<PartsRecord>[];
  /** The one of a HeadlessElement. */
  readonly hpId?: string;
}

// Finding parts

// From the parent, because a part can be of the same kind as the root.
const isPartOf = (part: Element, root: HTMLElement) =>
  part.parentElement?.closest(root.localName) === root;

/**
 * The parts of `root`, in the order of the document: not the ones of a component of the same kind
 * inside it.
 *
 * @param name The tag name of the parts, or any selector for plain elements.
 */
export function ownParts<T extends HTMLElement = HTMLElement>(
  root: HTMLElement,
  name: string,
): T[] {
  return Array.from(root.querySelectorAll<T>(name)).filter((part) => isPartOf(part, root));
}

/**
 * The first of `ownParts()`. `querySelector()` returns the part of a nested component when that
 * one comes first in the markup.
 *
 * @internal
 */
export function ownPart(root: HTMLElement, name: string): HTMLElement | null {
  return ownParts(root, name)[0] ?? null;
}

// Ids

/**
 * Every id that this library generates or has generated: the `hpId` of an element, alone or after
 * the name of a part, and in the versions before this module also followed by one of these names.
 *
 * Two versions on one page tell a generated id by it, so it is a contract between them, as
 * `PartsRecord` is: an id of a new shape is the author's for the versions that are already out.
 */
const GENERATED_ID =
  /^hp-(?:[a-z]+-)*[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}(?:-(?:label|description|error|control|fieldset-legend))?$/;

/**
 * Gives the element an id of its own, and returns it. An id that the author wrote stays, and so
 * does one that any version of this package generated for this element. A generated id of another
 * element came with a copy (`cloneNode`, `outerHTML`), and is replaced.
 *
 * Call it only for an element of your own component. It cannot tell a copied id from one that
 * another component gave to the element, such as the `hp-field-…-control` of a field, or that the
 * page made with `uid()`: it replaces those too.
 */
export function ensureId(element: HTMLElement): string {
  const shared = element as Shared;
  const { id } = element;
  const isOwn = id === shared[GENERATED] || (!!shared.hpId && id.includes(shared.hpId));
  if (id && (isOwn || !GENERATED_ID.test(id))) return id;
  return (element.id = shared[GENERATED] ??= shared.hpId ?? uid());
}

/**
 * Points an attribute such as `aria-controls` at `target`, which gets an id if it has none.
 * Without a target, it removes what this function wrote, or what came with a copy of another
 * element, and leaves what the author wrote. A target replaces what the author wrote, and that does
 * not come back when the target goes.
 *
 * It uses `ensureId()` for the target, and removes a generated id that another component wrote, so
 * both must be of your own component.
 *
 * For an attribute that names one element. Call it on every sync: it writes only a change.
 */
export function setReference(
  element: Element,
  attribute: string,
  target: HTMLElement | null | undefined,
): void {
  const written = ((element as Shared)[REFERENCES] ??= {});
  const current = element.getAttribute(attribute);
  if (target) {
    const id = ensureId(target);
    written[attribute] = id;
    if (current !== id) element.setAttribute(attribute, id);
    return;
  }
  const isGenerated = current === written[attribute] || GENERATED_ID.test(current ?? "");
  delete written[attribute];
  if (current !== null && isGenerated) element.removeAttribute(attribute);
}

// Changes of the parts

/**
 * Tells every component that `part` belongs to, or belonged to, that it has connected or left. An
 * element of ours that is a part calls it at the end of its `connectedCallback()` and of its
 * `disconnectedCallback()`. The component finds out at once, or in a microtask if it observes the
 * part.
 *
 * An error of one component does not stop the others: it is thrown when all of them know.
 */
export function reportPart(part: HTMLElement): void {
  // The ones that it leaves come first.
  const records = new Set<PartsRecord | undefined>();
  for (const known of (part as Shared)[PART_OF] ?? []) records.add(known.deref());
  for (let around = part.parentElement; around; around = around.parentElement) {
    for (const record of (around as Shared)[PARTS] ?? []) records.add(record);
  }
  const errors: unknown[] = [];
  for (const record of records) {
    try {
      record?.report(part);
    } catch (error) {
      errors.push(error);
    }
  }
  if (errors.length > 1) throw new AggregateError(errors, "Several components failed");
  if (errors.length) throw errors[0];
}

const without = <T>(list: T[] | undefined, item: T) => list?.filter((other) => other !== item);

/**
 * `changed`: the part arrived or left. `same`: it is a part as before, but it connected again or
 * moved, and may have written its own attributes. `null`: it is not a part.
 */
type News = "changed" | "same" | null;

export interface PartsOptions {
  /** The element of the component. */
  root: HTMLElement;
  /** The tag names of the parts that call `reportPart()`, and of which the root must know at once. */
  names: readonly string[];
  /**
   * Selectors of the other parts: plain elements such as `button`, the elements of other packages,
   * whose version may not report, and the items of a list that can be long. A `MutationObserver`
   * finds them, so `onChange` runs in a microtask, once for all that changed. When the browser parses
   * a page and the elements are already defined, it runs the microtasks before each custom element,
   * so there it is once for each.
   *
   * One of them can report too. Then the root also finds out when it is upgraded, still once for all
   * of them. If it does not, `onChange` can run before its `connectedCallback()`, and what it writes
   * there on itself wins over what the root wrote: for such an element the root has to sync again
   * in a `requestAnimationFrame()`. An attribute that makes an element match later is not seen.
   */
  observed?: readonly string[];
  /**
   * The parts are not the ones of before: read them again with `ownParts()`. It runs at once when
   * a part of `names` arrives or leaves. For one that was already there when the root connected,
   * and connects after it, or that moves inside the root, it runs once for all of them, in a
   * microtask. It does not run for what it does itself, unless a part arrives or leaves by it.
   *
   * Parts of `names` that arrive one by one run it once each, and if it reads all the parts, the
   * time grows with the square of their number. Put the ones that can be hundreds in `observed`.
   *
   * It also runs while the root is out of the document if a part of `names` goes from it to another
   * place, so that the component takes its listeners from that part. It does not for `observed`.
   */
  onChange(): void;
}

/**
 * Tells a component when its parts arrive, leave, or are replaced. The parts of a component of the
 * same kind inside it do not count.
 */
export class Parts {
  private readonly _options: PartsOptions;
  private readonly _names: string;
  private readonly _observed: string;
  private readonly _all: string;
  private readonly _record: PartsRecord = { version: 1, report: (part) => this._report(part) };
  private readonly _weakRecord = new WeakRef(this._record);
  /** The parts, each with its place in the order in which they were learned. */
  private readonly _known = new Map<HTMLElement, number>();
  private readonly _places = new Map<number, HTMLElement>();
  private _lastPlace = 0;
  private _observer: MutationObserver | null = null;
  private _isConnected = false;
  /** Whether a microtask is going to tell. */
  private _isWaiting = false;
  private _isTelling = false;
  /** The parts that arrived or left while `onChange` runs. Not one that did both. */
  private readonly _missed = new Set<HTMLElement>();

  constructor(options: PartsOptions) {
    this._options = options;
    this._names = options.names.join(", ");
    this._observed = options.observed?.join(", ") ?? "";
    this._all = [this._names, this._observed].filter(Boolean).join(", ");
  }

  /**
   * Call it in `connectedCallback()`, and read the parts after it: `onChange` does not run for the
   * ones that are there, also if they changed while the root was out of the document.
   */
  connect(): void {
    if (this._isConnected) return;
    this._isConnected = true;
    const { root } = this._options;
    ((root as Shared)[PARTS] ??= []).push(this._record);
    this._look();
    if (!this._observed) return;
    this._observer ??= new MutationObserver((records) => this._deliver(records));
    this._observer.observe(root, { childList: true, subtree: true });
  }

  /** Call it in `disconnectedCallback()`. */
  disconnect(): void {
    if (!this._isConnected) return;
    this._isConnected = false;
    this._isWaiting = false;
    this._observer?.disconnect();
    const shared = this._options.root as Shared;
    shared[PARTS] = without(shared[PARTS], this._record);
  }

  private _report(part: HTMLElement) {
    const place = this._known.get(part);
    const news = this._track(part);
    if (!news || this._isTelling) return;
    if (news === "same" || !this._isNamed(part)) return this._tellSoon();
    // To look at all the parts for each one that reports is slow when there are many.
    if (place === undefined ? this._cameWithOthers(part) : this._leftWithOthers(place))
      this._look();
    this._tell();
  }

  /** Whether the next part in the document is not known yet: parts connect in that order. */
  private _cameWithOthers(part: HTMLElement) {
    const { root } = this._options;
    let next = part.querySelector<HTMLElement>(this._names);
    for (let at: Element | null = part; !next && at && at !== root; at = at.parentElement) {
      let sibling = at.nextElementSibling;
      for (; !next && sibling; sibling = sibling.nextElementSibling) {
        next = this._isNamed(sibling)
          ? (sibling as HTMLElement)
          : sibling.querySelector<HTMLElement>(this._names);
      }
    }
    return !!next && !this._known.has(next);
  }

  /** Whether a part that was learned just before or after the one of `place` has left too. */
  private _leftWithOthers(place: number) {
    return [place - 1, place + 1].some((beside) => {
      const part = this._places.get(beside);
      return !!part && !this._isOwn(part);
    });
  }

  /**
   * Brings all the known parts up to date. So of many that arrive or leave together, only the first
   * one to report is news.
   */
  private _look() {
    for (const part of this._known.keys()) if (!this._isOwn(part)) this._forget(part);
    if (!this._all) return;
    for (const part of ownParts(this._options.root, this._all)) {
      if (!this._known.has(part)) this._learn(part);
    }
  }

  private _isNamed(part: Element) {
    return !!this._names && part.matches(this._names);
  }

  private _isOwn(part: HTMLElement) {
    return !!this._all && part.matches(this._all) && isPartOf(part, this._options.root);
  }

  /** Brings the known parts up to date with the place where `part` is now. */
  private _track(part: HTMLElement): News {
    const wasOwn = this._known.has(part);
    const isOwn = this._isOwn(part);
    if (isOwn === wasOwn) return isOwn ? "same" : null;
    if (isOwn) this._learn(part);
    else this._forget(part);
    if (this._isTelling && !this._missed.delete(part)) this._missed.add(part);
    return "changed";
  }

  private _learn(part: HTMLElement) {
    this._known.set(part, ++this._lastPlace);
    this._places.set(this._lastPlace, part);
    // The observer sees the others leave.
    if (this._isNamed(part)) ((part as Shared)[PART_OF] ??= []).push(this._weakRecord);
  }

  private _forget(part: HTMLElement) {
    this._places.delete(this._known.get(part)!);
    this._known.delete(part);
    const shared = part as Shared;
    if (shared[PART_OF]) shared[PART_OF] = without(shared[PART_OF], this._weakRecord);
  }

  // Only what was added and removed is read: the root can hold a whole application.
  private _trackRecords(records: MutationRecord[]): News[] {
    const touched = new Set<HTMLElement>();
    for (const { addedNodes, removedNodes } of records) {
      for (const node of [...addedNodes, ...removedNodes]) {
        if (node.nodeType !== Node.ELEMENT_NODE) continue;
        const element = node as HTMLElement;
        if (element.matches(this._observed)) touched.add(element);
        for (const part of element.querySelectorAll<HTMLElement>(this._observed)) touched.add(part);
      }
    }
    return Array.from(touched, (part) => this._track(part)).filter(Boolean);
  }

  private _deliver(records: MutationRecord[]) {
    const news = this._trackRecords(records);
    if (news.length || this._isWaiting) this._tell();
  }

  private _tellSoon() {
    if (this._isWaiting || !this._isConnected) return;
    this._isWaiting = true;
    queueMicrotask(() => {
      if (this._isWaiting) this._deliver(this._observer?.takeRecords() ?? []);
    });
  }

  private _tell() {
    // `onChange` is going to read these parts too.
    this._trackRecords(this._observer?.takeRecords() ?? []);
    this._isWaiting = false;
    this._isTelling = true;
    try {
      do {
        this._missed.clear();
        this._options.onChange();
        this._trackRecords(this._observer?.takeRecords() ?? []);
      } while (this._missed.size);
    } finally {
      this._isTelling = false;
      this._missed.clear();
    }
  }
}
