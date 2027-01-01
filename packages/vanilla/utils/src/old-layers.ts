import { isWithin } from "./composed-tree.js";
import type { LayerRecord } from "./layer-stack.js";
import { FOCUSED, HINTS, PANELS } from "./overlay-names.js";

// The overlays of packages that do not use `Layer`: an old version, or one that has not moved
// to it yet. They are not in the shared order, so the DOM tells which ones are open.

/** The open content of an hp-dialog, hp-alert-dialog or hp-drawer. */
const OPEN_MODAL = '[aria-modal="true"][data-state="open"]';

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
  // Not a constant of the module: a bundler would keep it in the packages that do not use it.
  const openContent = [...FOCUSED, ...PANELS, ...HINTS]
    .map((name) => `${name}-content[data-state="open"]`)
    .join(", ");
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
 * inside `top` that does not need it, or a hover card or a tooltip, which take any key.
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
        (!FOCUSED.includes(root.localName) && isWithin(content, top.content()))),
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

export function hasOldModalInside(content: Element | null): boolean {
  return !!content?.querySelector(OPEN_MODAL);
}
