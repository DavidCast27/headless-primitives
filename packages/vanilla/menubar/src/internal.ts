import type { HeadlessElement, MenuControllerOptions } from "@headless-primitives/utils";

export type ActivationSource = "pointer" | "enter" | "space";

/** What the controller of every panel does with its items, in a menu or in a submenu. */
export const itemOptions = (
  panel: HeadlessElement,
): Pick<MenuControllerOptions, "itemSelector" | "onActivate"> => ({
  itemSelector: '[role^="menuitem"]',
  onActivate: (item, source) => {
    (item as { activate?(source: ActivationSource, panel: HeadlessElement): void }).activate?.(
      source,
      panel,
    );
  },
});
