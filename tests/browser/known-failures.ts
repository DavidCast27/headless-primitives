/** A cell ("S4", or "S1 from code" for one way of the rule) and its issue, or a few words. */
type KnownFailures = Record<string, string>;

const INNER_STAYS_OPEN = "it closes, and leaves the inner one open";
const INERT_USES_ESCAPE = "it takes the Escape of the modal of the page that makes it inert";
const CLOSES_WITH_INERT = "the inert one closes, so that this one does not close with it";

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
    "X9 with a slot": "the one in the slot keeps the page locked",
    "X13 opened first": "it takes the Escape of the popover that opened after it",
    "X21 focus in it": CLOSES_WITH_INERT,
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
    "X21 focus in it": "it uses every Escape, also with the inert one in it",
  },

  drawer: {
    S2: "#272",
    "X9 with a slot": "the one in the slot keeps the page locked",
    "X13 opened first": "it takes the Escape of the popover that opened after it",
    X1: "it knows a drawer inside by its tag, and here the second copy has another tag",
    "X21 focus in it": CLOSES_WITH_INERT,
  },

  "drawer without a backdrop": {
    "S1 after a press on the page": "#274",
  },

  popover: {
    "X20 around a dialog": "it closes: the dialog in it is not in the shared order of the layers",
  },

  select: {
    S10: "#276",
    S11: "#279",
    X2: "a handler of the page that stops the click hides the press",
    X3: "it takes a press that only starts or ends outside for one outside",
    "X6 closes": "the trigger of the popover stops its click, and that hides the press",
    "X8 cancelled by the page": "it closes with an Escape that something else used",
    "X13 opened last": "the popover beside it takes the Escape",
    "X17 pointerdown": "#279",
    X18: "#279",
    "X8 focus on the page": "the page gets the Escape that closes it",
    X19: INERT_USES_ESCAPE,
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
    "X13 opened last": "the popover beside it takes the Escape",
    "X17 pointerdown": "#279",
    X18: "#279",
    "X8 focus on the page": "the page gets the Escape that closes it",
    X19: INERT_USES_ESCAPE,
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
    "X8 cancelled by the page": "it closes with an Escape that something else used",
    "X13 opened first": "it takes the Escape of the popover that opened after it",
    "X17 pointerdown": "the focus that the press takes to the button closes it",
    "X8 focus on the page": "the page gets the Escape that closes it",
    X19: INERT_USES_ESCAPE,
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
    X19: INERT_USES_ESCAPE,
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
    "X20 around a dialog": "it closes: the dialog in it is not in the shared order of the layers",
  },

  "hover-card": {
    "N5 > dialog": INNER_STAYS_OPEN,
    "N5 > alert-dialog": INNER_STAYS_OPEN,
    "N5 > drawer": INNER_STAYS_OPEN,
    "N5 > popover": INNER_STAYS_OPEN,
    "N5 > select": INNER_STAYS_OPEN,
    "N5 > combobox": INNER_STAYS_OPEN,
    "X3 from outside": "it takes a press that only starts or ends outside for one outside",
    "X13 opened first": "it takes the Escape of the popover that opened after it",
    "X17 only a click": "it closes only with a press that starts with pointerdown",
    X19: INERT_USES_ESCAPE,
  },

  tooltip: {
    S9: "#283",
    X7: "it closes and opens with the focus of the window",
    "X13 opened first": "it stops the Escape, and the popover does not get it",
    X19: INERT_USES_ESCAPE,
  },
};
