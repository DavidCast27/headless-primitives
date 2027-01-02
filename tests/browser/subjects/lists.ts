/** The items of every list, in order. The id of each one is `<id of the list>-<key>`. */
export const KEYS = ["a", "b", "c", "d"] as const;
export type ItemKey = (typeof KEYS)[number];

/** What the user reads in each one. Three have an "a", and two start with "G". */
const LABELS: Record<ItemKey, string> = { a: "Alpha", b: "Beta", c: "Gamma", d: "Gold" };

export interface ListScene {
  /** More attributes for some items. */
  attributes?: Partial<Record<ItemKey, string>>;
  /** These items go in an inert block of their own. */
  inInert?: ItemKey[];
  /** The selected item. "none" is a value that no item has. */
  selected?: ItemKey | "none";
  /** Only for a list with `orientations`. */
  orientation?: "horizontal" | "vertical";
  /** Only for a list with `canStopAtTheEnds`. */
  stopsAtTheEnds?: boolean;
  /** Its only open panel cannot be closed. Only for a list with `canLock`. */
  locked?: ItemKey;
  /** Goes where the list holds other content: a panel, an item, or beside the items. */
  inner?: string;
  /** Adds the item `<id>-inside` under the first one. Only for a list with `opensInside`. */
  inside?: boolean;
}

/**
 * One list of items that the arrow keys go through, for the rules that run on all of them. The
 * rules never name a component: what is different in one is written here.
 */
export interface ListSubject {
  /** `known-failures.ts` has one block for each name, also if it is a layer or a panel too. */
  name: string;
  /** Its folder in `packages/vanilla`. */
  package: string;
  /** Only if it needs more than its package. */
  with?: string[];
  /** The root has the id `id`. What has the focus while a list is open has `<id>-host`. */
  markup(id: string, scene: ListScene): string;
  /** Selector of an item. */
  item: string;
  /** Selector of what the page removes with an item, if it is not the item alone. */
  unit?: string;
  /** The key that opens it with the focus on its trigger. Without it, `Tab` enters the list. */
  openWith?: string;
  /**
   * Selects an item as the page does, for a list that selects while the user moves. It runs in the
   * page, so it can use nothing from this file.
   */
  selectFromCode?: (root: any, item: HTMLElement) => void;
  /** Only if `selected` of the scene works with it. */
  canSelect?: true;
  /** Only if it has an `orientation` that changes its keys. */
  orientations?: true;
  /** Only if an option of it turns off the way from the last item to the first one. */
  canStopAtTheEnds?: true;
  /** Only if a panel of it can be one that the user cannot close. */
  canLock?: true;
  /** Only if an arrow opens what is under an item and goes there. */
  opensInside?: true;
  /** Only if nothing can be between the list and its items. */
  holdsOnlyItems?: true;
  /** Only if it shows the items that match what the user types. */
  typingFilters?: true;
  /** Only if it has aria-activedescendant and never closes. */
  isAlwaysOpen?: true;
  /** What makes sense in `inner`: a text field, and another list like it. */
  holds: { field?: true; list?: true };
  /** The differences that somebody decided. Any other difference is a fault. */
  expects: {
    /** The arrow for the next item: ArrowRight, or ArrowDown. */
    direction: "horizontal" | "vertical";
    /**
     * The arrows of the other direction. "page": the list leaves them alone. "same": they move too,
     * as its docs say. "used": a menu takes them for its submenus, also where there is none: if the
     * page scrolled with them, the menu would close.
     */
    otherArrows: "page" | "same" | "used";
    /** Where `Tab` stops: at one item, at each one, or at the element that keeps the focus. */
    tabStops: "one" | "each" | "host";
    /** Whether the next one of the last item is the first one. */
    wraps: boolean;
    /** Whether the arrows select the item that they reach. */
    selects: boolean;
    /** Whether they stop at a disabled item, so that a screen reader can say that it is there. */
    reachesDisabled: boolean;
    /**
     * Where the user is after the current item is removed. "neighbour": on the next one that can be
     * used, or on the one before if there is none after it. "start": where the list puts them when
     * it opens, which is the first item here. "panel": on the panel of the menu, where the keys
     * still work.
     */
    afterRemoval: "neighbour" | "start" | "panel";
  };
  /** Rules that say nothing about it, with the reason. */
  skip: Record<string, string>;
  /** Only these rules run on it. See `LayerSubject`. */
  only?: Partial<Record<string, string[]>>;
}

/** The markup of each item, with what the scene says about it. */
const items = (
  id: string,
  { attributes, inInert }: ListScene,
  item: (attributes: string, label: string, key: ItemKey, index: number) => string,
) =>
  KEYS.map((key, index) => {
    const html = item(`id="${id}-${key}" ${attributes?.[key] ?? ""}`, LABELS[key], key, index);
    return inInert?.includes(key) ? `<div inert>${html}</div>` : html;
  }).join("");

const attribute = (name: string, value?: string) => (value ? `${name}="${value}"` : "");

const NO_TYPEAHEAD = "it has no search by typing";
const TYPING_FILTERS = "what the user types filters the list";
const NO_TEXT = "an input method writes only in a text field, and it has none";
const REAL_FOCUS = "the focus is on the item itself, so it has no aria-activedescendant";
const NO_SELECTION = "it has no selected item";
const ONLY_VERTICAL = "it is vertical, and its next item is below in both directions of the text";
const ONLY_OPTIONS = "it holds only options";
const NOT_A_TAB_STOP = "its items are never tab stops: Tab closes it, as the rules S say";

/** A list where the focus is on one of its items, and Tab enters it through that one. */
const ROVING = {
  tabStops: "one",
  wraps: true,
  selects: false,
  reachesDisabled: false,
  afterRemoval: "neighbour",
} as const;

const tabs: ListSubject = {
  name: "tabs",
  package: "tabs",
  markup: (id, scene) => `
    <hp-tabs id="${id}" ${attribute("value", scene.selected)}>
      <hp-tab-list>
        ${items(id, scene, (attributes, label, key) => `<hp-tab ${attributes} value="${key}">${label}</hp-tab>`)}
      </hp-tab-list>
      ${KEYS.map((key) => `<hp-tab-panel value="${key}">${key === "a" ? (scene.inner ?? "") : ""}</hp-tab-panel>`).join("")}
    </hp-tabs>`,
  item: "hp-tab",
  selectFromCode: (root, item) => (root.value = item.getAttribute("value")),
  canSelect: true,
  holds: { field: true, list: true },
  expects: { ...ROVING, direction: "horizontal", otherArrows: "same", selects: true },
  skip: { K12: NO_TYPEAHEAD, K13: NO_TEXT, K14: REAL_FOCUS },
};

const stepper: ListSubject = {
  name: "stepper",
  package: "stepper",
  markup: (id, scene) => `
    <hp-stepper id="${id}" ${attribute("value", scene.selected && String(scene.selected === "none" ? 99 : KEYS.indexOf(scene.selected)))}>
      <hp-stepper-list>
        ${items(id, scene, (attributes, label) => `<hp-stepper-item ${attributes}>${label}</hp-stepper-item>`)}
      </hp-stepper-list>
      ${KEYS.map((key) => `<hp-stepper-panel>${key === "a" ? (scene.inner ?? "") : ""}</hp-stepper-panel>`).join("")}
    </hp-stepper>`,
  item: "hp-stepper-item",
  selectFromCode: (root, item) => (root.value = Number(item.dataset.index)),
  canSelect: true,
  holds: { field: true, list: true },
  expects: { ...ROVING, direction: "horizontal", otherArrows: "same", selects: true },
  skip: {
    K1: "a page cannot disable a step: `linear` does, from the one after the next to the last",
    K12: NO_TYPEAHEAD,
    K13: NO_TEXT,
    K14: REAL_FOCUS,
  },
};

const tree: ListSubject = {
  name: "tree",
  package: "tree",
  markup: (id, scene) => `
    <hp-tree id="${id}" aria-label="Files" ${attribute("selected", scene.selected)}>
      ${items(id, scene, (attributes, label, key) => {
        const inside = `<hp-tree-group><hp-tree-item id="${id}-inside" value="in">In</hp-tree-item></hp-tree-group>`;
        const more = `${scene.inner ?? ""}${scene.inside ? inside : ""}`;
        return `<hp-tree-item ${attributes} value="${key}">${label}${key === "a" ? more : ""}</hp-tree-item>`;
      })}
    </hp-tree>`,
  item: "hp-tree-item",
  canSelect: true,
  opensInside: true,
  holdsOnlyItems: true,
  holds: { field: true, list: true },
  expects: {
    ...ROVING,
    direction: "vertical",
    otherArrows: "used",
    wraps: false,
    reachesDisabled: true,
  },
  skip: {
    K4: "the other arrows open and close its items",
    K12: NO_TYPEAHEAD,
    K13: NO_TEXT,
    K14: REAL_FOCUS,
  },
};

const navigationMenu: ListSubject = {
  name: "navigation-menu",
  package: "navigation-menu",
  markup: (id, scene) => `
    <hp-navigation-menu id="${id}" aria-label="Main" ${scene.inner ? `value="a"` : ""}>
      <hp-navigation-menu-list>
        ${items(
          id,
          scene,
          (attributes, label, key) => `
            <hp-navigation-menu-item value="${key}">
              <hp-navigation-menu-trigger ${attributes}>${label}</hp-navigation-menu-trigger>
              <hp-navigation-menu-content>${key === "a" ? (scene.inner ?? "") : ""}</hp-navigation-menu-content>
            </hp-navigation-menu-item>`,
        )}
      </hp-navigation-menu-list>
    </hp-navigation-menu>`,
  item: "hp-navigation-menu-trigger",
  unit: "hp-navigation-menu-item",
  holdsOnlyItems: true,
  holds: { field: true },
  expects: { ...ROVING, direction: "horizontal", otherArrows: "page", tabStops: "each" },
  skip: { K10: NO_SELECTION, K12: NO_TYPEAHEAD, K13: NO_TEXT, K14: REAL_FOCUS },
};

const radios = (id: string, root: string, scene: ListScene) => `
  <hp-radio-group ${root} aria-label="Size" ${attribute("value", scene.selected)}>
    ${items(id, scene, (attributes, label, key) => `<hp-radio ${attributes} value="${key}">${label}</hp-radio>`)}
    ${scene.inner ?? ""}
  </hp-radio-group>`;

const radioGroup: ListSubject = {
  name: "radio-group",
  package: "radio-group",
  markup: (id, scene) => radios(id, `id="${id}"`, scene),
  item: "hp-radio",
  selectFromCode: (root, item) => (root.value = item.getAttribute("value")),
  canSelect: true,
  holds: { field: true, list: true },
  expects: { ...ROVING, direction: "horizontal", otherArrows: "same", selects: true },
  skip: { K12: NO_TYPEAHEAD, K13: NO_TEXT, K14: REAL_FOCUS },
};

/** There the arrows only move, so that the user gets past the group and keeps the value. */
const radioGroupInToolbar: ListSubject = {
  ...radioGroup,
  name: "radio-group in a toolbar",
  with: ["toolbar"],
  markup: (id, scene) =>
    `<hp-toolbar id="${id}" label="Format">${radios(id, "", scene)}</hp-toolbar>`,
  expects: { ...radioGroup.expects, selects: false },
  skip: {},
  // The others are the ones of the group and of the toolbar. In K4, up and down go through the
  // radios and select none, as WAI-ARIA says for a radio group in a toolbar.
  only: { K: ["K4", "K7"] },
};

const accordion: ListSubject = {
  name: "accordion",
  package: "accordion",
  markup: (id, scene) => `
    <hp-accordion id="${id}" ${scene.locked ? "single-panel" : ""}>
      ${items(id, scene, (attributes, label, key) => {
        const inner = key === "a" ? (scene.inner ?? "") : "";
        return `
          <hp-accordion-item ${inner || scene.locked === key ? "open" : ""}>
            <hp-accordion-trigger ${attributes}>${label}</hp-accordion-trigger>
            <hp-accordion-content>${inner}</hp-accordion-content>
          </hp-accordion-item>`;
      })}
    </hp-accordion>`,
  item: "hp-accordion-trigger",
  unit: "hp-accordion-item",
  canLock: true,
  holds: { field: true, list: true },
  expects: { ...ROVING, direction: "vertical", otherArrows: "page", tabStops: "each" },
  skip: {
    K3: ONLY_VERTICAL,
    K10: NO_SELECTION,
    K12: NO_TYPEAHEAD,
    K13: NO_TEXT,
    K14: REAL_FOCUS,
  },
};

const toggleGroup: ListSubject = {
  name: "toggle-group",
  package: "toggle-group",
  with: ["toggle"],
  markup: (id, scene) => `
    <hp-toggle-group id="${id}" aria-label="Style" ${attribute("value", scene.selected)} ${attribute("orientation", scene.orientation)}>
      ${items(id, scene, (attributes, label, key) => `<hp-toggle ${attributes} value="${key}">${label}</hp-toggle>`)}
      ${scene.inner ?? ""}
    </hp-toggle-group>`,
  item: "hp-toggle",
  canSelect: true,
  orientations: true,
  holds: { field: true, list: true },
  expects: { ...ROVING, direction: "horizontal", otherArrows: "page" },
  skip: { K12: NO_TYPEAHEAD, K13: NO_TEXT, K14: REAL_FOCUS },
};

const tagGroup: ListSubject = {
  name: "tag-group",
  package: "tag-group",
  markup: (id, scene) => `
    <hp-tag-group id="${id}" aria-label="Filters">
      ${items(id, scene, (attributes, label, key) => {
        const inner = key === "a" ? (scene.inner ?? "") : "";
        return `<hp-tag ${attributes} value="${key}"><hp-tag-content>${label}${inner}</hp-tag-content></hp-tag>`;
      })}
    </hp-tag-group>`,
  item: "hp-tag",
  holds: { field: true, list: true },
  expects: { ...ROVING, direction: "horizontal", otherArrows: "same" },
  skip: { K10: NO_SELECTION, K12: NO_TYPEAHEAD, K13: NO_TEXT, K14: REAL_FOCUS },
};

const toolbar: ListSubject = {
  name: "toolbar",
  package: "toolbar",
  markup: (id, scene) => `
    <hp-toolbar id="${id}" label="Format" ${attribute("orientation", scene.orientation)}>
      ${items(id, scene, (attributes, label) => `<button ${attributes}>${label}</button>`)}
    </hp-toolbar>`,
  item: "button",
  orientations: true,
  holds: {},
  expects: { ...ROVING, direction: "horizontal", otherArrows: "page" },
  skip: {
    K10: NO_SELECTION,
    K11: "what is in it is one of its items, and a text field that is one loses its caret keys today",
    K12: NO_TYPEAHEAD,
    K13: NO_TEXT,
    K14: REAL_FOCUS,
  },
};

const menubarRow: ListSubject = {
  name: "menubar row",
  package: "menubar",
  markup: (id, scene) => `
    <hp-menubar id="${id}" aria-label="Main">
      ${items(
        id,
        scene,
        (attributes, label, key) => `
          <hp-menubar-menu value="${key}">
            <hp-menubar-trigger ${attributes}>${label}</hp-menubar-trigger>
            <hp-menubar-content><hp-menubar-item value="one">One</hp-menubar-item></hp-menubar-content>
          </hp-menubar-menu>`,
      )}
    </hp-menubar>`,
  item: "hp-menubar-trigger",
  unit: "hp-menubar-menu",
  holds: {},
  expects: { ...ROVING, direction: "horizontal", otherArrows: "used" },
  skip: {
    K4: "the other arrows open its menus",
    K10: NO_SELECTION,
    K11: "its menus are lists of their own, with the name `menubar`",
    K13: NO_TEXT,
    K14: REAL_FOCUS,
  },
};

/** The focus is on the item, and only while the menu is open. */
const MENU = {
  direction: "vertical",
  otherArrows: "used",
  tabStops: "one",
  wraps: true,
  selects: false,
  reachesDisabled: false,
  afterRemoval: "start",
} as const;

const MENU_SKIPS = {
  K3: ONLY_VERTICAL,
  K8: NOT_A_TAB_STOP,
  K10: NO_SELECTION,
  K13: NO_TEXT,
  K14: REAL_FOCUS,
};

const menubar: ListSubject = {
  name: "menubar",
  package: "menubar",
  markup: (id, scene) => `
    <hp-menubar id="${id}" aria-label="Main">
      <hp-menubar-menu value="file">
        <hp-menubar-trigger>File</hp-menubar-trigger>
        <hp-menubar-content>
          ${items(id, scene, (attributes, label, key) =>
            scene.inside && key === "a"
              ? `<hp-menubar-sub>
                  <hp-menubar-sub-trigger ${attributes}>${label}</hp-menubar-sub-trigger>
                  <hp-menubar-sub-content>
                    <hp-menubar-item id="${id}-inside" value="in">In</hp-menubar-item>
                  </hp-menubar-sub-content>
                </hp-menubar-sub>`
              : `<hp-menubar-item ${attributes} value="${key}">${label}</hp-menubar-item>`,
          )}
          ${scene.inner ?? ""}
        </hp-menubar-content>
      </hp-menubar-menu>
      <hp-menubar-menu value="edit">
        <hp-menubar-trigger>Edit</hp-menubar-trigger>
        <hp-menubar-content><hp-menubar-item value="undo">Undo</hp-menubar-item></hp-menubar-content>
      </hp-menubar-menu>
    </hp-menubar>`,
  item: "hp-menubar-item, hp-menubar-sub-trigger",
  openWith: "ArrowDown",
  opensInside: true,
  holds: { field: true },
  expects: { ...MENU, afterRemoval: "panel" },
  skip: {
    K4: "the other arrows go to the next menu of the row",
    K8: NOT_A_TAB_STOP,
    K10: NO_SELECTION,
    K13: NO_TEXT,
    K14: REAL_FOCUS,
  },
};

const dropdownMenu: ListSubject = {
  name: "dropdown-menu",
  package: "dropdown-menu",
  markup: (id, scene) => `
    <hp-dropdown-menu id="${id}">
      <hp-dropdown-menu-trigger>Menu</hp-dropdown-menu-trigger>
      <hp-dropdown-menu-content>
        ${items(id, scene, (attributes, label, key) => `<hp-dropdown-menu-item ${attributes} value="${key}">${label}</hp-dropdown-menu-item>`)}
        ${scene.inner ?? ""}
      </hp-dropdown-menu-content>
    </hp-dropdown-menu>`,
  item: "hp-dropdown-menu-item",
  openWith: "Enter",
  holds: { field: true },
  expects: MENU,
  skip: MENU_SKIPS,
};

const contextMenu: ListSubject = {
  name: "context-menu",
  package: "context-menu",
  markup: (id, scene) => `
    <hp-context-menu id="${id}">
      <hp-context-menu-trigger><button>Photo</button></hp-context-menu-trigger>
      <hp-context-menu-content>
        ${items(id, scene, (attributes, label, key) => `<hp-context-menu-item ${attributes} value="${key}">${label}</hp-context-menu-item>`)}
        ${scene.inner ?? ""}
      </hp-context-menu-content>
    </hp-context-menu>`,
  item: "hp-context-menu-item",
  openWith: "Shift+F10",
  holds: { field: true },
  expects: MENU,
  skip: MENU_SKIPS,
};

/** The focus stays on another element, which names the current item with aria-activedescendant. */
const ACTIVE_DESCENDANT = {
  direction: "vertical",
  otherArrows: "page",
  tabStops: "host",
  wraps: true,
  selects: false,
  reachesDisabled: false,
  afterRemoval: "start",
} as const;

const select: ListSubject = {
  name: "select",
  package: "select",
  markup: (id, scene) => `
    <hp-select id="${id}" placeholder="Pick" ${attribute("value", scene.selected)}>
      <hp-select-trigger id="${id}-host"><hp-select-value></hp-select-value></hp-select-trigger>
      <hp-select-content>
        ${items(id, scene, (attributes, label, key) => `<hp-select-item ${attributes} value="${key}">${label}</hp-select-item>`)}
      </hp-select-content>
    </hp-select>`,
  item: "hp-select-item",
  openWith: "Enter",
  canSelect: true,
  holds: {},
  expects: ACTIVE_DESCENDANT,
  skip: { K3: ONLY_VERTICAL, K11: ONLY_OPTIONS, K12: NO_TYPEAHEAD, K13: NO_TEXT },
};

const combobox: ListSubject = {
  name: "combobox",
  package: "combobox",
  markup: (id, scene) => `
    <hp-combobox id="${id}">
      <hp-combobox-input><input id="${id}-host" type="text" aria-label="Word"></hp-combobox-input>
      <hp-combobox-content>
        ${items(id, scene, (attributes, label, key) => `<hp-combobox-option ${attributes} value="${key}">${label}</hp-combobox-option>`)}
      </hp-combobox-content>
    </hp-combobox>`,
  item: "hp-combobox-option",
  typingFilters: true,
  holds: {},
  expects: ACTIVE_DESCENDANT,
  skip: {
    K3: ONLY_VERTICAL,
    K10: "with an option selected, the list shows only the ones that match its text",
    K11: ONLY_OPTIONS,
    K12: TYPING_FILTERS,
  },
};

const command: ListSubject = {
  name: "command",
  package: "command",
  markup: (id, scene) => `
    <hp-command id="${id}" label="Commands" ${scene.stopsAtTheEnds ? `loop="false"` : ""}>
      <hp-command-input><input id="${id}-host" type="text"></hp-command-input>
      <hp-command-list>
        ${items(id, scene, (attributes, label, key) => `<hp-command-item ${attributes} value="${key}">${label}</hp-command-item>`)}
      </hp-command-list>
    </hp-command>`,
  item: "hp-command-item",
  typingFilters: true,
  isAlwaysOpen: true,
  canStopAtTheEnds: true,
  holds: {},
  // Its value is the current item.
  expects: { ...ACTIVE_DESCENDANT, selects: true },
  skip: {
    K3: ONLY_VERTICAL,
    K10: "its selected item is the current one",
    K11: ONLY_OPTIONS,
    K12: TYPING_FILTERS,
  },
};

/** One for each list. */
export const lists: ListSubject[] = [
  tabs,
  stepper,
  tree,
  navigationMenu,
  radioGroup,
  radioGroupInToolbar,
  accordion,
  toggleGroup,
  tagGroup,
  toolbar,
  menubarRow,
  menubar,
  dropdownMenu,
  contextMenu,
  select,
  combobox,
  command,
];

const CHANGES_A_VALUE = "the arrows change a value there, and go to no item";
const NO_ARROWS = "it uses no arrow key";

/** Every other folder of `packages/vanilla`, with the reason why it has no list. */
export const notLists: Record<string, string> = {
  "alert-dialog": NO_ARROWS,
  "aspect-ratio": NO_ARROWS,
  avatar: NO_ARROWS,
  badge: NO_ARROWS,
  breadcrumb: NO_ARROWS,
  button: NO_ARROWS,
  callout: NO_ARROWS,
  carousel: "the arrows change the slide, and the focus stays where it is",
  checkbox: NO_ARROWS,
  collapsible: NO_ARROWS,
  "color-picker": CHANGES_A_VALUE,
  dialog: NO_ARROWS,
  drawer: NO_ARROWS,
  field: NO_ARROWS,
  fieldset: NO_ARROWS,
  "hover-card": NO_ARROWS,
  label: NO_ARROWS,
  meter: NO_ARROWS,
  "pin-input": "each box is a text field and a tab stop, and the arrows go on from the caret",
  popover: NO_ARROWS,
  progress: NO_ARROWS,
  resizable: CHANGES_A_VALUE,
  "scroll-area": "the arrows scroll it",
  separator: NO_ARROWS,
  skeleton: NO_ARROWS,
  slider: CHANGES_A_VALUE,
  styles: "it is only CSS",
  switch: NO_ARROWS,
  toast: NO_ARROWS,
  toggle: NO_ARROWS,
  tooltip: NO_ARROWS,
  utils: "it has no component",
  "visually-hidden": NO_ARROWS,
};
