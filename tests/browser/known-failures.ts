/** A cell ("S4", or "S1 from code" for one way of the rule) and its issue, or a few words. */
type KnownFailures = Record<string, string>;

/**
 * What fails today, for each entry of `subjects/layers.ts`. A test that is here has to fail:
 * when a fix makes it pass, Playwright reports it until its line is removed. Never add a line
 * for something that passed before.
 */
export const knownFailures: Record<string, KnownFailures> = {
  dialog: {
    S2: "#272",
  },

  "dialog without a backdrop": {
    "S1 after a press on the page": "#274",
  },

  "alert-dialog": {
    S2: "#272",
    "S1 after a press on the page": "the press takes the focus out, and then it hears no key",
  },

  drawer: {
    S2: "#272",
  },

  "drawer without a backdrop": {
    "S1 after a press on the page": "#274",
  },

  popover: {
    S2: "#272",
    S9: "#283",
    S11: "the click that opens it also closes it",
  },

  select: {
    S4: "#263",
    S10: "#276",
    S11: "#279",
  },

  combobox: {
    S2: "#272",
    S6: "#275",
    "S12 Tab": "#275",
    S10: "#276",
    S11: "#279",
  },

  "dropdown-menu": {
    S10: "it stays open, and its items still act",
  },

  "context-menu": {
    S10: "it stays open, and its items still act",
  },

  menubar: {
    S10: "it stays open, and its items still act",
    "S1 opened from code": "it hears Escape only with the focus on it",
    "S9 Escape": "the move takes the focus out, and it hears Escape only with the focus on it",
  },

  "navigation-menu": {
    S2: "#272",
    "S6 Tab": "it stays open when the focus leaves its panel",
    "S12 Tab": "it stays open when the focus leaves its panel",
    S11: "the click that opens it also closes it",
  },

  "hover-card": {},

  tooltip: {
    S9: "#283",
  },
};
