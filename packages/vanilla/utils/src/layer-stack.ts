import { isWithin } from "./composed-tree.js";
import { isComposing } from "./keyboard.js";
import { openOldLayers } from "./old-layers.js";

/** Why a layer closes. */
export type LayerCloseReason =
  | "escape"
  | "outside-press"
  | "focus-out"
  | "scroll"
  | "resize"
  /** The layer around it closes. */
  | "parent"
  | "disabled";

type Path = readonly EventTarget[];

/**
 * One opening. Opening again creates another record, so a late close cannot reach it.
 *
 * Another version of this package can read a record or create one: add fields, and never
 * change or remove one.
 *
 * @internal
 */
export interface LayerRecord {
  readonly root: HTMLElement;
  readonly modal: boolean;
  readonly escape: "close" | "block";
  readonly outsidePress: "close" | "block" | "ignore";
  readonly pressEvent: "click" | "pointerdown";
  readonly closesWithOthers: boolean;
  readonly holdsParent: boolean;
  content(): HTMLElement | null;
  backdrop(): HTMLElement | null;
  isActive(): boolean;
  contains(path: Path): boolean;
  requestClose(reason: LayerCloseReason, event?: Event): void;
  /** Called by the copy that removes the last record inside, which can be another copy. */
  layersInsideClosed(): void;
}

/**
 * What the copies of this module share. The rule about the fields of a record is also for these.
 *
 * @internal
 */
export interface LayerRegistry {
  /** The version of the copy that created it. */
  readonly version: number;
  /** Open layers. The last one is on top, except that a layer is above the one that contains it. */
  readonly open: LayerRecord[];
  /** Events that a copy has already decided on. */
  readonly decided: WeakSet<Event>;
  /** The press in progress: what it touched when it started and ended, and what it closes. */
  press: {
    readonly startPath: Path;
    endPath: Path | null;
    readonly closes: readonly LayerRecord[];
  } | null;
}

type Press = NonNullable<LayerRegistry["press"]>;

/** The time to wait for the click after the pointer is released. A drag gives none. */
const CLICK_TIMEOUT_MS = 1000;

// Each package can bring its own copy of this module, so the order of the layers cannot be
// module state: the key comes from the global symbol registry and the value is on the document.
const LAYERS = Symbol.for("headless-primitives.layers");

/** @internal */
export function layerRegistry(): LayerRegistry {
  const shared = document as { [LAYERS]?: LayerRegistry };
  return (shared[LAYERS] ??= { version: 1, open: [], decided: new WeakSet(), press: null });
}

// The order

const isInside = (inner: LayerRecord, outer: LayerRecord) =>
  inner !== outer && isWithin(inner.root, outer.content());

/** The open layers, the one on top first. */
export function layersFromTop(): LayerRecord[] {
  const rest = [...layerRegistry().open];
  const topIn = (layer: LayerRecord): LayerRecord => {
    const inner = rest.findLast((other) => isInside(other, layer));
    return inner ? topIn(inner) : layer;
  };
  const ordered: LayerRecord[] = [];
  while (rest.length) {
    const top = topIn(rest.at(-1)!);
    ordered.push(top);
    rest.splice(rest.indexOf(top), 1);
  }
  return ordered;
}

/** The open layers inside `outer`, the one on top first. */
export function layersInside(outer: LayerRecord): LayerRecord[] {
  return layersFromTop().filter((layer) => isInside(layer, outer));
}

export const hasHoldingLayersInside = (outer: LayerRecord) =>
  layerRegistry().open.some((layer) => layer.holdsParent && isInside(layer, outer));

const layersAround = (inner: LayerRecord) =>
  layerRegistry().open.filter((layer) => isInside(inner, layer));

/**
 * What was around each layer when it entered. By the time an element knows that it was removed,
 * the document no longer says it.
 */
const aroundAtEntry = new WeakMap<LayerRecord, LayerRecord[]>();

/** The open layers of this copy. */
const ownLayers = new Set<LayerRecord>();
let escapeListener: AbortController | null = null;

/** Puts `record` on top, or under the first of `above` that is still open. */
export function enterLayer(record: LayerRecord, above: readonly LayerRecord[]) {
  const { open } = layerRegistry();
  const next = above.find((layer) => open.includes(layer));
  open.splice(next ? open.indexOf(next) : open.length, 0, record);
  aroundAtEntry.set(record, layersAround(record));

  ownLayers.add(record);
  if (escapeListener) return;
  escapeListener = new AbortController();
  document.addEventListener("keydown", handleKeyDown, {
    capture: true,
    signal: escapeListener.signal,
  });
}

/** Takes `record` out. Returns the layers that were above it. */
export function leaveLayer(record: LayerRecord): LayerRecord[] {
  const { open } = layerRegistry();
  const around = [...(aroundAtEntry.get(record) ?? []), ...layersAround(record)];
  const index = open.indexOf(record);
  const above = open.slice(index + 1);
  if (index !== -1) open.splice(index, 1);
  if (record.holdsParent) tellWhenEmpty(around);

  ownLayers.delete(record);
  if (!ownLayers.size) {
    escapeListener?.abort();
    escapeListener = null;
  }
  return above;
}

const maybeEmpty = new Set<LayerRecord>();

// One microtask later, because an element that is moved leaves and enters again.
function tellWhenEmpty(layers: LayerRecord[]) {
  if (!layers.length) return;
  if (!maybeEmpty.size) {
    queueMicrotask(() => {
      const outers = [...maybeEmpty];
      maybeEmpty.clear();
      for (const outer of outers) {
        if (layerRegistry().open.includes(outer) && !hasHoldingLayersInside(outer)) {
          outer.layersInsideClosed();
        }
      }
    });
  }
  layers.forEach((layer) => maybeEmpty.add(layer));
}

// Escape

/** The layer whose root decides on an Escape when the key gets there. */
const decidesAtRoot = new WeakMap<Event, LayerRecord>();

/** On the document and on capture: no other element has seen the key yet. */
function handleKeyDown(event: KeyboardEvent) {
  if (event.key !== "Escape" || isComposing(event)) return;
  const { decided } = layerRegistry();
  if (decided.has(event)) return;

  const layers = layersFromTop();
  const top = layers.find((layer) => layer.isActive());
  const path = event.composedPath();
  if (top && isNativeOnTop(top, path)) {
    decided.add(event);
    return;
  }
  for (const layer of layers) {
    if (layer !== top && layer.closesWithOthers) layer.requestClose("escape", event);
  }
  if (!top) return;
  // A widget in it can use the key first.
  if (path.includes(top.root)) decidesAtRoot.set(event, top);
  else decideOnEscape(top, event);
}

/** For the root of `record`, when an Escape bubbles to it. */
export function handleRootKeyDown(record: LayerRecord, event: KeyboardEvent) {
  if (decidesAtRoot.get(event) !== record || layerRegistry().decided.has(event)) return;
  decideOnEscape(record, event);
}

function decideOnEscape(top: LayerRecord, event: KeyboardEvent) {
  layerRegistry().decided.add(event);
  if (event.defaultPrevented) {
    if (top.closesWithOthers) top.requestClose("escape", event);
    return;
  }
  if (isOldLayerOnTop(top, event.composedPath())) return;
  event.preventDefault();
  event.stopPropagation();
  if (top.escape === "close") top.requestClose("escape", event);
}

/**
 * Whether the key is for something native: a modal that is not around `top`, or the popover
 * with the focus if it is neither around `top` nor inside it. A modal inside `top` is over it
 * too. If the layer closed first, the modal would stay open and hidden, and the page inert.
 */
function isNativeOnTop(top: LayerRecord, path: Path): boolean {
  const matches = (target: EventTarget, selector: string) => {
    try {
      return target instanceof Element && target.matches(selector);
    } catch {
      // The browser does not know the selector.
      return false;
    }
  };
  const modals = [...document.querySelectorAll("dialog[open]"), ...path].filter((target) =>
    matches(target, "dialog:modal"),
  );
  const popovers = path.filter((target) => matches(target, ":popover-open"));
  const isAround = (native: EventTarget) => isWithin(top.root, native as Element);
  return (
    modals.some((modal) => !isAround(modal)) ||
    popovers.some((popover) => !isAround(popover) && !isWithin(popover as Element, top.content()))
  );
}

/**
 * Whether the key is for an overlay of a package that does not use this order yet: one inside
 * `top`, one that has the focus, or a hover card or a tooltip, which take the key from anywhere.
 */
function isOldLayerOnTop(top: LayerRecord, path: Path): boolean {
  const scopes = [top.root.getRootNode(), ...path].filter(
    (scope) => scope instanceof Document || scope instanceof ShadowRoot,
  );
  const shared = layerRegistry().open.map((layer) => layer.content());
  return openOldLayers(new Set([document, ...scopes]), shared).some(
    ({ root, content, takesAnyEscape }) =>
      !isWithin(top.root, content) &&
      (takesAnyEscape || path.includes(root) || isWithin(content, top.content())),
  );
}

// Presses

/** The presses whose click has been sent. */
const clicked = new WeakSet<Press>();

/** Whether a press has started and its click has not been sent. */
export function isPressInProgress(): boolean {
  const { press } = layerRegistry();
  return press !== null && !clicked.has(press);
}

let hearsPresses = false;

/**
 * From the first layer that this copy creates, and not only while one is open: the press that
 * opens a layer must be known. On a server it does nothing.
 */
export function listenForPresses() {
  if (hearsPresses || typeof document === "undefined") return;
  hearsPresses = true;
  document.addEventListener("pointerdown", handlePointerDown, true);
  document.addEventListener("pointerup", handleRelease, true);
  // The menu of the system can keep the release for itself.
  document.addEventListener("contextmenu", handleRelease, true);
  document.addEventListener("pointercancel", handlePointerCancel, true);
  document.addEventListener("click", handleClick, true);
}

/** Whether this copy is the first one that gets `event`. */
function claim(event: Event): boolean {
  const { decided } = layerRegistry();
  if (decided.has(event)) return false;
  decided.add(event);
  return true;
}

/** Which of `layers` a press on `path` closes. They come with the one on top first. */
function closedByPress(path: Path, layers: readonly LayerRecord[]): LayerRecord[] {
  const isIn = (element: HTMLElement | null) => element !== null && path.includes(element);
  const closes: LayerRecord[] = [];
  for (const layer of layers) {
    if (isIn(layer.content())) break;
    if (layer.modal || layer.outsidePress === "block") {
      if (!layer.isActive()) continue;
      // The backdrop of a modal inside another may not cover the page: the press is then on
      // the one of the outer modal.
      const isOnBackdrop = layerRegistry().open.some((other) => isIn(other.backdrop()));
      if (layer.outsidePress === "close" && isOnBackdrop) closes.push(layer);
      break;
    }
    // Its trigger is not outside of it, but it is outside of the layers below.
    if (layer.outsidePress === "close" && !layer.contains(path)) closes.push(layer);
  }
  return closes;
}

function closeWithPress(layers: readonly LayerRecord[], event: Event) {
  for (const layer of layers) layer.requestClose("outside-press", event);
}

function endPress(press: Press) {
  const registry = layerRegistry();
  if (registry.press === press) registry.press = null;
}

function startPress(event: Event): Press {
  const startPath = event.composedPath();
  const press = { startPath, endPath: null, closes: closedByPress(startPath, layersFromTop()) };
  layerRegistry().press = press;
  closeWithPress(
    press.closes.filter((layer) => layer.pressEvent === "pointerdown"),
    event,
  );
  return press;
}

function handlePointerDown(event: Event) {
  if (claim(event)) startPress(event);
}

function handleRelease(event: Event) {
  const { press } = layerRegistry();
  if (!press || !claim(event)) return;
  press.endPath = event.composedPath();
  setTimeout(() => endPress(press), CLICK_TIMEOUT_MS);
}

function handlePointerCancel() {
  layerRegistry().press = null;
}

function handleClick(event: MouseEvent) {
  const { press: current, decided } = layerRegistry();
  // A keyboard, assistive technology and code send a click with nothing before it. One in the
  // middle of a press is not the click of that press.
  if (event.detail === 0 ? current && !decided.has(event) : !current) return;
  if (current) clicked.add(current);
  if (!claim(event)) return;

  const press = current ?? startPress(event);
  clicked.add(press);
  press.endPath ??= event.composedPath();
  const { endPath } = press;
  // The handlers of the page run first: one of them can close the layer, or open another.
  setTimeout(() => {
    endPress(press);
    closeWithPress(closedByPress(endPath, press.closes), event);
  });
}
