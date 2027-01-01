import { isWithin } from "./composed-tree.js";
import type { LayerRecord } from "./layer-stack.js";

// TO REMOVE IN THE NEXT MAJOR VERSION, with everything that imports it.
//
// A page can have a new package next to an older one, whose version does not use `Layer`. What the
// old one opens is not in the shared order: only the DOM tells that it is open, by its tag, and
// only its public methods close it. Everything that exists for such a page is here, and only the
// code of `Layer` and of the scroll lock calls it. The components know nothing about it.

// The components that open over the page, by how their old versions work.

/** They can be nested in the content of each other. */
const MODALS = ["hp-dialog", "hp-alert-dialog", "hp-drawer"];

/**
 * The panels that wait for a click outside or an Escape to close. hp-menubar, hp-hover-card and
 * hp-tooltip are not here: they close when the focus or the pointer leaves them, and for the
 * first two only that emits their event.
 */
const PANELS = [
  "hp-popover",
  "hp-select",
  "hp-combobox",
  "hp-dropdown-menu",
  "hp-context-menu",
  "hp-navigation-menu",
];

/** The ones that hear an Escape only with the focus in them. */
const FOCUSED = [...MODALS, "hp-menubar"];

/** The ones that use an Escape wherever the focus is, before the elements get it. */
const HINTS = ["hp-hover-card", "hp-tooltip"];

// Not a constant of the module: a bundler would keep it in the packages that do not use it.
const openContentOf = (names: readonly string[]) =>
  names.map((name) => `${name}-content[data-state="open"]`).join(", ");

// Escape and presses

/**
 * The ones that are open and on screen, in the page or in a shadow root around `top` or on `path`.
 * `shared` has the layers that are not old.
 */
function openOldLayers(
  top: LayerRecord,
  shared: readonly LayerRecord[],
  path: readonly EventTarget[],
) {
  const scopes = [top.root.getRootNode(), ...path].filter(
    (scope) => scope instanceof Document || scope instanceof ShadowRoot,
  );
  const openContent = openContentOf([...FOCUSED, ...PANELS, ...HINTS]);
  return [...new Set<ParentNode>([document, ...scopes])]
    .flatMap((scope) => Array.from(scope.querySelectorAll(openContent)))
    .filter((content) => !shared.some((layer) => layer.content() === content))
    .filter((content) => content.checkVisibility?.() ?? true)
    .flatMap((content) => {
      const root = content.closest(content.localName.replace(/-content$/, ""));
      return root ? [{ root, content }] : [];
    });
}

/**
 * Whether an Escape on `path` is for one of them and not for `top`: one that has the focus, one
 * inside `top` that does not need it, or a hover card or a tooltip, which take any key. An old
 * modal inside another modal is over it also without the focus: it hears no key then, and stays.
 */
export function isOldLayerOnTop(
  top: LayerRecord,
  shared: readonly LayerRecord[],
  path: readonly EventTarget[],
): boolean {
  return openOldLayers(top, shared, path).some(
    ({ root, content }) =>
      !isWithin(top.root, content) &&
      (path.includes(root) ||
        HINTS.includes(root.localName) ||
        ((!FOCUSED.includes(root.localName) || (top.modal && MODALS.includes(root.localName))) &&
          isWithin(content, top.content()))),
  );
}

/**
 * Whether one of them closes with an Escape on `path` that `top` has used. The panels and the
 * menus do, and only a popover respects the key, when it comes from inside it.
 */
export function hasOldLayerThatTakesUsed(
  top: LayerRecord,
  shared: readonly LayerRecord[],
  path: readonly EventTarget[],
): boolean {
  return openOldLayers(top, shared, path).some(({ root }) =>
    root.localName === "hp-popover"
      ? !path.includes(root)
      : [...PANELS, "hp-menubar"].includes(root.localName),
  );
}

/**
 * Whether `inner` is inside one of them that would close with an Escape on `path`, and close it
 * too. The modals hear the key only with the focus in them, and an alert dialog stays open.
 */
export function isInOldLayerThatCloses(
  inner: LayerRecord,
  shared: readonly LayerRecord[],
  path: readonly EventTarget[],
): boolean {
  return openOldLayers(inner, shared, path).some(
    ({ root, content }) =>
      isWithin(inner.root, content) &&
      (PANELS.includes(root.localName) ||
        (["hp-dialog", "hp-drawer"].includes(root.localName) && path.includes(root))),
  );
}

/**
 * The old modal that is on top inside `outer`, at any depth. A press on the backdrop of `outer` is
 * for it: its own backdrop may only be as big as the content of `outer`.
 */
export function oldModalOnTopIn(outer: LayerRecord, shared: readonly LayerRecord[]) {
  return openOldLayers(outer, shared, []).findLast(
    ({ root, content }) => MODALS.includes(root.localName) && isWithin(content, outer.content()),
  );
}

/** What a press on its backdrop does. An old alert dialog stays open. */
export function dismissOldModal(root: Element) {
  const modal = root as Element & { close?: () => void; hide?: () => void };
  if (modal.localName === "hp-drawer") modal.hide?.();
  else if (modal.localName === "hp-dialog") modal.close?.();
}

// What is open inside a layer

/** The ones of `names` open inside `content`. `shared` has the layers that are not old. */
function oldContentsIn(
  content: Element | null,
  names: readonly string[],
  shared: readonly LayerRecord[],
): Element[] {
  return Array.from(content?.querySelectorAll(openContentOf(names)) ?? []).filter(
    (open) => !shared.some((layer) => layer.content() === open),
  );
}

/** Whether a modal or a panel is open inside `content`: a layer that waits for them stays open. */
export const hasOldLayerInside = (content: Element | null, shared: readonly LayerRecord[]) =>
  oldContentsIn(content, [...MODALS, ...PANELS], shared).length > 0;

/**
 * Whether a modal is open inside `content`. A layer that waits for the ones inside leaves the
 * Escape and the presses to it.
 */
export const hasOldModalInside = (content: Element | null, shared: readonly LayerRecord[]) =>
  oldContentsIn(content, MODALS, shared).length > 0;

/**
 * Calls `onClosed` each time that the last one open inside `record` closes or is removed, until
 * `signal` ends. An old layer tells it to nobody.
 */
export function watchOldLayersInside(
  record: LayerRecord,
  shared: readonly LayerRecord[],
  onClosed: () => void,
  signal: AbortSignal,
) {
  let wasOpen = hasOldLayerInside(record.content(), shared);
  const observer = new MutationObserver(() => {
    const isOpen = hasOldLayerInside(record.content(), shared);
    if (wasOpen && !isOpen) onClosed();
    wasOpen = isOpen;
  });
  observer.observe(record.root, {
    subtree: true,
    childList: true,
    attributeFilter: ["data-state"],
  });
  signal.addEventListener("abort", () => observer.disconnect());
}

/**
 * Whether the content of an open modal is inside `content`, by the attributes that the old ones
 * write. A modal of the page with the same two attributes counts too.
 */
export const hasMarkedModalInside = (content: Element | null) =>
  !!content?.querySelector('[aria-modal="true"][data-state="open"]');

type Overlay = HTMLElement & { open?: unknown; close?: () => void; hide?: () => void };

// The ones of `roots` open inside `content`, the one on top first: a nested one comes after
// the one around it in the document, and of two side by side the last one is painted on top.
function openOverlaysIn(content: Element | null, roots: readonly string[]): Overlay[] {
  return Array.from(content?.querySelectorAll(openContentOf(roots)) ?? [])
    .map((open) => open.closest<Overlay>(open.localName.replace(/-content$/, "")))
    .filter((overlay) => overlay !== null)
    .reverse();
}

function close(overlay: Overlay) {
  // Where `open` is a property and not a method, close() also focuses the trigger. The focus
  // is about to leave the content, and an hp-combobox opens again when its input gets it.
  if (typeof overlay.open === "boolean") overlay.open = false;
  else if (overlay.localName === "hp-drawer") overlay.hide?.();
  else overlay.close?.();
}

/**
 * Closes the modals and the panels that are open inside `content`, the one on top first, so that
 * none stays open, with its focus trap or its document listeners, inside a layer that closes.
 * Each one emits its own close event. The focus that was inside one goes back to the element that
 * opened it, or leaves with the layer that closes.
 */
export function closeOldLayersIn(content: Element | null) {
  openOverlaysIn(content, [...MODALS, ...PANELS]).forEach(close);
  // A modal that closes gives focus back to its opener, and an hp-combobox opens when its
  // input gets it. Once is enough: closing a panel that way moves no focus.
  openOverlaysIn(content, PANELS).forEach(close);
}

// The scroll lock

/** The content of each open modal: one that is older than the holders of the lock is not there. */
export const openModalContents = () => Array.from(document.querySelectorAll(openContentOf(MODALS)));

// What the published versions of hp-dialog, hp-alert-dialog and hp-drawer import from `utils`

/**
 * Closes the overlays that are open inside `content`.
 *
 * @deprecated Only published versions of the modals import it. `Layer` closes what it has inside.
 * @internal
 */
export function closeOverlaysIn(content: Element | null) {
  closeOldLayersIn(content);
}

/**
 * Hands a click outside an overlay to the one open on top of it, inside `content`. A dialog or a
 * drawer on top closes, and an alert dialog stays open. Returns whether there was an overlay to
 * take the click.
 *
 * @deprecated Only published versions of the modals import it. `Layer` decides on the presses.
 * @internal
 */
export function dismissOverlayOnTopIn(content: Element | null): boolean {
  const [top] = openOverlaysIn(content, MODALS);
  if (!top) return false;
  if (top.localName !== "hp-alert-dialog") close(top);
  return true;
}
