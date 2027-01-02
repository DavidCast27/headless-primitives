import { IN_THE_PAGE, layers, menubarSub, notLayers, type LayerSubject } from "./layers.js";

/**
 * One panel that code places next to something, for the rules about its place. How it is written
 * and opened is in its layer.
 */
export interface PanelSubject {
  /** The one of its layer: `known-failures.ts` has one block for both. */
  name: string;
  layer: LayerSubject;
  /** The menu around it, which has to be open first. */
  inside?: LayerSubject;
  /** Selector of what the user sees it next to. */
  anchor: string;
  /** It opens at the point of the press and not next to the whole anchor. */
  atPointer?: true;
  /** The side where it opens if there is room. "end" is the one where a line of text ends. */
  opens: "below" | "end";
  /**
   * Whether its CSS lets it scroll. Only then it gets shorter when it fits on no side. One that
   * does not scroll would only lose its last items.
   */
  canScroll: boolean;
  /**
   * Why it stays next to its anchor when it fits on no side, and its end can be out of the window.
   * The others that do not scroll move into view, over the anchor.
   */
  neverCovers?: string;
  /** Rules that say nothing about it, with the reason. */
  skip: Record<string, string>;
}

const layerOf = (name: string) => layers.find((layer) => layer.name === name)!;

const NO_ITEMS = "its content has no items that the arrow keys go through";

const popover: PanelSubject = {
  name: "popover",
  layer: layerOf("popover"),
  anchor: "hp-popover-trigger",
  opens: "below",
  // It would cut what opens inside it.
  canScroll: false,
  skip: { P7: NO_ITEMS },
};

const hoverCard: PanelSubject = {
  name: "hover-card",
  layer: layerOf("hover-card"),
  anchor: "hp-hover-card-trigger",
  opens: "below",
  // It would cut the bridge that the pointer crosses between the trigger and the card.
  canScroll: false,
  neverCovers: "the pointer opens it on its way to click the link, and a scroll does not close it",
  skip: { P7: NO_ITEMS },
};

const select: PanelSubject = {
  name: "select",
  layer: layerOf("select"),
  anchor: "hp-select-trigger",
  opens: "below",
  canScroll: true,
  skip: {},
};

const combobox: PanelSubject = {
  name: "combobox",
  layer: layerOf("combobox"),
  // The field with its border, and not the native input in it.
  anchor: "hp-combobox-input",
  opens: "below",
  canScroll: true,
  skip: {},
};

const dropdownMenu: PanelSubject = {
  name: "dropdown-menu",
  layer: layerOf("dropdown-menu"),
  anchor: "hp-dropdown-menu-trigger",
  opens: "below",
  canScroll: true,
  skip: {},
};

const contextMenu: PanelSubject = {
  name: "context-menu",
  layer: layerOf("context-menu"),
  anchor: "hp-context-menu-trigger",
  atPointer: true,
  opens: "end",
  canScroll: true,
  skip: {
    P6: "a scroll or a new size of the window closes it, and the pointer is not in the page",
  },
};

const menubar: PanelSubject = {
  name: "menubar",
  layer: layerOf("menubar"),
  anchor: "hp-menubar-trigger",
  opens: "below",
  // It would cut its submenus.
  canScroll: false,
  skip: {},
};

const menubarSubmenu: PanelSubject = {
  name: "menubar-sub",
  layer: menubarSub,
  inside: layerOf("menubar"),
  anchor: "hp-menubar-sub-trigger",
  opens: "end",
  canScroll: false,
  skip: {},
};

/** One for each panel that code places. */
export const panels: PanelSubject[] = [
  popover,
  hoverCard,
  select,
  combobox,
  dropdownMenu,
  contextMenu,
  menubar,
  menubarSubmenu,
];

const ONLY_CSS = "only CSS places it: no code looks for room";
const OVER_THE_WINDOW = "it is placed in the window and not next to something";

/** Every other folder of `packages/vanilla`, with the reason why it has no panel. */
export const notPanels: Record<string, string> = {
  // Nothing opens over the page in these, so there is nothing to place.
  ...Object.fromEntries(Object.entries(notLayers).filter(([, reason]) => reason === IN_THE_PAGE)),
  "alert-dialog": OVER_THE_WINDOW,
  dialog: OVER_THE_WINDOW,
  drawer: OVER_THE_WINDOW,
  "navigation-menu": ONLY_CSS,
  styles: "it is only CSS",
  toast: OVER_THE_WINDOW,
  tooltip: ONLY_CSS,
  utils: "it has no component",
};
