/** A cell ("S4", or "S1 from code" for one way of the rule) and its issue, or a few words. */
type KnownFailures = Record<string, string>;

/**
 * What fails today, for each entry of `subjects/layers.ts` and `subjects/panels.ts`. A test that
 * is here has to fail: when a fix makes it pass, Playwright reports it until its line is removed.
 * Never add a line for something that passed before.
 *
 * It is for every browser. `known-failures-by-browser.ts` has what is different in one.
 */
export const knownFailures: Record<string, KnownFailures> = {
  dialog: {},

  "dialog without a backdrop": {},

  "alert-dialog": {},

  drawer: {},

  "drawer without a backdrop": {},

  popover: {
    P2: "a part of it is out of the window",
    "P4 right to left": "it opens from the left edge",
  },

  select: {
    P2: "#269",
    P3: "the container cuts it, as in #267",
    "P4 right to left": "it opens from the left edge",
    "P7 in a container": "the container scrolls to the item, as in #267",
    "P7 with a smooth scroll": "the container scrolls to the item, as in #267",
  },

  combobox: {
    P1: "#269",
    P2: "#269",
    P3: "the container cuts it, as in #267",
    "P4 left to right": "#294",
    "P4 right to left": "it opens from the left edge, and #294",
    "P5 left to right": "#269 and #294",
    "P5 right to left": "#294",
    "P5 wide": "#269 and #294",
    P6: "#294",
    "P7 in a container": "the container scrolls to the item, as in #267",
    "P7 with a smooth scroll": "the container scrolls to the item, as in #267",
    "P8 moved": "#294",
    "P8 scaled": "its place is wrong by the scale, and #294",
    P10: "#269",
    P11: "#294",
  },

  "dropdown-menu": {
    P2: "#267",
    P3: "#267",
    "P5 in a container": "it moves past the start of the container, which cuts it",
    "P5 wide": "it only tries the two edges of its anchor",
    "P7 in a container": "#267",
    "P7 with a smooth scroll": "#267",
    "P8 scaled": "its place is wrong by the scale",
    P10: "it has no data-side",
  },

  "context-menu": {
    "P8 scaled": "its place is wrong by the scale",
    P10: "it has no data-side",
  },

  menubar: {
    P2: "a part of it is out of the window",
    P3: "the container cuts it, as in #267",
    "P5 in a container": "it moves past the start of the container, which cuts it",
    "P5 wide": "it only tries the two edges of its anchor",
    "P7 in a container": "the container scrolls to the item, as in #267",
    "P7 with a smooth scroll": "the container scrolls to the item, as in #267",
    "P8 scaled": "its place is wrong by the scale",
    P10: "it has no data-side",
  },

  "menubar-sub": {
    P2: "a part of it is out of the window",
    P3: "the container cuts it, as in #267",
    "P5 in a container": "it moves past the start of the container, which cuts it",
    "P5 wide": "it only tries the two sides of its anchor",
    "P7 in a container": "the container scrolls to the item, as in #267",
    "P7 with a smooth scroll": "the container scrolls to the item, as in #267",
    "P8 scaled": "its place is wrong by the scale",
    P10: "it has no data-side",
  },

  "navigation-menu": {},

  "hover-card": {
    P2: "a part of it is out of the window",
    "P4 right to left": "it opens from the left edge",
  },

  tooltip: {},
};
