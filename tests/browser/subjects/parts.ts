import { EMPTY } from "../lib/layer.js";
import type { PartsOnPage } from "../lib/parts.js";

interface Step {
  /** What the user does. Only what has no control for the user does it from code. */
  act(parts: PartsOnPage): Promise<unknown>;
  /**
   * What tells that it did something: the name of a part, an attribute and its value. Only an event
   * or the value of a field can go without it.
   */
  shows?: [part: string, attribute: string, value: string];
  /** The part that leaves the page, a moment later. */
  removes?: string;
}

/**
 * One component with parts, for the rules that run on all of them. The rules never name a component
 * and never say what a part has to look like: they compare with one that nothing happened to.
 */
export interface PartsSubject {
  name: string;
  /** Its folder in `packages/vanilla`. */
  package: string;
  /**
   * ` @name` names a part. There is always a `root`. `trigger` is the part that is replaced, and
   * also `content` if there is one. `<inner>` is where another one goes, in a place that can be
   * used after the first step. The rules also try it before the trigger: they move there the part
   * that holds it, or put it in `<early-inner>` if the order of the parts says something.
   */
  markup: string;
  /** What its parts need to be in reach of the pointer. */
  css?: string;
  /**
   * What its user does, with the real mouse and keyboard. After the last step it is ready for the
   * first one again.
   */
  steps: Step[];
  /** The attributes of the root, or of its parts, say what the first step did. So a copy has it. */
  isCopiedInUse?: true;
  /**
   * What one of its parts says before it is used. For one that is used only through an element of
   * the browser: its steps do the same without the component.
   */
  atRest?: string;
  /** The pointer over it is what keeps it open. */
  isOpenedByPointer?: true;
  /** It closes when it is moved, by design. */
  isClosedByMove?: true;
  /** It makes its trigger itself, always after what is inside. So M6 has only that way. */
  isTriggerLast?: true;
  /** The browser undoes the first step in everything that is moved. */
  isResetByMove?: true;
  /**
   * While the focus is in the one inside, the tab stop of the outer one is the item that holds it,
   * as with any other content of an item.
   */
  isInnerInItem?: true;
  /** The property of the root that has its value, if it is not `value`. */
  value?: string;
  /** Rules that say nothing about it, with the reason. */
  skip: Record<string, string>;
  /** Only these rules run on it, for each letter of rules. */
  only?: Partial<Record<string, string[]>>;
}

const click = (part: string) => (parts: PartsOnPage) => parts.part(part).click();
const pressEscape = (parts: PartsOnPage) => parts.page.keyboard.press("Escape");
/** Gives it the focus first: what is moved loses it. */
const press = (key: string, part: string) => (parts: PartsOnPage) => parts.part(part).press(key);
const write = (text: string, part: string) => (parts: PartsOnPage) => parts.part(part).fill(text);
/** For a field that starts with the text of its value, and has none after the last step. */
const clickAndEmpty = (part: string) => async (parts: PartsOnPage) => {
  await click(part)(parts);
  await write("", part)(parts);
};
const hover = (part: string) => (parts: PartsOnPage) => parts.part(part).hover();
/**
 * Goes to the trigger first, because a copy that is open never had the pointer. The one inside is
 * left for the one around it, which has to stay open.
 */
const leave = async (parts: PartsOnPage) => {
  const { page, id } = parts;
  await parts.part("trigger").hover();
  if (id === "inner") await page.locator('[data-part="outer-text"]').hover();
  else await page.mouse.move(...EMPTY);
};
const pressSlider =
  (key: string, part = "root") =>
  (parts: PartsOnPage) =>
    parts.part(part).getByRole("slider").press(key);

const isOpen: NonNullable<Step["shows"]> = ["content", "data-state", "open"];
const isClosed: Step["shows"] = ["content", "data-state", "closed"];

/** The parts that dialog, alert-dialog and drawer share. */
const modal = (
  name: string,
  buttons: string,
): Pick<PartsSubject, "name" | "package" | "markup"> => ({
  name,
  package: name,
  markup: `
    <hp-${name} @root>
      <hp-${name}-trigger @trigger><button>Open</button></hp-${name}-trigger>
      <hp-${name}-backdrop @backdrop></hp-${name}-backdrop>
      <hp-${name}-content @content>
        <hp-${name}-title @title>Title</hp-${name}-title>
        <hp-${name}-description @description>Description</hp-${name}-description>
        <inner></inner>
        ${buttons}
      </hp-${name}-content>
    </hp-${name}>`,
});

const modalSteps = (close: string): Step[] => [
  { act: click("trigger"), shows: isOpen },
  { act: click(close), shows: isClosed },
  { act: click("trigger"), shows: isOpen },
  { act: pressEscape, shows: isClosed },
];

const dialog: PartsSubject = {
  ...modal("dialog", `<hp-dialog-close @close>Close</hp-dialog-close>`),
  steps: modalSteps("close"),
  skip: {},
};

const drawer: PartsSubject = {
  ...modal("drawer", `<hp-drawer-close @close>Close</hp-drawer-close>`),
  steps: modalSteps("close"),
  skip: {},
};

const alertDialog: PartsSubject = {
  ...modal(
    "alert-dialog",
    `<hp-alert-dialog-cancel @cancel>Cancel</hp-alert-dialog-cancel>
     <hp-alert-dialog-action @action>Accept</hp-alert-dialog-action>`,
  ),
  steps: [
    { act: click("trigger"), shows: isOpen },
    { act: click("cancel"), shows: isClosed },
    { act: click("trigger"), shows: isOpen },
    { act: click("action"), shows: isClosed },
  ],
  skip: {},
};

const popover: PartsSubject = {
  name: "popover",
  package: "popover",
  markup: `
    <hp-popover @root>
      <hp-popover-trigger @trigger><button>Open</button></hp-popover-trigger>
      <hp-popover-content @content>
        <hp-popover-title @title>Title</hp-popover-title>
        <hp-popover-description @description>Description</hp-popover-description>
        <inner></inner>
      </hp-popover-content>
    </hp-popover>`,
  steps: [
    { act: click("trigger"), shows: isOpen },
    { act: click("trigger"), shows: isClosed },
    { act: click("trigger"), shows: isOpen },
    { act: pressEscape, shows: isClosed },
  ],
  skip: {},
};

const tooltip: PartsSubject = {
  name: "tooltip",
  package: "tooltip",
  markup: `
    <hp-tooltip @root show-delay="0" hide-delay="0">
      <hp-tooltip-trigger @trigger><button>Save</button></hp-tooltip-trigger>
      <hp-tooltip-content @content><span @text>Saves the file</span><inner></inner></hp-tooltip-content>
    </hp-tooltip>`,
  steps: [
    { act: hover("trigger"), shows: isOpen },
    { act: leave, shows: isClosed },
  ],
  isOpenedByPointer: true,
  isClosedByMove: true,
  skip: {},
};

const hoverCard: PartsSubject = {
  name: "hover-card",
  package: "hover-card",
  markup: `
    <hp-hover-card @root open-delay="0" close-delay="0">
      <hp-hover-card-trigger @trigger><a href="#card">Card</a></hp-hover-card-trigger>
      <hp-hover-card-content @content><p @text>Content</p><inner></inner></hp-hover-card-content>
    </hp-hover-card>`,
  steps: [
    { act: hover("trigger"), shows: isOpen },
    { act: leave, shows: isClosed },
  ],
  isOpenedByPointer: true,
  isCopiedInUse: true,
  skip: {},
};

const select: PartsSubject = {
  name: "select",
  package: "select",
  markup: `
    <hp-select @root name="fruit" value="apple">
      <hp-select-trigger @trigger><hp-select-value @value></hp-select-value></hp-select-trigger>
      <hp-select-content @content>
        <hp-select-item @apple value="apple">Apple</hp-select-item>
        <inner></inner>
        <hp-select-item @banana value="banana">Banana</hp-select-item>
      </hp-select-content>
    </hp-select>`,
  // Its list cuts off what does not fit, and then the list of the one inside is out of reach.
  css: `hp-select-content { overflow: visible; max-height: none; }`,
  steps: [
    { act: click("trigger"), shows: isOpen },
    { act: click("banana"), shows: ["banana", "aria-selected", "true"] },
    { act: click("trigger"), shows: isOpen },
    { act: click("apple"), shows: ["apple", "aria-selected", "true"] },
  ],
  isCopiedInUse: true,
  skip: {},
};

const combobox: PartsSubject = {
  name: "combobox",
  package: "combobox",
  markup: `
    <hp-combobox @root value="apple">
      <hp-combobox-input @trigger><input @field type="text" aria-label="Fruit"></hp-combobox-input>
      <hp-combobox-content @content>
        <hp-combobox-option @apple value="apple">Apple</hp-combobox-option>
        <inner></inner>
        <hp-combobox-option @banana value="banana">Banana</hp-combobox-option>
      </hp-combobox-content>
    </hp-combobox>`,
  // Its list cuts off what does not fit, and then the list of the one inside is out of reach.
  css: `hp-combobox-content { overflow: visible; max-height: none; }`,
  steps: [
    { act: clickAndEmpty("field"), shows: isOpen },
    { act: click("banana"), shows: isClosed },
    { act: write("app", "field"), shows: isOpen },
    { act: click("apple"), shows: isClosed },
    { act: write("", "field"), shows: isOpen },
    { act: pressEscape, shows: isClosed },
  ],
  isCopiedInUse: true,
  skip: {},
};

const dropdownMenu: PartsSubject = {
  name: "dropdown-menu",
  package: "dropdown-menu",
  markup: `
    <hp-dropdown-menu @root>
      <hp-dropdown-menu-trigger @trigger>Menu</hp-dropdown-menu-trigger>
      <hp-dropdown-menu-content @content>
        <hp-dropdown-menu-label @label>Fruits</hp-dropdown-menu-label>
        <hp-dropdown-menu-item @apple value="apple">Apple</hp-dropdown-menu-item>
        <inner></inner>
      </hp-dropdown-menu-content>
    </hp-dropdown-menu>`,
  steps: [
    { act: click("trigger"), shows: isOpen },
    { act: click("apple"), shows: isClosed },
  ],
  isCopiedInUse: true,
  skip: {},
};

const contextMenu: PartsSubject = {
  name: "context-menu",
  package: "context-menu",
  markup: `
    <hp-context-menu @root>
      <hp-context-menu-trigger @trigger>Right click</hp-context-menu-trigger>
      <hp-context-menu-content @content>
        <hp-context-menu-label @label>Fruits</hp-context-menu-label>
        <hp-context-menu-item @apple value="apple">Apple</hp-context-menu-item>
        <inner></inner>
      </hp-context-menu-content>
    </hp-context-menu>`,
  steps: [
    { act: (parts) => parts.part("trigger").click({ button: "right" }), shows: isOpen },
    { act: click("apple"), shows: isClosed },
  ],
  isCopiedInUse: true,
  skip: {},
};

const menubar: PartsSubject = {
  name: "menubar",
  package: "menubar",
  markup: `
    <hp-menubar @root aria-label="Main">
      <hp-menubar-menu @menu value="file">
        <hp-menubar-trigger @trigger>File</hp-menubar-trigger>
        <hp-menubar-content @content>
          <hp-menubar-sub @sub>
            <hp-menubar-sub-trigger @sub-trigger>More</hp-menubar-sub-trigger>
            <hp-menubar-sub-content @sub-content>
              <hp-menubar-item @banana value="banana">Banana</hp-menubar-item>
            </hp-menubar-sub-content>
          </hp-menubar-sub>
          <inner></inner>
        </hp-menubar-content>
      </hp-menubar-menu>
      <hp-menubar-menu @other-menu value="edit">
        <hp-menubar-trigger @other-trigger>Edit</hp-menubar-trigger>
        <hp-menubar-content @other-content>
          <hp-menubar-item @cherry value="cherry">Cherry</hp-menubar-item>
        </hp-menubar-content>
      </hp-menubar-menu>
    </hp-menubar>`,
  steps: [
    { act: click("trigger"), shows: isOpen },
    { act: click("sub-trigger"), shows: ["sub-content", "data-state", "open"] },
    { act: click("banana"), shows: isClosed },
  ],
  skip: {},
};

const navigationMenu: PartsSubject = {
  name: "navigation-menu",
  package: "navigation-menu",
  markup: `
    <hp-navigation-menu @root aria-label="Main">
      <hp-navigation-menu-list @list>
        <hp-navigation-menu-item @item value="products">
          <hp-navigation-menu-trigger @trigger>Products</hp-navigation-menu-trigger>
          <hp-navigation-menu-content @content><a href="#a">A</a><inner></inner></hp-navigation-menu-content>
        </hp-navigation-menu-item>
        <hp-navigation-menu-item @other-item value="company">
          <hp-navigation-menu-trigger @other-trigger>Company</hp-navigation-menu-trigger>
          <hp-navigation-menu-content @other-content><a href="#b">B</a></hp-navigation-menu-content>
        </hp-navigation-menu-item>
      </hp-navigation-menu-list>
    </hp-navigation-menu>`,
  // Not with a click: a pointer that is on the trigger for 50 ms opens the panel, and then the
  // click closes it.
  steps: [
    { act: press("Enter", "trigger"), shows: isOpen },
    { act: pressEscape, shows: isClosed },
  ],
  skip: {},
};

const collapsible: PartsSubject = {
  name: "collapsible",
  package: "collapsible",
  markup: `
    <hp-collapsible @root>
      <hp-collapsible-trigger @trigger>More</hp-collapsible-trigger>
      <hp-collapsible-content @content>Content<inner></inner></hp-collapsible-content>
    </hp-collapsible>`,
  steps: [
    { act: click("trigger"), shows: isOpen },
    { act: press("Enter", "trigger"), shows: isClosed },
  ],
  isCopiedInUse: true,
  skip: {},
};

const accordion: PartsSubject = {
  name: "accordion",
  package: "accordion",
  markup: `
    <hp-accordion @root>
      <hp-accordion-item @item>
        <hp-accordion-trigger @trigger>First</hp-accordion-trigger>
        <hp-accordion-content @content>Content<inner></inner></hp-accordion-content>
      </hp-accordion-item>
      <hp-accordion-item @other-item>
        <hp-accordion-trigger @other-trigger>Second</hp-accordion-trigger>
        <hp-accordion-content @other-content>Other content</hp-accordion-content>
      </hp-accordion-item>
    </hp-accordion>`,
  steps: [
    { act: click("trigger"), shows: isOpen },
    {
      async act(parts) {
        await parts.part("trigger").press("ArrowDown");
        await parts.page.keyboard.press("Enter");
      },
      shows: ["other-content", "data-state", "open"],
    },
    { act: press("Enter", "other-trigger"), shows: ["other-content", "data-state", "closed"] },
    { act: click("trigger"), shows: isClosed },
  ],
  isCopiedInUse: true,
  skip: {},
};

const tabs: PartsSubject = {
  name: "tabs",
  package: "tabs",
  // With no `value`: the first tab is selected.
  markup: `
    <hp-tabs @root>
      <hp-tab-list @list>
        <hp-tab @first value="first">First</hp-tab>
        <hp-tab @trigger value="second">Second</hp-tab>
      </hp-tab-list>
      <hp-tab-panel @first-content value="first">First panel</hp-tab-panel>
      <hp-tab-panel @content value="second">Second panel<inner></inner></hp-tab-panel>
    </hp-tabs>`,
  steps: [
    { act: click("trigger"), shows: ["content", "data-state", "selected"] },
    { act: press("ArrowLeft", "trigger"), shows: ["first", "data-state", "selected"] },
  ],
  isCopiedInUse: true,
  skip: {},
};

const field: PartsSubject = {
  name: "field",
  package: "field",
  markup: `
    <hp-field @root>
      <hp-field-label @label>Name</hp-field-label>
      <hp-field-control @trigger><input @input></hp-field-control>
      <hp-field-description @content>As in your passport</hp-field-description>
      <hp-field-error @error>It is empty</hp-field-error>
      <inner></inner>
    </hp-field>`,
  atRest: "aria-describedby=<content>",
  steps: [{ act: write("Ada", "input") }, { act: write("", "input") }],
  // The browser copies what the user wrote in a field.
  isCopiedInUse: true,
  skip: {},
};

const fieldset: PartsSubject = {
  name: "fieldset",
  package: "fieldset",
  markup: `
    <hp-fieldset @root>
      <hp-fieldset-legend @trigger>Address</hp-fieldset-legend>
      <input @input>
      <inner></inner>
    </hp-fieldset>`,
  atRest: "aria-labelledby=<trigger>",
  steps: [{ act: write("Ada", "input") }, { act: write("", "input") }],
  // The browser copies what the user wrote in a field.
  isCopiedInUse: true,
  skip: {},
};

const stepper: PartsSubject = {
  name: "stepper",
  package: "stepper",
  markup: `
    <hp-stepper @root>
      <early-inner></early-inner>
      <hp-stepper-list @list>
        <hp-stepper-item @first>First</hp-stepper-item>
        <hp-stepper-item @trigger>Second</hp-stepper-item>
      </hp-stepper-list>
      <hp-stepper-panel @first-content>First panel</hp-stepper-panel>
      <hp-stepper-panel @content>Second panel<inner></inner></hp-stepper-panel>
      <hp-stepper-prev @prev>Previous</hp-stepper-prev>
      <hp-stepper-next @next>Next</hp-stepper-next>
      <hp-stepper-finish @finish>Finish</hp-stepper-finish>
    </hp-stepper>`,
  steps: [
    { act: click("trigger"), shows: ["content", "data-state", "active"] },
    { act: press("ArrowLeft", "trigger"), shows: ["first-content", "data-state", "active"] },
    { act: click("next"), shows: ["content", "data-state", "active"] },
    { act: click("prev"), shows: ["first-content", "data-state", "active"] },
  ],
  skip: {},
};

const tree: PartsSubject = {
  name: "tree",
  package: "tree",
  markup: `
    <hp-tree @root aria-label="Files">
      <early-inner></early-inner>
      <hp-tree-item @trigger value="src"><span @src>src</span>
        <hp-tree-group @content>
          <hp-tree-item @index value="index">index.ts<inner></inner></hp-tree-item>
        </hp-tree-group>
      </hp-tree-item>
      <hp-tree-item @readme value="readme">README.md</hp-tree-item>
    </hp-tree>`,
  css: `hp-tree-item[data-state="closed"] > hp-tree-group { display: none; }`,
  steps: [
    { act: click("src"), shows: ["trigger", "aria-expanded", "true"] },
    { act: click("readme"), shows: ["readme", "aria-selected", "true"] },
    { act: click("src"), shows: ["trigger", "aria-expanded", "false"] },
  ],
  isCopiedInUse: true,
  isInnerInItem: true,
  value: "selected",
  skip: {},
};

const command: PartsSubject = {
  name: "command",
  package: "command",
  markup: `
    <hp-command @root label="Commands">
      <hp-command-input @trigger><input @input></hp-command-input>
      <hp-command-list @content>
        <hp-command-group @group label="Fruits">
          <hp-command-item @apple value="apple">Apple</hp-command-item>
          <hp-command-item @banana value="banana">Banana</hp-command-item>
        </hp-command-group>
      </hp-command-list>
      <hp-command-empty @empty>Nothing</hp-command-empty>
      <inner></inner>
    </hp-command>`,
  steps: [
    { act: write("ban", "input"), shows: ["banana", "aria-selected", "true"] },
    { act: press("Enter", "input"), shows: ["banana", "aria-selected", "true"] },
    { act: write("", "input"), shows: ["apple", "aria-selected", "true"] },
  ],
  // The browser copies what the user wrote in a field.
  isCopiedInUse: true,
  skip: {},
};

const carousel: PartsSubject = {
  name: "carousel",
  package: "carousel",
  markup: `
    <hp-carousel @root>
      <hp-carousel-previous @previous>Previous</hp-carousel-previous>
      <hp-carousel-next @trigger>Next</hp-carousel-next>
      <hp-carousel-content @content>
        <hp-carousel-item @first>First</hp-carousel-item>
        <hp-carousel-item @second>Second<inner></inner></hp-carousel-item>
      </hp-carousel-content>
      <hp-carousel-dot @first-dot index="0">1</hp-carousel-dot>
      <hp-carousel-dot @second-dot index="1">2</hp-carousel-dot>
    </hp-carousel>`,
  css: `hp-carousel > * { position: static !important; transform: none !important; }`,
  steps: [
    { act: click("trigger"), shows: ["second", "data-state", "active"] },
    { act: press("ArrowLeft", "trigger"), shows: ["first", "data-state", "active"] },
    { act: click("second-dot"), shows: ["second", "data-state", "active"] },
    { act: click("previous"), shows: ["first", "data-state", "active"] },
  ],
  value: "activeIndex",
  skip: {},
};

const toolbar: PartsSubject = {
  name: "toolbar",
  package: "toolbar",
  markup: `
    <hp-toolbar @root label="Text">
      <button @trigger>Bold</button>
      <button @second>Italic</button>
      <inner></inner>
    </hp-toolbar>`,
  steps: [
    { act: press("ArrowRight", "trigger"), shows: ["second", "tabindex", "0"] },
    { act: press("ArrowLeft", "second"), shows: ["trigger", "tabindex", "0"] },
  ],
  isCopiedInUse: true,
  skip: {},
};

const tagGroup: PartsSubject = {
  name: "tag-group",
  package: "tag-group",
  markup: `
    <hp-tag-group @root aria-label="Fruits">
      <hp-tag @trigger value="apple" removable>
        <hp-tag-content @apple>Apple</hp-tag-content>
        <hp-tag-dismiss @dismiss>×</hp-tag-dismiss>
      </hp-tag>
      <hp-tag @second value="banana" removable>
        <hp-tag-content @content>Banana</hp-tag-content>
      </hp-tag>
      <inner></inner>
    </hp-tag-group>`,
  steps: [
    { act: press("ArrowRight", "trigger"), shows: ["second", "tabindex", "0"] },
    { act: press("Delete", "second"), shows: ["second", "tabindex", "0"] },
    { act: press("ArrowLeft", "second"), shows: ["trigger", "tabindex", "0"] },
    { act: click("dismiss"), shows: ["trigger", "tabindex", "0"] },
  ],
  skip: {},
};

const toggleGroup: PartsSubject = {
  name: "toggle-group",
  package: "toggle-group",
  markup: `
    <hp-toggle-group @root aria-label="Text">
      <hp-toggle @first value="bold">Bold</hp-toggle>
      <hp-toggle @trigger value="italic">Italic</hp-toggle>
      <inner></inner>
    </hp-toggle-group>`,
  steps: [
    { act: click("trigger"), shows: ["trigger", "data-state", "on"] },
    { act: press("Enter", "trigger"), shows: ["trigger", "data-state", "off"] },
  ],
  isCopiedInUse: true,
  skip: {},
};

const radioGroup: PartsSubject = {
  name: "radio-group",
  package: "radio-group",
  markup: `
    <hp-radio-group @root name="fruit" value="apple" aria-label="Fruit">
      <hp-radio @first value="apple">Apple</hp-radio>
      <hp-radio @trigger value="banana">Banana</hp-radio>
      <inner></inner>
    </hp-radio-group>`,
  steps: [
    { act: click("trigger"), shows: ["trigger", "aria-checked", "true"] },
    { act: press("ArrowUp", "trigger"), shows: ["first", "aria-checked", "true"] },
  ],
  isCopiedInUse: true,
  skip: {},
};

const resizable: PartsSubject = {
  name: "resizable",
  package: "resizable",
  markup: `
    <hp-resizable @root>
      <hp-resizable-panel @first default-size="40">First<early-inner></early-inner></hp-resizable-panel>
      <hp-resizable-handle @trigger></hp-resizable-handle>
      <hp-resizable-panel @content>Second<inner></inner></hp-resizable-panel>
    </hp-resizable>`,
  css: `hp-resizable { height: 100px; } hp-resizable-handle { flex: 0 0 8px; }`,
  steps: [
    { act: press("ArrowRight", "trigger"), shows: ["trigger", "aria-valuenow", "41"] },
    { act: press("ArrowLeft", "trigger"), shows: ["trigger", "aria-valuenow", "40"] },
  ],
  value: "sizes",
  skip: {},
};

const callout: PartsSubject = {
  name: "callout",
  package: "callout",
  // It makes its own button.
  markup: `
    <hp-callout @root dismissible>
      <hp-callout-title @title>Title</hp-callout-title>
      <inner></inner>
    </hp-callout>`,
  // So that the one inside can be used after this one is closed.
  css: `hp-callout { display: block !important; }`,
  steps: [
    {
      act: (parts) => parts.root.locator("> hp-callout-dismiss").click(),
      shows: ["root", "data-state", "closed"],
    },
    {
      act: (parts) => parts.root.evaluate((root) => root.setAttribute("data-state", "open")),
      shows: ["root", "data-state", "open"],
    },
  ],
  isCopiedInUse: true,
  isTriggerLast: true,
  skip: {},
};

/**
 * From code: after a turn of the wheel, Firefox gives the next ones to the same area, also when the
 * pointer is over the one inside. The wheel has its tests in scroll-area.spec.ts.
 */
const scrollBy = (distance: number) => (parts: PartsOnPage) =>
  parts.part("content").evaluate((viewport, distance) => viewport.scrollBy(0, distance), distance);

const scrollArea: PartsSubject = {
  name: "scroll-area",
  package: "scroll-area",
  markup: `
    <hp-scroll-area @root>
      <hp-scroll-area-scrollbar @trigger orientation="vertical">
        <hp-scroll-area-thumb @thumb></hp-scroll-area-thumb>
      </hp-scroll-area-scrollbar>
      <hp-scroll-area-viewport @content>
        <hp-scroll-area-content @rows><inner></inner></hp-scroll-area-content>
      </hp-scroll-area-viewport>
    </hp-scroll-area>`,
  css: `
    hp-scroll-area { position: relative; height: 200px; }
    hp-scroll-area-scrollbar { position: absolute; top: 0; right: 0; width: 8px; height: 100%; }
    hp-scroll-area-content { height: 1000px; padding-top: 100px; }
    hp-scroll-area hp-scroll-area { height: 80px; }
    hp-scroll-area hp-scroll-area hp-scroll-area-content { height: 880px; }`,
  steps: [
    { act: scrollBy(100), shows: ["trigger", "aria-valuenow", "100"] },
    { act: scrollBy(-100), shows: ["trigger", "aria-valuenow", "0"] },
  ],
  isResetByMove: true,
  skip: {},
};

const IMAGE = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";
const setImage = (src: string) => (parts: PartsOnPage) =>
  parts.part("trigger").evaluate((image, src) => image.setAttribute("src", src), src);

const avatar: PartsSubject = {
  name: "avatar",
  package: "avatar",
  markup: `
    <hp-avatar @root aria-label="Ada">
      <hp-avatar-image @trigger src="${IMAGE}"></hp-avatar-image>
      <hp-avatar-fallback @content>A</hp-avatar-fallback>
    </hp-avatar>`,
  steps: [
    { act: setImage("data:,"), shows: ["root", "data-state", "error"] },
    { act: setImage(IMAGE), shows: ["root", "data-state", "loaded"] },
  ],
  isCopiedInUse: true,
  skip: { M6: "an avatar has no place for another one" },
};

const breadcrumb: PartsSubject = {
  name: "breadcrumb",
  package: "breadcrumb",
  markup: `
    <hp-breadcrumb @root>
      <hp-breadcrumb-list @content>
        <hp-breadcrumb-item @item>
          <hp-breadcrumb-link @trigger href="#home">Home</hp-breadcrumb-link>
          <hp-breadcrumb-separator @separator>/</hp-breadcrumb-separator>
        </hp-breadcrumb-item>
        <hp-breadcrumb-item @last><hp-breadcrumb-page @page>Here</hp-breadcrumb-page></hp-breadcrumb-item>
      </hp-breadcrumb-list>
    </hp-breadcrumb>`,
  steps: [{ act: click("trigger") }, { act: press("Enter", "trigger") }],
  skip: { M6: "a breadcrumb has no place for another one" },
};

const MAKES_ITS_PARTS = "it makes its own parts, and nobody gives it others";

const slider: PartsSubject = {
  name: "slider",
  package: "slider",
  markup: `<hp-slider @root value="40" label="Volume" show-value></hp-slider>`,
  steps: [{ act: pressSlider("ArrowRight") }, { act: pressSlider("ArrowLeft") }],
  skip: { M1: MAKES_ITS_PARTS, M2: MAKES_ITS_PARTS, M6: MAKES_ITS_PARTS },
};

const pinInput: PartsSubject = {
  name: "pin-input",
  package: "pin-input",
  markup: `<hp-pin-input @root length="3"></hp-pin-input>`,
  steps: [
    {
      async act(parts) {
        await parts.root.locator("input").first().click();
        await parts.page.keyboard.type("12");
      },
    },
    {
      async act(parts) {
        await parts.root.locator("input").nth(1).press("Backspace");
        await parts.root.locator("input").nth(0).press("Backspace");
      },
    },
  ],
  skip: { M1: MAKES_ITS_PARTS, M2: MAKES_ITS_PARTS, M6: MAKES_ITS_PARTS },
};

const colorPicker: PartsSubject = {
  name: "color-picker",
  package: "color-picker",
  markup: `
    <hp-color-picker @root name="color" value="#ff0000">
      <hp-color-area @area></hp-color-area>
      <hp-color-slider @trigger channel="hue"></hp-color-slider>
      <hp-color-input @content></hp-color-input>
      <hp-color-swatch @swatch></hp-color-swatch>
      <inner></inner>
    </hp-color-picker>`,
  css: `hp-color-area, hp-color-slider { display: block; height: 30px; }`,
  steps: [{ act: pressSlider("End", "trigger") }, { act: pressSlider("Home", "trigger") }],
  skip: {},
};

const TOAST = `
  <hp-toast @toast data-duration="0">
    <hp-toast-title @title>Saved</hp-toast-title>
    <hp-toast-close @trigger>Close</hp-toast-close>
  </hp-toast>`;

const toast: PartsSubject = {
  name: "toast",
  package: "toast",
  markup: `<hp-toast-container @root>${TOAST}</hp-toast-container>`,
  steps: [
    { act: click("trigger"), removes: "toast" },
    {
      act: (parts) =>
        parts.root.evaluate(
          (root, toast) => root.insertAdjacentHTML("beforeend", toast),
          TOAST.replace(/ @(\w+)/g, ' data-part="outer-$1"'),
        ),
      shows: ["toast", "data-state", "open"],
    },
  ],
  isCopiedInUse: true,
  skip: { M6: "a toast has no place for another one" },
};

/** One for each component that has parts. */
export const parts: PartsSubject[] = [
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
  collapsible,
  accordion,
  tabs,
  field,
  fieldset,
  stepper,
  tree,
  command,
  carousel,
  toolbar,
  tagGroup,
  toggleGroup,
  radioGroup,
  resizable,
  callout,
  scrollArea,
  avatar,
  breadcrumb,
  slider,
  pinInput,
  colorPicker,
  toast,
];

const ONE_ELEMENT = "it is one element";

/** Every other folder of `packages/vanilla`, with the reason why it has no parts. */
export const noParts: Record<string, string> = {
  "aspect-ratio": ONE_ELEMENT,
  badge: ONE_ELEMENT,
  button: ONE_ELEMENT,
  checkbox: ONE_ELEMENT,
  label: ONE_ELEMENT,
  meter: "its parts do nothing: they take their size from the CSS of the root",
  progress: ONE_ELEMENT,
  separator: ONE_ELEMENT,
  skeleton: ONE_ELEMENT,
  styles: "it is only CSS",
  switch: ONE_ELEMENT,
  toggle: ONE_ELEMENT,
  utils: "it has no component",
  "visually-hidden": ONE_ELEMENT,
};
