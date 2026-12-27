// hp-dialog, hp-alert-dialog and hp-drawer can be nested in the content of each other. Each
// package bundles its own copy of this module, so they share no module state: the DOM tells
// which ones are open, and their public methods close them.
const OPEN_CONTENT = ["hp-dialog", "hp-alert-dialog", "hp-drawer"]
  .map((root) => `${root}-content[data-state="open"]`)
  .join(", ");

type Overlay = HTMLElement & { close?: () => void; hide?: () => void };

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

// The overlays open inside `content`, the one on top first: a nested one comes after the
// one around it in the document, and of two side by side the last one is painted on top.
function openOverlaysIn(content: Element | null): Overlay[] {
  if (!content) return [];
  return Array.from(content.querySelectorAll(OPEN_CONTENT))
    .map((open) => open.closest<Overlay>(open.localName.replace(/-content$/, "")))
    .filter((overlay) => overlay !== null)
    .reverse();
}

function close(overlay: Overlay) {
  if (overlay.localName === "hp-drawer") overlay.hide?.();
  else overlay.close?.();
}

/**
 * Closes the dialogs, alert dialogs and drawers that are open inside `content`, the one on
 * top first, so that none stays open, with its focus trap, inside an overlay that closes.
 * Each one emits its own close event and gives focus back to the element that opened it.
 *
 * @internal
 */
export function closeOverlaysIn(content: Element | null) {
  openOverlaysIn(content).forEach(close);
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
  const [top] = openOverlaysIn(content);
  if (!top) return false;
  if (top.localName !== "hp-alert-dialog") close(top);
  return true;
}
