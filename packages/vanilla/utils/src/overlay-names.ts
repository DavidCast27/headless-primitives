// The components that open over the page, by how they work. Internal: `utils` does not export it.

/** They can be nested in the content of each other. */
export const MODALS = ["hp-dialog", "hp-alert-dialog", "hp-drawer"];

/**
 * The panels that wait for a click outside or an Escape to close. hp-menubar, hp-hover-card and
 * hp-tooltip are not here: they close when the focus or the pointer leaves them, and for the
 * first two only that emits their event.
 */
export const PANELS = [
  "hp-popover",
  "hp-select",
  "hp-combobox",
  "hp-dropdown-menu",
  "hp-context-menu",
  "hp-navigation-menu",
];

/** The ones that hear an Escape only with the focus in them. */
export const FOCUSED = [...MODALS, "hp-menubar"];

/** The ones that use an Escape wherever the focus is, before the elements get it. */
export const HINTS = ["hp-hover-card", "hp-tooltip"];
