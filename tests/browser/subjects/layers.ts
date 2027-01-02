import type { LayerOnPage } from "../lib/layer.js";

interface MarkupOptions {
  /** Goes in the content, in a place where it covers no part of this layer. */
  inner?: string;
  /** Adds a text field to a layer that has none by default. */
  withField?: boolean;
  /** The tag of an item of the menu around it, for a layer whose trigger is that item. */
  item?: string;
  /** Adds a second panel, only to a layer with `canHaveOther`. */
  withOther?: boolean;
  /** Adds this many items to a list or a menu. */
  moreItems?: number;
}

/**
 * One layer, for the rules that run on all of them. The rules never name a component: what is
 * different in one is written here.
 */
export interface LayerSubject {
  name: string;
  /** Its folder in `packages/vanilla`. */
  package: string;
  /**
   * The parts have the ids `<id>`, `<id>-trigger` (what takes the focus), `<id>-content`,
   * `<id>-text` (plain text in the content) and, if the layer has them, `<id>-first`,
   * `<id>-last` (its first and last tab stops), `<id>-field` and `<id>-choice`. A second panel
   * has `<id>-other-trigger` and `<id>-other-content`.
   */
  markup(id: string, options?: MarkupOptions): string;
  /** Opens it as a user does. If it opens in more than one way, with the keyboard. */
  open(layer: LayerOnPage): Promise<void>;
  /** Only if it also opens when the pointer is on its trigger. */
  openWithHover?(layer: LayerOnPage): Promise<void>;
  /** Moves the focus to the content, only if opening leaves it outside or on the container. */
  focusInside?(layer: LayerOnPage): Promise<void>;
  /** The two run in the page, so they can use nothing from this file. */
  openFromCode: (root: any) => void;
  closeFromCode: (root: any) => void;
  /**
   * Only for a layer that closes when the press starts: a button of the page can close it only with
   * this method. The click of the button always finds it closed, and would open it again.
   */
  toggleFromCode?: (root: any) => void;
  /** Only if a press on another trigger of it changes the panel. */
  canHaveOther?: true;
  /** Only if it also opens when its trigger gets the focus. */
  opensOnFocus?: true;
  /** The part where an input method can write. */
  textField?: "field" | "trigger";
  /** Where the focus is after Escape. The other one is "before": the element that had it. */
  returnsFocusTo: "trigger" | "before";
  /** `detail` tells it from the other events of the same type. */
  closeEvent: { type: string; detail?: Record<string, unknown>; fromCode: boolean };
  /** The differences that somebody decided. Any other difference is a fault. */
  expects: {
    /** "block": it uses the key and stays open. */
    escape: "close" | "block";
    /** "block": its backdrop takes the press. "ignore": the press does nothing to it. */
    outsidePress: "close" | "block" | "ignore";
    /** What happens when `Tab` goes past its last element. */
    tabOut: "close" | "stay" | "trap";
    /** What a press on its trigger does. */
    triggerPress: "toggle" | "open" | "nothing";
    /** The event of the press that closes it. */
    pressEvent: "click" | "pointerdown";
    /** What a scroll of the page does. */
    scroll: "close" | "stay";
    /** Whether another layer makes sense in its content. */
    contains: boolean;
    /** Only if it also closes with an Escape that something else uses. */
    closesWithOthers?: true;
  };
  /** Only if `contains` is false: the few layers that do go in it, and why no other one does. */
  holds?: { only: string[]; reason: string };
  /** Rules that say nothing about it, with the reason. */
  skip: Record<string, string>;
  /**
   * Only these rules run on it, for each letter of rules. A letter that is not here is an
   * error: whoever adds a group of rules has to decide which ones are worth running.
   */
  only?: Partial<Record<string, string[]>>;
}

/** Content that can hold anything. */
const panel = (id: string, inner?: string, extra = "") => `
  <div class="panel-body">
    <button id="${id}-first" class="first">First</button>
    <input id="${id}-field" class="field" aria-label="Field">
    ${inner ? `<div class="slot">${inner}</div>` : ""}
    <p id="${id}-text" class="text">Plain text</p>
    ${extra}
    <button id="${id}-last" class="last">Last</button>
  </div>`;

/** The items of a list or a menu. */
const items = (
  tag: string,
  id: string,
  { inner = "", withField, moreItems = 0 }: MarkupOptions = {},
) => `
  <div id="${id}-text" role="presentation">Fruits</div>
  ${withField ? `<input id="${id}-field" aria-label="Field">` : ""}
  <${tag} value="apple">Apple</${tag}>
  ${inner}
  <${tag} id="${id}-choice" value="banana">Banana</${tag}>
  ${Array.from({ length: moreItems }, (_, n) => `<${tag} value="item-${n}">Item ${n}</${tag}>`).join("")}`;

const clickTrigger = (layer: LayerOnPage) => layer.trigger.click();
const hoverTrigger = (layer: LayerOnPage) => layer.trigger.hover();
/** A press on a button gives it no focus in Safari. */
const clickField = (layer: LayerOnPage) => layer.part("field").click();
const pressArrowDown = (layer: LayerOnPage) => layer.page.keyboard.press("ArrowDown");

const ONLY_THE_TRIGGER_IS_DISABLED = "the component has no `disabled`, only its trigger";
const A_MENU_HOLDS_ITEMS = "a menu holds only items, and what opens from one of them";
const FIELDS_IN_A_MENU = `${A_MENU_HOLDS_ITEMS}. A select or a combobox in it is not supported, as #300 says, but one Escape still closes one layer`;
const BACKDROP_COVERS_THE_PAGE = "the backdrop covers the controls of the page";

/** The parts that dialog, alert-dialog and drawer share. */
const modal = (
  name: "dialog" | "alert-dialog" | "drawer",
  {
    attributes = "",
    contentClass = "panel",
    backdrop = true,
    extra = (_id: string): string => "",
  } = {},
): Pick<LayerSubject, "package" | "markup" | "open" | "focusInside" | "textField"> &
  Pick<LayerSubject, "returnsFocusTo"> => ({
  package: name,
  markup: (id, { inner } = {}) => `
    <hp-${name} id="${id}" ${attributes}>
      <hp-${name}-trigger><button id="${id}-trigger">Open</button></hp-${name}-trigger>
      ${backdrop ? `<hp-${name}-backdrop></hp-${name}-backdrop>` : ""}
      <hp-${name}-content id="${id}-content" class="${contentClass}">
        ${panel(id, inner, extra(id))}
      </hp-${name}-content>
    </hp-${name}>`,
  open: clickTrigger,
  focusInside: clickField,
  textField: "field",
  returnsFocusTo: "trigger",
});

const MODAL_EXPECTS = {
  escape: "close",
  outsidePress: "close",
  tabOut: "trap",
  triggerPress: "open",
  pressEvent: "click",
  scroll: "stay",
  contains: true,
} as const;

const dialog: LayerSubject = {
  ...modal("dialog"),
  name: "dialog",
  openFromCode: (root) => root.open(),
  closeFromCode: (root) => root.close(),
  closeEvent: { type: "hp-close", fromCode: true },
  expects: MODAL_EXPECTS,
  skip: { S4: BACKDROP_COVERS_THE_PAGE, S10: ONLY_THE_TRIGGER_IS_DISABLED },
};

const DRAWER = { attributes: `position="left"`, contentClass: "" };

const drawer: LayerSubject = {
  ...modal("drawer", DRAWER),
  name: "drawer",
  openFromCode: (root) => root.show(),
  closeFromCode: (root) => root.hide(),
  closeEvent: { type: "hp-hide", fromCode: true },
  expects: MODAL_EXPECTS,
  skip: { S4: BACKDROP_COVERS_THE_PAGE, S10: ONLY_THE_TRIGGER_IS_DISABLED },
};

const alertDialog: LayerSubject = {
  ...modal("alert-dialog", {
    extra: (id) =>
      `<hp-alert-dialog-cancel id="${id}-choice" class="cancel">Cancel</hp-alert-dialog-cancel>`,
  }),
  name: "alert-dialog",
  openFromCode: (root) => root.open(),
  closeFromCode: (root) => root.close(),
  closeEvent: { type: "hp-close", fromCode: true },
  expects: { ...MODAL_EXPECTS, escape: "block", outsidePress: "block" },
  skip: {
    S4: BACKDROP_COVERS_THE_PAGE,
    S7: "Escape does not close it",
    N2: "Escape does not close it",
    S10: ONLY_THE_TRIGGER_IS_DISABLED,
  },
};

const popover: LayerSubject = {
  name: "popover",
  package: "popover",
  markup: (id, { inner } = {}) => `
    <hp-popover id="${id}">
      <hp-popover-trigger><button id="${id}-trigger">Open</button></hp-popover-trigger>
      <hp-popover-content id="${id}-content" class="panel">${panel(id, inner)}</hp-popover-content>
    </hp-popover>`,
  open: clickTrigger,
  focusInside: clickField,
  openFromCode: (root) => root.open(),
  closeFromCode: (root) => root.close(),
  textField: "field",
  returnsFocusTo: "trigger",
  closeEvent: { type: "hp-close", fromCode: true },
  expects: {
    escape: "close",
    outsidePress: "close",
    tabOut: "stay",
    triggerPress: "toggle",
    pressEvent: "click",
    scroll: "close",
    contains: true,
  },
  skip: { S10: ONLY_THE_TRIGGER_IS_DISABLED },
};

const select: LayerSubject = {
  name: "select",
  package: "select",
  markup: (id, { moreItems } = {}) => `
    <hp-select id="${id}" placeholder="Pick">
      <hp-select-trigger id="${id}-trigger"><hp-select-value></hp-select-value></hp-select-trigger>
      <hp-select-content id="${id}-content" class="list">
        ${items("hp-select-item", id, { moreItems })}
      </hp-select-content>
    </hp-select>`,
  open: clickTrigger,
  openFromCode: (root) => root.openSelect(),
  closeFromCode: (root) => root.close(),
  returnsFocusTo: "trigger",
  closeEvent: { type: "hp-close", fromCode: true },
  expects: {
    escape: "close",
    outsidePress: "close",
    tabOut: "close",
    triggerPress: "toggle",
    pressEvent: "click",
    scroll: "close",
    contains: false,
  },
  holds: { only: [], reason: "its content is a list of options" },
  skip: { S2: "it has no text field" },
};

const combobox: LayerSubject = {
  name: "combobox",
  package: "combobox",
  markup: (id, { moreItems } = {}) => `
    <hp-combobox id="${id}" placeholder="Search">
      <hp-combobox-input><input id="${id}-trigger" type="text" aria-label="Fruit"></hp-combobox-input>
      <hp-combobox-content id="${id}-content" class="list">
        ${items("hp-combobox-option", id, { moreItems })}
      </hp-combobox-content>
    </hp-combobox>`,
  open: clickTrigger,
  opensOnFocus: true,
  openFromCode: (root) => root.openCombobox(),
  closeFromCode: (root) => root.close(),
  textField: "trigger",
  returnsFocusTo: "trigger",
  closeEvent: { type: "hp-close", fromCode: true },
  expects: {
    escape: "close",
    outsidePress: "close",
    tabOut: "close",
    triggerPress: "open",
    pressEvent: "click",
    scroll: "close",
    contains: false,
  },
  holds: { only: [], reason: "its content is a list of options" },
  skip: {},
};

const dropdownMenu: LayerSubject = {
  name: "dropdown-menu",
  package: "dropdown-menu",
  markup: (id, options) => `
    <hp-dropdown-menu id="${id}">
      <hp-dropdown-menu-trigger id="${id}-trigger">Menu</hp-dropdown-menu-trigger>
      <hp-dropdown-menu-content id="${id}-content" class="list">
        ${items("hp-dropdown-menu-item", id, options)}
      </hp-dropdown-menu-content>
    </hp-dropdown-menu>`,
  open: clickTrigger,
  focusInside: pressArrowDown,
  openFromCode: (root) => root.openMenu(),
  closeFromCode: (root) => root.close(),
  toggleFromCode: (root) => root.toggle(),
  textField: "field",
  returnsFocusTo: "trigger",
  closeEvent: { type: "hp-close", fromCode: true },
  expects: {
    escape: "close",
    outsidePress: "close",
    tabOut: "close",
    triggerPress: "toggle",
    pressEvent: "pointerdown",
    scroll: "close",
    contains: false,
  },
  holds: {
    only: ["dropdown-menu", "tooltip", "select", "combobox"],
    reason: FIELDS_IN_A_MENU,
  },
  skip: {},
};

const contextMenu: LayerSubject = {
  name: "context-menu",
  package: "context-menu",
  markup: (id, options) => `
    <hp-context-menu id="${id}">
      <hp-context-menu-trigger>
        <div id="${id}-trigger" class="area">Right click</div>
      </hp-context-menu-trigger>
      <hp-context-menu-content id="${id}-content" class="list">
        ${items("hp-context-menu-item", id, options)}
      </hp-context-menu-content>
    </hp-context-menu>`,
  open: (layer) => layer.trigger.click({ button: "right" }),
  focusInside: pressArrowDown,
  openFromCode: (root) => root.openMenu(),
  closeFromCode: (root) => root.close(),
  toggleFromCode: (root) => root.toggle(),
  textField: "field",
  returnsFocusTo: "before",
  closeEvent: { type: "hp-close", fromCode: true },
  expects: {
    escape: "close",
    outsidePress: "close",
    tabOut: "close",
    triggerPress: "nothing",
    pressEvent: "pointerdown",
    scroll: "close",
    contains: false,
  },
  holds: {
    only: ["dropdown-menu", "context-menu", "tooltip", "select", "combobox"],
    reason: FIELDS_IN_A_MENU,
  },
  skip: {},
};

const menubar: LayerSubject = {
  name: "menubar",
  package: "menubar",
  markup: (id, options) => `
    <hp-menubar id="${id}" aria-label="Main">
      <hp-menubar-menu value="file">
        <hp-menubar-trigger id="${id}-trigger">File</hp-menubar-trigger>
        <hp-menubar-content id="${id}-content" class="list">
          ${items("hp-menubar-item", id, options)}
        </hp-menubar-content>
      </hp-menubar-menu>
      <hp-menubar-menu value="edit">
        <hp-menubar-trigger>Edit</hp-menubar-trigger>
        <hp-menubar-content class="list">
          <hp-menubar-item value="undo">Undo</hp-menubar-item>
        </hp-menubar-content>
      </hp-menubar-menu>
    </hp-menubar>`,
  open: clickTrigger,
  focusInside: pressArrowDown,
  openFromCode: (root) => (root.value = "file"),
  closeFromCode: (root) => (root.value = ""),
  textField: "field",
  returnsFocusTo: "trigger",
  closeEvent: { type: "hp-value-change", detail: { value: "" }, fromCode: false },
  expects: {
    escape: "close",
    outsidePress: "close",
    tabOut: "close",
    triggerPress: "toggle",
    pressEvent: "pointerdown",
    scroll: "stay",
    contains: false,
  },
  holds: { only: ["tooltip", "menubar-sub"], reason: A_MENU_HOLDS_ITEMS },
  skip: {},
};

export const menubarSub: LayerSubject = {
  name: "menubar-sub",
  package: "menubar",
  markup: (id, { moreItems } = {}) => `
    <hp-menubar-sub id="${id}">
      <hp-menubar-sub-trigger id="${id}-trigger">More</hp-menubar-sub-trigger>
      <hp-menubar-sub-content id="${id}-content" class="list">
        ${items("hp-menubar-item", id, { moreItems })}
      </hp-menubar-sub-content>
    </hp-menubar-sub>`,
  async open(layer) {
    while (!(await layer.hasFocusOnTrigger())) await pressArrowDown(layer);
    const direction = await layer.root.evaluate((root) => getComputedStyle(root).direction);
    await layer.page.keyboard.press(direction === "rtl" ? "ArrowLeft" : "ArrowRight");
  },
  openWithHover: hoverTrigger,
  openFromCode: (root) => (root.open = true),
  closeFromCode: (root) => (root.open = false),
  returnsFocusTo: "trigger",
  // It has no event of its own, and no rule about two layers counts them.
  closeEvent: { type: "hp-value-change", fromCode: false },
  expects: {
    escape: "close",
    outsidePress: "close",
    tabOut: "close",
    triggerPress: "open",
    pressEvent: "pointerdown",
    scroll: "stay",
    contains: false,
  },
  holds: { only: [], reason: "one level is enough: each submenu works as the one around it" },
  skip: {},
};

const otherItem = (id: string) => `
  <hp-navigation-menu-item value="company">
    <hp-navigation-menu-trigger id="${id}-other-trigger">Company</hp-navigation-menu-trigger>
    <hp-navigation-menu-content id="${id}-other-content" class="panel">
      <a href="#about">About</a>
    </hp-navigation-menu-content>
  </hp-navigation-menu-item>`;

const navigationMenu: LayerSubject = {
  name: "navigation-menu",
  package: "navigation-menu",
  markup: (id, { inner, withOther } = {}) => `
    <hp-navigation-menu id="${id}" aria-label="Main">
      <hp-navigation-menu-list>
        <hp-navigation-menu-item value="products">
          <hp-navigation-menu-trigger id="${id}-trigger">Products</hp-navigation-menu-trigger>
          <hp-navigation-menu-content id="${id}-content" class="panel">
            ${panel(id, inner)}
          </hp-navigation-menu-content>
        </hp-navigation-menu-item>
        ${withOther ? otherItem(id) : ""}
      </hp-navigation-menu-list>
    </hp-navigation-menu>`,
  // Not with a click: a pointer that is on the trigger for 50 ms opens the panel, and then the
  // click closes it. Which one comes first depends on the speed of the machine.
  async open(layer) {
    await layer.tabToTrigger();
    await layer.page.keyboard.press("Enter");
  },
  openWithHover: hoverTrigger,
  focusInside: clickField,
  canHaveOther: true,
  openFromCode: (root) => root.open("products"),
  closeFromCode: (root) => root.close(),
  textField: "field",
  returnsFocusTo: "trigger",
  closeEvent: { type: "hp-close", fromCode: true },
  expects: {
    escape: "close",
    outsidePress: "close",
    tabOut: "close",
    triggerPress: "toggle",
    pressEvent: "click",
    scroll: "stay",
    contains: true,
  },
  skip: { S10: ONLY_THE_TRIGGER_IS_DISABLED },
};

const hoverCard: LayerSubject = {
  name: "hover-card",
  package: "hover-card",
  // The default delay, 700 ms, only makes the tests slower.
  markup: (id, { inner } = {}) => `
    <hp-hover-card id="${id}" open-delay="50">
      <hp-hover-card-trigger><a id="${id}-trigger" href="#card">Card</a></hp-hover-card-trigger>
      <hp-hover-card-content id="${id}-content" class="panel">
        ${panel(id, inner)}
      </hp-hover-card-content>
    </hp-hover-card>`,
  open: (layer) => layer.tabToTrigger(),
  openWithHover: hoverTrigger,
  focusInside: clickField,
  opensOnFocus: true,
  openFromCode: (root) => (root.open = true),
  closeFromCode: (root) => (root.open = false),
  textField: "field",
  returnsFocusTo: "trigger",
  closeEvent: { type: "hp-open-change", detail: { open: false }, fromCode: false },
  expects: {
    escape: "close",
    outsidePress: "close",
    tabOut: "close",
    triggerPress: "nothing",
    pressEvent: "click",
    scroll: "stay",
    contains: true,
  },
  skip: { S10: "it has no `disabled`" },
};

const tooltip: LayerSubject = {
  name: "tooltip",
  package: "tooltip",
  markup: (id, { withField, item } = {}) => `
    <hp-tooltip id="${id}">
      <hp-tooltip-trigger ${item ? `tabindex="-1"` : ""}>
        ${
          item
            ? `<${item} id="${id}-trigger" value="save">Save</${item}>`
            : withField
              ? `<input id="${id}-trigger" aria-label="Field">`
              : `<button id="${id}-trigger">Save</button>`
        }
      </hp-tooltip-trigger>
      <hp-tooltip-content id="${id}-content">
        <span id="${id}-text">Saves the file</span>
      </hp-tooltip-content>
    </hp-tooltip>`,
  open: (layer) => layer.tabToTrigger(),
  openWithHover: hoverTrigger,
  opensOnFocus: true,
  openFromCode: (root) => root.show(),
  closeFromCode: (root) => root.hide(),
  textField: "trigger",
  returnsFocusTo: "trigger",
  closeEvent: { type: "hp-close", fromCode: true },
  expects: {
    escape: "close",
    // A press closes it only if it takes the focus or the pointer from the trigger.
    outsidePress: "ignore",
    tabOut: "close",
    triggerPress: "nothing",
    pressEvent: "click",
    scroll: "stay",
    contains: false,
    closesWithOthers: true,
  },
  holds: { only: [], reason: "its content is a description" },
  skip: {
    S5: "a press on its text takes the focus from the trigger, and that closes it",
    S10: ONLY_THE_TRIGGER_IS_DISABLED,
  },
};

/** One for each component that opens over the page and closes by itself. */
export const layers: LayerSubject[] = [
  dialog,
  alertDialog,
  drawer,
  popover,
  select,
  combobox,
  dropdownMenu,
  contextMenu,
  menubar,
  navigationMenu,
  hoverCard,
  tooltip,
];

const NO_BACKDROP = {
  expects: { ...MODAL_EXPECTS, outsidePress: "ignore" },
  skip: {},
  // The backdrop makes no difference to the rest.
  only: { S: ["S1", "S3", "S4"], N: [], X: [] },
} satisfies Partial<LayerSubject>;

/** Other markup of a component, for the rules where it makes a difference. */
export const layerVariants: LayerSubject[] = [
  {
    ...dialog,
    ...modal("dialog", { backdrop: false }),
    ...NO_BACKDROP,
    name: "dialog without a backdrop",
  },
  {
    ...drawer,
    ...modal("drawer", { ...DRAWER, backdrop: false }),
    ...NO_BACKDROP,
    name: "drawer without a backdrop",
  },
];

export const allLayers = [...layers, ...layerVariants];

/** What opens only inside a layer of its own component: the rules about one layer say nothing of it. */
const innerLayers: LayerSubject[] = [menubarSub];

/** The layers that are tried inside `outer`: all of them, or the ones that it names. */
export function layersInside({ name, expects, holds }: LayerSubject) {
  if (expects.contains) return layers;
  if (!holds) throw new Error(`Say in "holds" which layers go in "${name}", and why no other one`);
  const known = [...layers, ...innerLayers];
  return holds.only.map((inner) => known.find((layer) => layer.name === inner)!);
}

export const IN_THE_PAGE = "it is part of the page: nothing opens over it";

/** Every other folder of `packages/vanilla`, with the reason why it has no subject. */
export const notLayers: Record<string, string> = {
  accordion: IN_THE_PAGE,
  "aspect-ratio": IN_THE_PAGE,
  avatar: IN_THE_PAGE,
  badge: IN_THE_PAGE,
  breadcrumb: IN_THE_PAGE,
  button: IN_THE_PAGE,
  callout: IN_THE_PAGE,
  carousel: IN_THE_PAGE,
  checkbox: IN_THE_PAGE,
  collapsible: IN_THE_PAGE,
  "color-picker": IN_THE_PAGE,
  command: IN_THE_PAGE,
  field: IN_THE_PAGE,
  fieldset: IN_THE_PAGE,
  label: IN_THE_PAGE,
  meter: IN_THE_PAGE,
  "pin-input": IN_THE_PAGE,
  progress: IN_THE_PAGE,
  "radio-group": IN_THE_PAGE,
  resizable: IN_THE_PAGE,
  "scroll-area": IN_THE_PAGE,
  separator: IN_THE_PAGE,
  skeleton: IN_THE_PAGE,
  slider: IN_THE_PAGE,
  stepper: IN_THE_PAGE,
  styles: "it is only CSS",
  switch: IN_THE_PAGE,
  tabs: IN_THE_PAGE,
  "tag-group": IN_THE_PAGE,
  toast: "it is over the page, but no key, press or move of the focus outside closes it",
  toggle: IN_THE_PAGE,
  "toggle-group": IN_THE_PAGE,
  toolbar: IN_THE_PAGE,
  tree: IN_THE_PAGE,
  utils: "it has no component",
  "visually-hidden": IN_THE_PAGE,
};
