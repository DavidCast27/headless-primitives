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
type LockedBody = HTMLElement & { [SCROLL_LOCK]?: ScrollLock };

// `overflow` goes first: writing it resets both longhands, which are then written on their
// own. A body with only `overflow-y` has no `overflow` value to read or to give back.
const OVERFLOW_PROPERTIES = ["overflow", "overflow-x", "overflow-y"];

const LOCKED = "hidden";

// The inline overflow that belongs to the page. A property that still has the `hidden` of
// the lock stands for what the lock saved. Any other value was written by the page after
// the lock and is the one to keep, also when it wrote only one of the two axes.
function pageOverflow(body: LockedBody): Declaration[] {
  const lock = body[SCROLL_LOCK];
  // An untouched attribute answers first: after the attribute was emptied, happy-dom 14
  // (it runs the tests of the components) can read a stale value from the style object.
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
 * @internal
 */
export function lockPageScroll() {
  const body: LockedBody = document.body;
  const overflow = pageOverflow(body);
  body.style.setProperty("overflow", LOCKED);
  body[SCROLL_LOCK] = { overflow, lockedStyle: body.getAttribute("style") };
}

/**
 * Gives `<body>` back the inline overflow that it had before lockPageScroll(). One call
 * releases the lock, however many times it was taken: the caller decides when no overlay
 * needs it any more. Without a lock to release it does nothing.
 *
 * @internal
 */
export function unlockPageScroll() {
  const body: LockedBody = document.body;
  if (!body[SCROLL_LOCK]) return;
  const overflow = pageOverflow(body);
  delete body[SCROLL_LOCK];
  OVERFLOW_PROPERTIES.forEach((property, index) =>
    body.style.setProperty(property, ...overflow[index]),
  );
}
