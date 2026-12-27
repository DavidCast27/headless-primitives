// hp-dialog, hp-alert-dialog and hp-drawer can be nested in the content of each other. Each
// package bundles its own copy of this module, so they share no module state: the DOM tells
// which ones are open, and their public methods close them.
const MODALS = ["hp-dialog", "hp-alert-dialog", "hp-drawer"];

// The panels that wait for a click outside or an Escape to close. hp-menubar, hp-hover-card
// and hp-tooltip are not here: they close when the focus or the pointer leaves them, and for
// the first two only that emits their event.
const PANELS = [
  "hp-popover",
  "hp-select",
  "hp-combobox",
  "hp-dropdown-menu",
  "hp-context-menu",
  "hp-navigation-menu",
];

type Overlay = HTMLElement & { open?: unknown; close?: () => void; hide?: () => void };

/**
 * The first `name` element of `root` that is its own, and not the one of a component of the
 * same kind nested in it. `querySelector()` returns the part of the nested component when
 * that one comes first in the markup.
 *
 * @internal
 */
export function ownPart(root: HTMLElement, name: string): HTMLElement | null {
  const parts = Array.from(root.querySelectorAll<HTMLElement>(name));
  return parts.find((part) => part.closest(root.localName) === root) ?? null;
}

// The ones of `roots` open inside `content`, the one on top first: a nested one comes after
// the one around it in the document, and of two side by side the last one is painted on top.
function openOverlaysIn(content: Element | null, roots: string[]): Overlay[] {
  if (!content) return [];
  const selector = roots.map((root) => `${root}-content[data-state="open"]`).join(", ");
  return Array.from(content.querySelectorAll(selector))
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
 * Closes the dialogs, alert dialogs, drawers and floating panels (popovers, selects, menus)
 * that are open inside `content`, the one on top first, so that none stays open, with its
 * focus trap or its document listeners, inside an overlay that closes. Each one emits its
 * own close event. The focus that was inside one goes back to the element that opened it,
 * or leaves with the overlay that closes.
 *
 * @internal
 */
export function closeOverlaysIn(content: Element | null) {
  openOverlaysIn(content, [...MODALS, ...PANELS]).forEach(close);
  // A modal that closes gives focus back to its opener, and an hp-combobox opens when its
  // input gets it. Once is enough: closing a panel that way moves no focus.
  openOverlaysIn(content, PANELS).forEach(close);
}

/**
 * Hands a click outside an overlay to the one open on top of it, inside `content`. The
 * backdrop of a nested overlay does not get that click: the content around it is its
 * containing block (it has a transform), so that backdrop is only as big as the content.
 *
 * A dialog or a drawer on top closes. An alert dialog does not close on a click outside,
 * so nothing does. Returns whether there was an overlay to take the click.
 *
 * @internal
 */
export function dismissOverlayOnTopIn(content: Element | null): boolean {
  const [top] = openOverlaysIn(content, MODALS);
  if (!top) return false;
  if (top.localName !== "hp-alert-dialog") close(top);
  return true;
}
