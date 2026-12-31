/** A cell ("S4", or "S1 from code" for one way of the rule) and its issue, or a few words. */
type KnownFailures = Record<string, string>;

const INNER_STAYS_OPEN = "it closes, and leaves the inner one open";
const OUTER_USES_ESCAPE = "one Escape closes both: it does not look at the inner one";
const NAVIGATION_MENU_INSIDE =
  "one Escape closes both: the inner one gets the key after the outer one";

/**
 * What fails today, for each entry of `subjects/layers.ts`. A test that is here has to fail:
 * when a fix makes it pass, Playwright reports it until its line is removed. Never add a line
 * for something that passed before.
 *
 * It is for every browser. `known-failures-by-browser.ts` has what is different in one.
 */
export const knownFailures: Record<string, KnownFailures> = {
  dialog: {
    S2: "#272",
    "N1 > navigation-menu opened with hover": NAVIGATION_MENU_INSIDE,
    "N6 > navigation-menu": NAVIGATION_MENU_INSIDE,
    "X9 with a slot": "the one in the slot keeps the page locked",
    "X13 opened last": "the popover beside it closes with the same Escape",
    "X13 opened first": "it takes the Escape of the popover that opened after it",
  },

  "dialog without a backdrop": {
    "S1 after a press on the page": "#274",
  },

  "alert-dialog": {
    S2: "#272",
    "S1 after a press on the page": "the press takes the focus out, and then it hears no key",
    "N4 > dialog": "the press is on the outer backdrop, and nothing listens there",
    "N4 > drawer": "the press is on the outer backdrop, and nothing listens there",
    "X9 with a slot": "the one in the slot keeps the page locked",
  },

  drawer: {
    S2: "#272",
    "N1 > navigation-menu opened with hover": NAVIGATION_MENU_INSIDE,
    "N6 > navigation-menu": NAVIGATION_MENU_INSIDE,
    "X9 with a slot": "the one in the slot keeps the page locked",
    "X13 opened last": "the popover beside it closes with the same Escape",
    "X13 opened first": "it takes the Escape of the popover that opened after it",
    X1: "it knows a drawer inside by its tag, and here the second copy has another tag",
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
    "N5 > dialog": INNER_STAYS_OPEN,
    "N5 > alert-dialog": INNER_STAYS_OPEN,
    "N5 > drawer": INNER_STAYS_OPEN,
    "N5 > popover": INNER_STAYS_OPEN,
    "N5 > select": "#278",
    "N5 > combobox": "#278",
    "N5 > navigation-menu": INNER_STAYS_OPEN,
    X2: "a handler of the page that stops the click hides the press",
    X3: "it takes a press that only starts or ends outside for one outside",
    "X6 closes": "the trigger of the popover stops its click, and that hides the press",
    X13: "two of them close with the same Escape",
    "X16 under, focus in it": "it closes with the Escape of the native dialog, which stays open",
    "X16 under, focus on the page":
      "it closes with the Escape of the native dialog, which stays open",
    "X17 pointerdown": "the click that opens it also closes it",
    X18: "the click that opens it also closes it",
    "X1 after a press on its text": "two of them close with the same Escape",
    "X8 focus on the page": "the page gets the Escape that closes it",
  },

  select: {
    S4: "#263",
    S10: "#276",
    S11: "#279",
    X2: "a handler of the page that stops the click hides the press",
    X3: "it takes a press that only starts or ends outside for one outside",
    "X6 closes": "the trigger of the popover stops its click, and that hides the press",
    "X6 opens": "its trigger stops its click, and the popover does not see the press",
    "X8 cancelled by the page": "it closes with an Escape that something else used",
    "X13 opened last": "the popover beside it closes with the same Escape",
    "X13 opened first": "it takes the Escape of the popover that opened after it",
    "X17 pointerdown": "#279",
    X18: "#279",
    "X8 focus on the page": "the page gets the Escape that closes it",
  },

  combobox: {
    S2: "#272",
    S6: "#275",
    "S12 Tab": "#275",
    S10: "#276",
    S11: "#279",
    X2: "a handler of the page that stops the click hides the press",
    "X3 from outside": "it takes a press that only starts or ends outside for one outside",
    "X6 closes": "the trigger of the popover stops its click, and that hides the press",
    "X7 closed": "#291",
    "X8 cancelled by the page": "it closes with an Escape that something else used",
    "X13 opened last": "the popover beside it closes with the same Escape",
    "X13 opened first": "it takes the Escape of the popover that opened after it",
    "X17 pointerdown": "#279",
    X18: "#279",
    "X8 focus on the page": "the page gets the Escape that closes it",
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
    "X6 opens": "its trigger stops its click, and the popover does not see the press",
    "X8 cancelled by the page": "it closes with an Escape that something else used",
    "X13 opened first": "it takes the Escape of the popover that opened after it",
    "X17 pointerdown": "the focus that the press takes to the button closes it",
    "X8 focus on the page": "the page gets the Escape that closes it",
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
    "X8 cancelled by the page": "#300",
    "X13 opened first": "it takes the Escape of the popover that opened after it",
    "X17 pointerdown": "the focus that the press takes to the button closes it",
    "X8 focus on the page": "the page gets the Escape that closes it",
  },

  menubar: {
    S10: "it stays open, and its items still act",
    "S1 opened from code": "it hears Escape only with the focus on it",
    "S9 Escape": "it hears Escape only with the focus on it",
    "X8 cancelled by the page": "it closes with an Escape that something else used",
    X12: "it hears Escape only with the focus on it",
    "X13 opened last": "it hears Escape only with the focus on it",
    "X8 focus on the page": "it hears Escape only with the focus on it",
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
    X1: "it closes with an Escape that something else used",
    X2: "a handler of the page that stops the click hides the press",
    "X3 from outside": "it takes a press that only starts or ends outside for one outside",
    "X6 closes": "the trigger of the popover stops its click, and that hides the press",
    "X6 opens": "the pointer opens it, and the click closes it and is hidden from the popover",
    "X6 its other panel": "the pointer opens the other panel, and the click closes it",
    "X8 cancelled by the page": "#300",
    "X10 press on its text": "it sees only the host of the shadow root, which is outside",
    "X10 nested": "it closes with an Escape that something else used",
    "X13 opened last": "the popover beside it closes with the same Escape",
    "X13 opened first": "it takes the Escape of the popover that opened after it",
    X14: "it closes with the Escape of the popover, and the dialog closes with its own",
    "X17 pointerdown": "the click that opens it also closes it",
    X18: "the click that opens it also closes it",
    "X8 focus on the page": "the page gets the Escape that closes it",
  },

  "hover-card": {
    "N5 > dialog": INNER_STAYS_OPEN,
    "N5 > alert-dialog": INNER_STAYS_OPEN,
    "N5 > drawer": INNER_STAYS_OPEN,
    "N5 > popover": INNER_STAYS_OPEN,
    "N5 > select": INNER_STAYS_OPEN,
    "N5 > combobox": INNER_STAYS_OPEN,
    "N5 > navigation-menu": INNER_STAYS_OPEN,
    "X3 from outside": "it takes a press that only starts or ends outside for one outside",
    "X13 opened first": "it takes the Escape of the popover that opened after it",
    "X17 only a click": "it closes only with a press that starts with pointerdown",
  },

  tooltip: {
    S9: "#283",
    X7: "it closes and opens with the focus of the window",
    "X13 opened first": "it stops the Escape, and the popover does not get it",
  },
};
