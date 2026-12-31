import { isWithin } from "./composed-tree.js";
import type { LayerRecord } from "./layer-stack.js";
import { FOCUSED, HINTS, PANELS } from "./overlay-names.js";

// The overlays of packages that do not use `Layer`: an old version, or one that has not moved
// to it yet. They are not in the shared order, so the DOM tells which ones are open.

/** It closes with every Escape that gets to the document, also one that something has used. */
const TAKES_USED_ESCAPE = 'hp-navigation-menu-content[data-state="open"]';

/** The open content of an hp-dialog, hp-alert-dialog or hp-drawer. */
const OPEN_MODAL = '[aria-modal="true"][data-state="open"]';

/** The ones in `scopes` that are open and on screen. `shared` has the layers that are not old. */
function openOldLayers(scopes: Iterable<ParentNode>, shared: readonly LayerRecord[]) {
  // Not a constant of the module: a bundler would keep it in the packages that do not use it.
  const openContent = [...FOCUSED, ...PANELS, ...HINTS]
    .map((name) => `${name}-content[data-state="open"]`)
    .join(", ");
  return Array.from(scopes)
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
 * inside `top` that does not need it, or a hover card or a tooltip, which take any key.
 */
export function isOldLayerOnTop(
  top: LayerRecord,
  shared: readonly LayerRecord[],
  path: readonly EventTarget[],
): boolean {
  const scopes = [top.root.getRootNode(), ...path].filter(
    (scope) => scope instanceof Document || scope instanceof ShadowRoot,
  );
  return openOldLayers(new Set([document, ...scopes]), shared).some(
    ({ root, content }) =>
      !isWithin(top.root, content) &&
      (path.includes(root) ||
        HINTS.includes(root.localName) ||
        (!FOCUSED.includes(root.localName) && isWithin(content, top.content()))),
  );
}

/** Whether one that is around, on the `path` of an Escape, closes also when the key is used. */
export function hasOldLayerThatTakesUsed(
  path: readonly EventTarget[],
  shared: readonly LayerRecord[],
): boolean {
  return path.some(
    (target) =>
      target instanceof Element &&
      target.matches(TAKES_USED_ESCAPE) &&
      !shared.some((layer) => layer.content() === target),
  );
}

export function hasOldModalInside(content: Element | null): boolean {
  return !!content?.querySelector(OPEN_MODAL);
}
