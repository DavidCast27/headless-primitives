// Tabindex that each trigger had when it was disabled.
const savedTabindex = new WeakMap<HTMLElement, string>();

/**
 * Takes a trigger out of the tab sequence while it is disabled, and gives it back the
 * tabindex it had, or "0" if it had none.
 *
 * hp-toolbar writes the tabindex of its items. There the value is not the author's, and
 * the item comes back with "-1" because another one may be the tab stop by then.
 *
 * @internal
 */
export function syncTriggerTabindex(trigger: HTMLElement, disabled: boolean) {
  const inToolbar =
    trigger.matches("[role='button'], [role='combobox']") && trigger.closest("hp-toolbar") !== null;

  if (disabled) {
    const current = trigger.getAttribute("tabindex");
    if (current !== null && !inToolbar) savedTabindex.set(trigger, current);
    trigger.removeAttribute("tabindex");
  } else {
    if (!trigger.hasAttribute("tabindex")) {
      trigger.setAttribute("tabindex", inToolbar ? "-1" : (savedTabindex.get(trigger) ?? "0"));
    }
    // The author can change or remove it from now on.
    savedTabindex.delete(trigger);
  }
}
