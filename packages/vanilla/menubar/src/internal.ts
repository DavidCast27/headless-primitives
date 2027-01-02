import {
  setReference,
  type HeadlessElement,
  type MenuControllerOptions,
} from "@headless-primitives/utils";

export type ActivationSource = "pointer" | "enter" | "space";

/** What the controller of every panel does with its items, in a menu or in a submenu. */
export const itemOptions = (
  panel: HeadlessElement,
): Pick<MenuControllerOptions, "itemSelector" | "onActivate"> => ({
  // In a panel there is a trigger only if there is another menubar, which moves between its own.
  itemSelector: '[role^="menuitem"]:not(hp-menubar-trigger)',
  onActivate: (item, source) => {
    (item as { activate?(source: ActivationSource, panel: HeadlessElement): void }).activate?.(
      source,
      panel,
    );
  },
});

/** Makes the trigger and the panel of a menu or of a submenu refer to each other. */
export function link(trigger: HTMLElement | null, panel: HTMLElement | null) {
  if (trigger) setReference(trigger, "aria-controls", panel);
  if (panel) setReference(panel, "aria-labelledby", trigger);
}
