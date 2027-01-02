/** A cell ("S4", or "S1 from code" for one way of the rule) and its issue, or a few words. */
type KnownFailures = Record<string, string>;

/**
 * What fails today, for each entry of `layers.ts`, `panels.ts` and `lists.ts` of `subjects/`. A
 * test that is here has to fail: when a fix makes it pass, Playwright reports it until its line is
 * removed. Never add a line for something that passed before.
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
    K2: "the keys stop at it",
    K4: "left and right move too",
    K5: "it cancels them",
    "K9 hidden": "it stays highlighted",
    "K9 disabled": "the next item is the second one",
    "K14 the first is hidden": "it starts at it",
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
    K1: "the keys stop at it",
    K2: "the keys stop at it",
    K5: "it cancels them",
    "K6 without the ends": "they go to a disabled option",
    "K9 removed": "aria-activedescendant still names it",
    "K9 the last one": "aria-activedescendant still names it",
    "K9 hidden": "it stays highlighted",
    "K14 the first is hidden": "it starts at it",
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
    "K2 invisible": "the keys do not get past it",
    "K2 inert": "the keys do not get past it",
    "K9 hidden": "the focus goes to <body>",
    "K9 disabled": "the next item is the first one",
  },

  "context-menu": {
    "P8 scaled": "its place is wrong by the scale",
    P10: "it has no data-side",
    "K2 invisible": "the keys do not get past it",
    "K2 inert": "the keys do not get past it",
    "K9 hidden": "the focus goes to <body>",
    "K9 disabled": "the next item is the first one",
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
    "K2 invisible": "the keys do not get past it",
    "K2 inert": "the keys do not get past it",
    "K9 hidden": "the focus goes to <body>",
    "K9 disabled": "the next item is the first one",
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

  "navigation-menu": {
    K2: "the keys do not get past it",
    K3: "left and right are reversed, as in #286",
    K5: "it cancels them",
    K6: "it has no Home and End",
    K9: "the focus goes to <body>",
  },

  "hover-card": {
    P2: "a part of it is out of the window",
    "P4 right to left": "it opens from the left edge",
  },

  tooltip: {},

  tabs: {
    "K2 inert": "the keys do not get past it",
    K3: "#286",
    K5: "it cancels them",
    K8: "#290",
    K9: "the focus goes to <body>, and #290",
    K10: "#290",
  },

  stepper: {
    K2: "the keys do not get past it",
    K3: "left and right are reversed, as in #286",
    K5: "it cancels them",
    "K6 without the ends": "the keys do not leave the item",
    K8: "Tab cannot enter it if its selected step is hidden or inert",
    K9: "the focus goes to <body>",
    K10: "it counts from the selected step, as in #290",
  },

  tree: {
    K2: "the keys do not get past it",
    "K3 inside, right to left": "left and right are reversed, as in #286",
    K5: "it cancels them",
    "K6 without the ends": "the keys do not leave the item",
    "K8 at the start": "Tab cannot enter it if its first or its selected item is hidden",
    "K9 removed": "the focus goes to <body>",
    "K9 the last one": "the focus goes to <body>",
    "K9 hidden": "the focus goes to <body>",
    "K11 a field": "it takes the keys of a field in an item",
  },

  "radio-group": {
    K2: "the keys do not get past it, and select it",
    K3: "left and right are reversed, as in #286",
    K5: "it cancels them",
    "K8 after a change": "Tab cannot enter it if its selected radio is hidden or inert",
    K9: "the focus goes to <body>",
  },

  "radio-group in a toolbar": {
    K4: "up and down change its value",
    K7: "the arrows change its value",
  },

  accordion: {
    "K1 disabled": "the keys do not get past it",
    K2: "the keys do not get past it",
    K5: "it cancels them",
    "K6 without the ends": "the keys do not leave the item",
    K9: "the focus goes to <body>",
  },

  "toggle-group": {
    K3: "left and right are reversed, as in #286",
    K5: "it cancels them",
    K9: "the focus goes to <body>",
  },

  "tag-group": {
    K3: "left and right are reversed, as in #286",
    "K9 hidden": "the focus goes to <body>",
  },

  toolbar: {
    "K2 inert": "#287",
    K3: "left and right are reversed, as in #286",
    K5: "it cancels them",
    "K8 after a change": "#287",
    K9: "the focus goes to <body>",
  },

  "menubar row": {
    "K2 inert": "the keys do not get past it",
    "K8 after a change": "Tab cannot enter it if its last item is inert, as in #287",
    "K9 removed": "the focus goes to <body>",
    "K9 the last one": "the focus goes to <body>",
    "K9 hidden": "the focus goes to <body>",
  },

  command: {
    K2: "only `hidden` is skipped",
  },
};
