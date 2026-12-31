// The overlays of packages that do not use `Layer`: an old version, or one that has not moved
// to it yet. They are not in the shared order, so the DOM tells which ones are open.
const OVERLAYS = [
  "hp-dialog",
  "hp-alert-dialog",
  "hp-drawer",
  "hp-popover",
  "hp-select",
  "hp-combobox",
  "hp-dropdown-menu",
  "hp-context-menu",
  "hp-menubar",
  "hp-navigation-menu",
  "hp-hover-card",
  "hp-tooltip",
];

/** The ones that use an Escape wherever the focus is, before the elements get it. */
const TAKES_ANY_ESCAPE = ["hp-hover-card", "hp-tooltip"];

/** The open content of an hp-dialog, hp-alert-dialog or hp-drawer. */
const OPEN_MODAL = '[aria-modal="true"][data-state="open"]';

export interface OldLayer {
  root: Element;
  content: Element;
  takesAnyEscape: boolean;
}

/**
 * The ones in `scopes` that are open and on screen. `shared` has the contents of the layers in
 * the shared order, which are not old.
 */
export function openOldLayers(
  scopes: Iterable<ParentNode>,
  shared: (Element | null)[],
): OldLayer[] {
  // Not a constant of the module: a bundler would keep it in the packages that do not use it.
  const openContent = OVERLAYS.map((name) => `${name}-content[data-state="open"]`).join(", ");
  return Array.from(scopes)
    .flatMap((scope) => Array.from(scope.querySelectorAll(openContent)))
    .filter((content) => !shared.includes(content) && (content.checkVisibility?.() ?? true))
    .flatMap((content) => {
      const name = content.localName.replace(/-content$/, "");
      const root = content.closest(name);
      return root ? [{ root, content, takesAnyEscape: TAKES_ANY_ESCAPE.includes(name) }] : [];
    });
}

export function hasOldModalInside(content: Element | null): boolean {
  return !!content?.querySelector(OPEN_MODAL);
}
