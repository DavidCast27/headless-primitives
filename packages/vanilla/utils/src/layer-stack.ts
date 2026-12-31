import { composedPathOf, deepActiveElement, isWithin } from "./composed-tree.js";
import { isComposing } from "./keyboard.js";
import { hasOldLayerThatTakesUsed, isInOldLayerThatCloses, isOldLayerOnTop } from "./old-layers.js";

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
  /** Its place: a layer that opens later has a higher one. It keeps it when it is moved. */
  readonly order: number;
  /**
   * The open layers around it. By the time an element knows that it was removed, the document no
   * longer says it.
   */
  readonly around: Set<LayerRecord>;
  content(): HTMLElement | null;
  backdrop(): HTMLElement | null;
  /** Whether this opening has not ended. Also `true` while the element is out of the document. */
  isOpen(): boolean;
  /** Whether it is on screen. An inert one can be: it takes no Escape, but it still stops a press. */
  isActive(): boolean;
  /** Whether the scroll of now is its own, and closes neither it nor the layers around it. */
  ignoresScroll(): boolean;
  contains(path: Path): boolean;
  /** For something already decided: it also closes when it is out of the document by then. */
  requestClose(reason: LayerCloseReason, event?: Event): void;
  /** Called by the copy that removes the last record inside, which can be another copy. */
  layersInsideClosed(): void;
}

/** @internal */
export interface LayerPress {
  /** What it touched when it ended. */
  endPath: Path | null;
  /** Whether a focus that leaves waits for its end. Not after a key: the release can be lost. */
  holdsFocus: boolean;
  /** The layers that the focus left while it waits. */
  readonly focusLeft: Set<LayerRecord>;
  /** What it closes, decided when it started. */
  closes: readonly LayerRecord[];
}

/**
 * What the copies of this module share. The rule about the fields of a record is also for these.
 *
 * @internal
 */
export interface LayerRegistry {
  /** The version of the copy that created it. */
  readonly version: number;
  /** How many layers have opened. It gives the `order` of the next one. */
  opened: number;
  /** By `order`. The last one is on top, except that a layer is above the one that contains it. */
  readonly open: LayerRecord[];
  /** Events that a copy has already decided on. */
  readonly decided: WeakSet<Event>;
  /** The one of a pointer that has started, until its click. */
  press: LayerPress | null;
  /** The ones whose click has been sent. They close their layers in the next task. */
  readonly clicked: Set<LayerPress>;
}

/** The time to wait for the click after the pointer is released. A drag gives none. */
const CLICK_TIMEOUT_MS = 1000;

// Each package can bring its own copy of this module, so the order of the layers cannot be
// module state: the key comes from the global symbol registry and the value is on the document.
const LAYERS = Symbol.for("headless-primitives.layers");

/** @internal */
export function layerRegistry(): LayerRegistry {
  const shared = document as { [LAYERS]?: LayerRegistry };
  return (shared[LAYERS] ??= {
    version: 1,
    opened: 0,
    open: [],
    decided: new WeakSet(),
    press: null,
    clicked: new Set(),
  });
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

/** The open layers of this copy. */
const ownLayers = new Set<LayerRecord>();
let escapeListener: AbortController | null = null;

/** Puts `record` in its place, which is on top if it has just opened. */
export function enterLayer(record: LayerRecord) {
  const { open } = layerRegistry();
  const above = open.findIndex((layer) => layer.order > record.order);
  open.splice(above === -1 ? open.length : above, 0, record);
  record.around.clear();
  for (const other of open) {
    if (isInside(record, other)) record.around.add(other);
    if (isInside(other, record)) other.around.add(record);
  }

  ownLayers.add(record);
  if (escapeListener) return;
  escapeListener = new AbortController();
  document.addEventListener("keydown", handleKeyDown, {
    capture: true,
    signal: escapeListener.signal,
  });
}

export function leaveLayer(record: LayerRecord) {
  const { open } = layerRegistry();
  const index = open.indexOf(record);
  if (index === -1) return;
  open.splice(index, 1);
  if (record.holdsParent) tellWhenEmpty([...record.around]);

  ownLayers.delete(record);
  if (!ownLayers.size) {
    escapeListener?.abort();
    escapeListener = null;
  }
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
  const { decided, open } = layerRegistry();
  if (decided.has(event)) return;

  const layers = layersFromTop();
  const path = event.composedPath();
  const active = layers.filter((layer) => layer.isActive());
  // The page made these inert, so the key is not for them. It is not for the ones around them
  // either: one that closes also closes what it has inside.
  const inert = active.filter(isInert);
  const holding = inert.filter((layer) => layer.holdsParent);
  const isHeld = (layer: LayerRecord) => holding.some((inner) => isInside(inner, layer));
  const free = active.find((layer) => !inert.includes(layer) && !isHeld(layer));
  // If no layer uses the key, an old one can close with it, and close the inert one inside.
  const isForOldLayer = !free || isOldLayerOnTop(free, open, path);
  const top =
    (isForOldLayer && holding.find((layer) => isInOldLayerThatCloses(layer, open, path))) || free;
  const highest = top ?? active.at(0);
  if (highest && (isNativeOnTop(highest, path) || isPageModalOnTop(highest, open, path))) {
    decided.add(event);
    return;
  }
  for (const layer of layers) {
    if (layer === top || !layer.closesWithOthers || isHeld(layer)) continue;
    layer.requestClose("escape", event);
  }
  if (!top) {
    // Not for the next copy either: an older one can find a layer that this one leaves out.
    decided.add(event);
    return;
  }
  // A widget in it can use the key first. A layer that closes also then does not wait for it.
  if (path.includes(top.root) && !top.closesWithOthers) decidesAtRoot.set(event, top);
  else decideOnEscape(top, event);
}

/**
 * For the root of `record`, when an Escape bubbles to it. The key goes on, cancelled: a framework
 * can hear for the elements of the layer from an element around it, and it can stop the key.
 */
export function handleRootKeyDown(record: LayerRecord, event: KeyboardEvent) {
  if (decidesAtRoot.get(event) !== record) return;
  const { open } = layerRegistry();
  const path = event.composedPath();
  if (event.defaultPrevented || isOldLayerOnTop(record, open, path)) return;
  event.preventDefault();
  if (hasOldLayerThatTakesUsed(record, open, path)) closeWithEscape(record, event);
  else closeAtWindow(record, event);
}

/**
 * Closes `record` when `event` gets to the window. Not on the document: a framework can listen
 * there, when it renders all of it. The page can remove the last layer before the key gets there,
 * or send another key, so each Escape has a listener of its own.
 */
function closeAtWindow(record: LayerRecord, event: KeyboardEvent) {
  const stopWaiting = () => window.removeEventListener("keydown", handleUsedKeyDown);
  function handleUsedKeyDown(used: KeyboardEvent) {
    if (used !== event) return;
    stopWaiting();
    closeWithEscape(record, event);
  }
  window.addEventListener("keydown", handleUsedKeyDown);
  // Something can stop the key on the way. In the next task, it is over. Not in a microtask: with a
  // real key, those run between two listeners, before the key gets to the window.
  setTimeout(stopWaiting);
}

function decideOnEscape(top: LayerRecord, event: KeyboardEvent) {
  const { decided, open } = layerRegistry();
  decided.add(event);
  if (event.defaultPrevented || isOldLayerOnTop(top, open, event.composedPath())) {
    if (top.closesWithOthers) top.requestClose("escape", event);
    return;
  }
  event.preventDefault();
  closeWithEscape(top, event);
}

function closeWithEscape(top: LayerRecord, event: KeyboardEvent) {
  event.stopPropagation();
  if (top.escape === "close") top.requestClose("escape", event);
}

function matches(target: EventTarget, selector: string): boolean {
  try {
    return target instanceof Element && target.matches(selector);
  } catch {
    // The browser does not know the selector.
    return false;
  }
}

/**
 * Whether the page has set `inert` on `layer` or around it, as a modal of its own does with the
 * rest of the page. It reads the document and not the record, which can come from a version that
 * does not know about it.
 */
function isInert(layer: LayerRecord): boolean {
  for (const around of composedPathOf(layer.content() ?? layer.root)) {
    if (around instanceof Element && around.hasAttribute("inert")) return true;
    // A native modal is not inert because of what is around it.
    if (matches(around, "dialog:modal")) return false;
  }
  return false;
}

/**
 * Whether the key is for something native that is over `top`. A modal inside `top` is over it: if
 * the layer closed first, the modal would stay open and hidden, and the page inert. Of two modals
 * where only one is around `top`, the other is over it if it has the focus. A popover counts only
 * with the focus, and not inside `top`.
 */
function isNativeOnTop(top: LayerRecord, path: Path): boolean {
  const modals = [...document.querySelectorAll("dialog[open]"), ...path].filter((target) =>
    matches(target, "dialog:modal"),
  );
  // A manual one does not use the key.
  const popovers = path.filter(
    (target) => matches(target, ":popover-open") && (target as HTMLElement).popover !== "manual",
  );
  const isAround = (native: EventTarget) => isWithin(top.root, native as Element);
  const isInside = (native: EventTarget) => isWithin(native as Element, top.content());
  const isInModal = modals.some(isAround);
  return (
    modals.some(
      (modal) => !isAround(modal) && (!isInModal || path.includes(modal) || isInside(modal)),
    ) || popovers.some((popover) => !isAround(popover) && !isInside(popover))
  );
}

/**
 * Whether the key comes from a modal of the page, or a focus trap, beside `top`, which is a modal
 * too. The trap of `top` leaves the focus there, so the key is not for `top` either. The page may
 * not set `inert`.
 */
function isPageModalOnTop(top: LayerRecord, open: readonly LayerRecord[], path: Path): boolean {
  if (!top.modal || path.includes(top.root)) return false;
  const holder = path.find((target) =>
    matches(target, '[data-hp-focus-trap], [aria-modal="true"]'),
  );
  return (
    holder !== undefined &&
    !isWithin(top.root, holder as Element) &&
    !open.some((layer) => layer.content() === holder)
  );
}

// Presses

let hearsPresses = false;

/**
 * From the first layer that this copy creates, and not only while one is open: the press that
 * opens a layer must be known. On a server it does nothing.
 */
export function listenForPresses() {
  if (hearsPresses || typeof document === "undefined") return;
  hearsPresses = true;
  // Before the page can stop them on the document.
  window.addEventListener("pointerdown", handlePointerDown, true);
  window.addEventListener("pointerup", handleRelease, true);
  // No click comes after these two.
  window.addEventListener("contextmenu", losePress, true);
  window.addEventListener("pointercancel", losePress, true);
  window.addEventListener("pointerover", handleLostRelease, true);
  window.addEventListener("keydown", handleKeyInPress, true);
  window.addEventListener("click", handleClick, true);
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
    // One that the page has removed since the press started has no backdrop to look for.
    if ((layer.modal || layer.outsidePress === "block") && layer.root.isConnected) {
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

/** The press in progress ends without a click. */
function losePress() {
  const registry = layerRegistry();
  const { press } = registry;
  registry.press = null;
  if (press) releaseFocus(press);
}

function releaseFocus(press: LayerPress) {
  press.holdsFocus = false;
  for (const layer of press.focusLeft) layer.requestClose("focus-out");
  press.focusLeft.clear();
}

function startPress(event: Event): LayerPress {
  const press: LayerPress = {
    endPath: null,
    holdsFocus: true,
    focusLeft: new Set(),
    closes: closedByPress(event.composedPath(), layersFromTop()),
  };
  closeWithPress(
    press.closes.filter((layer) => layer.pressEvent === "pointerdown"),
    event,
  );
  return press;
}

function handlePointerDown(event: Event) {
  if (claim(event)) layerRegistry().press = startPress(event);
}

function handleRelease(event: PointerEvent) {
  const { press } = layerRegistry();
  if (!press || !claim(event)) return;
  // Only the main button gives a click.
  if (event.button > 0) return losePress();
  press.endPath = event.composedPath();
  setTimeout(() => {
    if (layerRegistry().press === press) losePress();
  }, CLICK_TIMEOUT_MS);
}

/**
 * The page does not get the release when an alert or the list of a native select opens with the
 * press. The pointer with no button down says that it is over.
 */
function handleLostRelease(event: PointerEvent) {
  if (event.buttons === 0 && !layerRegistry().press?.endPath) losePress();
}

/** A new key can be the first sign of a lost release, but it can also come in the middle. */
function handleKeyInPress(event: KeyboardEvent) {
  const { press } = layerRegistry();
  if (press && !event.repeat) releaseFocus(press);
}

/** Takes `record` out of what the presses that have not ended close. */
export function keepOpenInPress(record: LayerRecord) {
  const { press, clicked } = layerRegistry();
  for (const current of press ? [press, ...clicked] : clicked) {
    current.closes = current.closes.filter((layer) => layer !== record);
  }
}

/** Whether `event` is the click that a label sends to its control after its own. */
function isFromLabel(event: Event): boolean {
  const [target] = event.composedPath();
  return [...layerRegistry().clicked].some(({ endPath }) =>
    endPath?.some((element) => element instanceof HTMLLabelElement && element.control === target),
  );
}

const focusAtClick = new WeakMap<Event, Map<LayerRecord, Element | null>>();

/** What had the focus when `event`, a click, arrived, as `record` sees it. */
export const focusedAt = (event: Event | undefined, record: LayerRecord) =>
  (event && focusAtClick.get(event)?.get(record)) ?? null;

function handleClick(event: MouseEvent) {
  // In every copy: the one that decides is not always the one of the layer that closes.
  focusAtClick.set(
    event,
    new Map([...ownLayers].map((layer) => [layer, deepActiveElement(layer.root)])),
  );
  if (!claim(event)) return;
  const registry = layerRegistry();
  // A keyboard, assistive technology and code send a click with nothing before it: each one is a
  // press of its own, also in the middle of the one of a pointer.
  const isAlone = event.detail === 0;
  if (isAlone && isFromLabel(event)) return;
  const press = isAlone ? startPress(event) : registry.press;
  if (!press) return;
  if (!isAlone) registry.press = null;

  const endPath = (press.endPath ??= event.composedPath());
  registry.clicked.add(press);
  // The handlers of the page run first: one of them can close the layer, or open another.
  setTimeout(() => {
    registry.clicked.delete(press);
    closeWithPress(closedByPress(endPath, press.closes), event);
  });
}
