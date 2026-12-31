import { MODALS } from "./overlay-names.js";

// What <body> had before the page was locked. Each package bundles its own copy of this
// module, so hp-dialog, hp-alert-dialog and hp-drawer share no module state: the key comes
// from the global symbol registry and the value travels on <body>.
const SCROLL_LOCK = Symbol.for("headless-primitives.scrollLock");
type Declaration = [value: string, priority: string];
type ScrollLock = {
  /** Inline declaration of each of OVERFLOW_PROPERTIES before the lock. */
  overflow: Declaration[];
  /** The style attribute right after the lock was written. */
  lockedStyle: string | null;
};

// The open overlays that hold the lock. They are counted here and not looked up in the DOM:
// a query from the document does not see into a shadow root, and a closed root cannot be
// searched at all. Like the saved overflow, the set cannot be module state. It is on the
// document and not on <body>: when a page swaps its <body> while an overlay is open, the
// overlay must still be able to leave the set.
const SCROLL_LOCK_HOLDERS = Symbol.for("headless-primitives.scrollLockHolders");
type HoldersDocument = Document & { [SCROLL_LOCK_HOLDERS]?: Set<Element> };
const lockHolders = () => ((document as HoldersDocument)[SCROLL_LOCK_HOLDERS] ??= new Set());

type LockedBody = HTMLElement & { [SCROLL_LOCK]?: ScrollLock };

// base.css hides what is inside the closed content of an overlay.
const CLOSED_OVERLAY_CONTENT = '[data-hp-overlay-content][data-state="closed"]';

// Whether the browser renders the element. An overlay is not rendered when the slot it was
// assigned to is gone: a wrapper took the overlay around that slot out of its shadow root
// and left the slotted one open. An element with `display: contents` has no box, so
// checkVisibility() is false for it while what is in it is shown: the element is rendered
// when it or anything in it has a box. Its content alone is not asked: base.css does not
// render the content before it has a state. Where there is no checkVisibility() every
// element is rendered.
function isRendered(element: Element) {
  if (!element.checkVisibility) return true;
  return [element, ...element.querySelectorAll("*")].some((each) => each.checkVisibility?.());
}

// A holder that is not visible on this page must not keep it locked: one that left the
// document or was adopted into another one (an iframe), one inside the closed content of
// another overlay, or one that is not rendered. The way up leaves shadow roots through
// their host. It does not go through slots: see dropSlottedHolders().
function isShown(holder: Element) {
  if (!holder.isConnected || holder.ownerDocument !== document) return false;
  let node: Element | undefined = holder;
  while (node) {
    if (node.matches(CLOSED_OVERLAY_CONTENT)) return false;
    node = node.parentElement ?? (node.getRootNode() as Partial<ShadowRoot>).host;
  }
  return isRendered(holder);
}

// Whether `node` is `ancestor` or is inside it, shadow roots included.
function isInside(node: Element, ancestor: Element) {
  for (
    let inner: Element | undefined = node;
    inner;
    inner = (inner.getRootNode() as Partial<ShadowRoot>).host
  ) {
    if (ancestor.contains(inner)) return true;
  }
  return false;
}

// An overlay that is slotted into the content of the one that closes is hidden with it, but
// it cannot find that out by itself: the slot of a closed shadow root is not reachable from
// the slotted side. The overlay that closes can reach its own slots, so it takes those
// holders out of the set. While they are still open they are visible again only when this
// overlay is open, and then this one holds the lock.
function dropSlottedHolders(closing: Element, holders: Set<Element>) {
  const slots = closing.querySelectorAll<HTMLSlotElement>(`${CLOSED_OVERLAY_CONTENT} slot`);
  for (const slot of slots) {
    for (const assigned of slot.assignedElements({ flatten: true })) {
      for (const holder of holders) {
        if (isInside(holder, assigned)) holders.delete(holder);
      }
    }
  }
}

// A modal of a copy of its package that predates the holders is not one of them: only the DOM
// tells that it is open.
function isAnyModalShown() {
  // Not a constant of the module: a bundler would keep it in the packages that do not use it.
  const openContent = MODALS.map((name) => `${name}-content[data-state="open"]`).join(", ");
  return Array.from(document.querySelectorAll(openContent)).some(isShown);
}

// `overflow` goes first: writing it resets both longhands, which are then written on their
// own. A body with only `overflow-y` has no `overflow` value to read or to give back.
const OVERFLOW_PROPERTIES = ["overflow", "overflow-x", "overflow-y"];

const LOCKED = "hidden";

// The inline overflow that belongs to the page. A property that still has the `hidden` of
// the lock stands for what the lock saved. Any other value was written by the page after
// the lock and is the one to keep, also when it wrote only one of the two axes.
function pageOverflow(body: LockedBody): Declaration[] {
  const lock = body[SCROLL_LOCK];
  // Nothing was written after the lock when the attribute is untouched: no need to compare
  // each property.
  if (lock && body.getAttribute("style") === lock.lockedStyle) return lock.overflow;
  const { style } = body;
  return OVERFLOW_PROPERTIES.map((property, index) => {
    const value = style.getPropertyValue(property);
    if (lock && value === LOCKED) return lock.overflow[index];
    return [value, style.getPropertyPriority(property)];
  });
}

/**
 * Stops the page from scrolling with an inline `overflow: hidden` on `<body>`, and
 * remembers the inline overflow that was there for unlockPageScroll(). Only inline values
 * are read: an overflow that comes from a stylesheet stays in the stylesheet.
 *
 * It can be called again while the page is locked (a second dialog opens): the remembered
 * value is still the one from before the first call.
 *
 * @param holder The overlay that opens. The page then stays locked until every holder has
 * called unlockPageScroll(holder), wherever each one lives.
 *
 * @internal
 */
export function lockPageScroll(holder?: Element) {
  const body: LockedBody = document.body;
  if (holder) lockHolders().add(holder);
  const overflow = pageOverflow(body);
  body.style.setProperty("overflow", LOCKED);
  body[SCROLL_LOCK] = { overflow, lockedStyle: body.getAttribute("style") };
}

/**
 * Gives `<body>` back the inline overflow that it had before lockPageScroll(). Without a
 * lock to release it does nothing.
 *
 * @param holder The overlay that closes or leaves the document. It stops holding the lock,
 * and the page stays locked while another holder, or an open modal that is not one, is
 * shown. Without a holder, one call releases the lock, however many times it was taken.
 *
 * @internal
 */
export function unlockPageScroll(holder?: Element) {
  const body: LockedBody = document.body;
  if (holder) {
    const holders = lockHolders();
    holders.delete(holder);
    dropSlottedHolders(holder, holders);
    if (Array.from(holders).some(isShown) || isAnyModalShown()) return;
  }
  if (!body[SCROLL_LOCK]) return;
  const overflow = pageOverflow(body);
  delete body[SCROLL_LOCK];
  OVERFLOW_PROPERTIES.forEach((property, index) =>
    body.style.setProperty(property, ...overflow[index]),
  );
}
