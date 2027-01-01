/** A cell ("S4", or "S1 from code" for one way of the rule) and its issue, or a few words. */
type KnownFailures = Record<string, string>;

const INERT_USES_ESCAPE = "it takes the Escape of the modal of the page that makes it inert";

/**
 * What fails today, for each entry of `subjects/layers.ts`. A test that is here has to fail:
 * when a fix makes it pass, Playwright reports it until its line is removed. Never add a line
 * for something that passed before.
 *
 * It is for every browser. `known-failures-by-browser.ts` has what is different in one.
 */
export const knownFailures: Record<string, KnownFailures> = {
  dialog: {},

  "dialog without a backdrop": {},

  "alert-dialog": {},

  drawer: {},

  "drawer without a backdrop": {},

  popover: {},

  select: {},

  combobox: {},

  "dropdown-menu": {},

  "context-menu": {},

  menubar: {},

  "navigation-menu": {},

  "hover-card": {},

  tooltip: {
    S9: "#283",
    X7: "it closes and opens with the focus of the window",
    "X13 opened first": "it stops the Escape, and the popover does not get it",
    X19: INERT_USES_ESCAPE,
  },
};
