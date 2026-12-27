// Tabindex that each trigger had when it was disabled.
const savedTabindex = new WeakMap<HTMLElement, string>();

// Where a trigger carries the tabindex to get back outside hp-toolbar while its attribute
// holds the "-1" written for the toolbar. Each package bundles its own copy of this module,
// so the trigger and the toolbar share no module state: the key comes from the global
// symbol registry and the value travels on the element.
const OUTSIDE_TOOLBAR = Symbol.for("headless-primitives.tabindexOutsideToolbar");
type Carrier = Element & { [OUTSIDE_TOOLBAR]?: string | null };

/**
 * Takes a trigger out of the tab sequence while it is disabled, and gives it back the
 * tabindex it had, or "0" if it had none.
 *
 * hp-toolbar writes the tabindex of its items. There the value is not the author's, and
 * the item comes back with "-1" because another one may be the tab stop by then. The
 * toolbar reads what to give back from takeTabindexOutsideToolbar().
 *
 * @internal
 */
export function syncTriggerTabindex(trigger: HTMLElement, disabled: boolean) {
  const inToolbar =
    trigger.matches("[role='button'], [role='checkbox'], [role='combobox'], [role='switch']") &&
    trigger.closest("hp-toolbar") !== null;

  if (disabled) {
    const current = trigger.getAttribute("tabindex");
    if (current !== null && !inToolbar) savedTabindex.set(trigger, current);
    trigger.removeAttribute("tabindex");
  } else {
    if (!trigger.hasAttribute("tabindex")) {
      const own = savedTabindex.get(trigger);
      if (inToolbar) {
        const carrier: Carrier = trigger;
        carrier[OUTSIDE_TOOLBAR] = own ?? carrier[OUTSIDE_TOOLBAR] ?? null;
      }
      trigger.setAttribute("tabindex", inToolbar ? "-1" : (own ?? "0"));
    }
    // The author can change or remove it from now on.
    savedTabindex.delete(trigger);
  }
}

/**
 * For hp-toolbar. If syncTriggerTabindex() wrote the "-1" of an item for the toolbar,
 * returns the tabindex that the item gets back outside a toolbar, or `null` if it had
 * none. Returns `undefined` for any other item. The value is handed over: the next call
 * returns `undefined`.
 *
 * @internal
 */
export function takeTabindexOutsideToolbar(item: Element): string | null | undefined {
  const carrier: Carrier = item;
  const outside = carrier[OUTSIDE_TOOLBAR];
  delete carrier[OUTSIDE_TOOLBAR];
  return outside;
}
