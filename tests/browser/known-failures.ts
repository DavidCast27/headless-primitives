/** A cell ("S4", or "S1 from code" for one way of the rule) and its issue, or a few words. */
type KnownFailures = Record<string, string>;

const INNER_STAYS_OPEN = "it closes, and leaves the inner one open";
const OUTER_USES_ESCAPE = "one Escape closes both: it does not look at the inner one";
const NAVIGATION_MENU_INSIDE =
  "one Escape closes both: the inner one gets the key after the outer one";
const BACKDROP_IS_SMALL =
  "its animation leaves a `transform`, so the backdrop of the inner one does not cover the page";

/**
 * What fails today, for each entry of `subjects/layers.ts`. A test that is here has to fail:
 * when a fix makes it pass, Playwright reports it until its line is removed. Never add a line
 * for something that passed before.
 */
export const knownFailures: Record<string, KnownFailures> = {
  dialog: {
    S2: "#272",
    "N1 > navigation-menu opened with hover": NAVIGATION_MENU_INSIDE,
    "N6 > navigation-menu": NAVIGATION_MENU_INSIDE,
  },

  "dialog without a backdrop": {
    "S1 after a press on the page": "#274",
  },

  "alert-dialog": {
    S2: "#272",
    "S1 after a press on the page": "the press takes the focus out, and then it hears no key",
    "N4 > dialog": "the press is on the outer backdrop, and nothing listens there",
    "N4 > drawer": "the press is on the outer backdrop, and nothing listens there",
  },

  drawer: {
    S2: "#272",
    "N1 > navigation-menu opened with hover": NAVIGATION_MENU_INSIDE,
    "N6 > navigation-menu": NAVIGATION_MENU_INSIDE,
  },

  "drawer without a backdrop": {
    "S1 after a press on the page": "#274",
  },

  popover: {
    S2: "#272",
    S9: "#283",
    S11: "the click that opens it also closes it",
    "N1 > navigation-menu opened with hover": NAVIGATION_MENU_INSIDE,
    "N6 > navigation-menu": NAVIGATION_MENU_INSIDE,
    "N4 > dialog": BACKDROP_IS_SMALL,
    "N4 > alert-dialog": BACKDROP_IS_SMALL,
    "N4 > drawer": BACKDROP_IS_SMALL,
    "N5 > dialog": INNER_STAYS_OPEN,
    "N5 > alert-dialog": INNER_STAYS_OPEN,
    "N5 > drawer": INNER_STAYS_OPEN,
    "N5 > popover": INNER_STAYS_OPEN,
    "N5 > select": "#278",
    "N5 > combobox": "#278",
    "N5 > navigation-menu": INNER_STAYS_OPEN,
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
    "N1 > select": "#300",
    "N1 > combobox": "#300",
    "N2 > select": "#300",
    "N2 > combobox": "#300",
    "N6 > select": "#300",
    "N6 > combobox": "#300",
    "N5 > select": INNER_STAYS_OPEN,
    "N5 > combobox": INNER_STAYS_OPEN,
  },

  "context-menu": {
    S10: "it stays open, and its items still act",
    "N5 > dropdown-menu": INNER_STAYS_OPEN,
    "N5 > context-menu": INNER_STAYS_OPEN,
    "N1 > select": "#300",
    "N1 > combobox": "#300",
    "N2 > select": "#300",
    "N2 > combobox": "#300",
    "N6 > select": "#300",
    "N6 > combobox": "#300",
    "N5 > select": INNER_STAYS_OPEN,
    "N5 > combobox": INNER_STAYS_OPEN,
  },

  menubar: {
    S10: "it stays open, and its items still act",
    "S1 opened from code": "it hears Escape only with the focus on it",
    "S9 Escape": "it hears Escape only with the focus on it",
  },

  "navigation-menu": {
    S2: "#272",
    "S6 Tab": "it stays open when the focus leaves its panel",
    "S12 Tab": "it stays open when the focus leaves its panel",
    S11: "the click that opens it also closes it",
    "N1 > dialog": OUTER_USES_ESCAPE,
    "N1 > alert-dialog": OUTER_USES_ESCAPE,
    "N1 > drawer": OUTER_USES_ESCAPE,
    "N1 > popover": OUTER_USES_ESCAPE,
    "N1 > select": "#300",
    "N1 > combobox": "#300",
    "N1 > navigation-menu": OUTER_USES_ESCAPE,
    "N1 > navigation-menu opened with hover": OUTER_USES_ESCAPE,
    "N2 > dialog": OUTER_USES_ESCAPE,
    "N2 > alert-dialog": OUTER_USES_ESCAPE,
    "N2 > drawer": OUTER_USES_ESCAPE,
    "N2 > popover": OUTER_USES_ESCAPE,
    "N2 > select": "#300",
    "N2 > combobox": "#300",
    "N2 > navigation-menu": OUTER_USES_ESCAPE,
    "N6 > dialog": OUTER_USES_ESCAPE,
    "N6 > alert-dialog": OUTER_USES_ESCAPE,
    "N6 > drawer": OUTER_USES_ESCAPE,
    "N6 > popover": OUTER_USES_ESCAPE,
    "N6 > select": "#300",
    "N6 > combobox": "#300",
    "N6 > navigation-menu": OUTER_USES_ESCAPE,
    "N5 > dialog": INNER_STAYS_OPEN,
    "N5 > alert-dialog": INNER_STAYS_OPEN,
    "N5 > drawer": INNER_STAYS_OPEN,
    "N5 > popover": INNER_STAYS_OPEN,
    "N5 > select": "#278",
    "N5 > combobox": "#278",
    "N5 > dropdown-menu": INNER_STAYS_OPEN,
    "N5 > context-menu": INNER_STAYS_OPEN,
    "N5 > menubar": INNER_STAYS_OPEN,
    "N5 > navigation-menu": INNER_STAYS_OPEN,
  },

  "hover-card": {
    "N5 > dialog": INNER_STAYS_OPEN,
    "N5 > alert-dialog": INNER_STAYS_OPEN,
    "N5 > drawer": INNER_STAYS_OPEN,
    "N5 > popover": INNER_STAYS_OPEN,
    "N5 > select": INNER_STAYS_OPEN,
    "N5 > combobox": INNER_STAYS_OPEN,
    "N5 > navigation-menu": INNER_STAYS_OPEN,
  },

  tooltip: {
    S9: "#283",
  },
};
