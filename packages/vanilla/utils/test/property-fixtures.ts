// What the test of every property in `reactive-properties.test.ts` cannot read from the code.

/**
 * The markup of the elements whose properties show in other elements. An element is tested in
 * the first markup that has its tag, without the attribute of the property, and alone when no
 * markup has it.
 */
export const fixtures = [
  // With a name, and checked, so that the form sends them. Before the fieldset, which has a switch.
  `<hp-checkbox name="n" checked=""></hp-checkbox>`,
  `<hp-slider name="n"></hp-slider>`,
  `<hp-switch name="n" checked=""></hp-switch>`,
  // Inside its group, a toggle takes `pressed` from it, and a color element the color.
  `<hp-toggle value="a">A</hp-toggle>`,
  `<hp-color-area></hp-color-area>`,
  `<hp-color-slider></hp-color-slider>`,
  `<hp-color-input></hp-color-input>`,
  `<hp-accordion>
    <hp-accordion-item><hp-accordion-trigger>A</hp-accordion-trigger><hp-accordion-content>a</hp-accordion-content></hp-accordion-item>
    <hp-accordion-item><hp-accordion-trigger>B</hp-accordion-trigger><hp-accordion-content>b</hp-accordion-content></hp-accordion-item>
  </hp-accordion>`,
  `<hp-alert-dialog><hp-alert-dialog-trigger>Open</hp-alert-dialog-trigger><hp-alert-dialog-content>Text</hp-alert-dialog-content></hp-alert-dialog>`,
  // An image without a file is an error that replaces the state of the avatar.
  `<hp-avatar><hp-avatar-fallback>AB</hp-avatar-fallback></hp-avatar>`,
  `<hp-avatar><hp-avatar-image></hp-avatar-image><hp-avatar-fallback>AB</hp-avatar-fallback></hp-avatar>`,
  `<hp-carousel>
    <hp-carousel-content><hp-carousel-item>1</hp-carousel-item><hp-carousel-item>2</hp-carousel-item><hp-carousel-item>3</hp-carousel-item></hp-carousel-content>
    <hp-carousel-previous>Previous</hp-carousel-previous><hp-carousel-next>Next</hp-carousel-next>
    <hp-carousel-dot index="0"></hp-carousel-dot><hp-carousel-dot index="1"></hp-carousel-dot><hp-carousel-dot index="2"></hp-carousel-dot>
  </hp-carousel>`,
  `<hp-collapsible><hp-collapsible-trigger>A</hp-collapsible-trigger><hp-collapsible-content>a</hp-collapsible-content></hp-collapsible>`,
  `<hp-color-picker name="n">
    <hp-color-area></hp-color-area><hp-color-slider></hp-color-slider><hp-color-input></hp-color-input>
  </hp-color-picker>`,
  `<hp-combobox>
    <hp-combobox-input></hp-combobox-input>
    <hp-combobox-content><hp-combobox-option value="a">Apple</hp-combobox-option><hp-combobox-option value="b">Banana</hp-combobox-option></hp-combobox-content>
  </hp-combobox>`,
  `<hp-command>
    <hp-command-input></hp-command-input>
    <hp-command-list>
      <hp-command-group><hp-command-item>Apple</hp-command-item><hp-command-item value="b">Banana</hp-command-item></hp-command-group>
      <hp-command-empty>None</hp-command-empty><hp-command-loading>Loading</hp-command-loading>
    </hp-command-list>
  </hp-command>`,
  `<hp-context-menu>
    <hp-context-menu-trigger>Area</hp-context-menu-trigger>
    <hp-context-menu-content><hp-context-menu-item>A</hp-context-menu-item></hp-context-menu-content>
  </hp-context-menu>`,
  `<hp-dialog><hp-dialog-trigger>Open</hp-dialog-trigger><hp-dialog-content>Text</hp-dialog-content></hp-dialog>`,
  `<hp-drawer><hp-drawer-trigger>Open</hp-drawer-trigger><hp-drawer-content>Text</hp-drawer-content></hp-drawer>`,
  `<hp-dropdown-menu>
    <hp-dropdown-menu-trigger>Open</hp-dropdown-menu-trigger>
    <hp-dropdown-menu-content><hp-dropdown-menu-item>A</hp-dropdown-menu-item></hp-dropdown-menu-content>
  </hp-dropdown-menu>`,
  `<hp-fieldset><hp-fieldset-legend>Group</hp-fieldset-legend><input><hp-switch></hp-switch></hp-fieldset>`,
  `<hp-hover-card><hp-hover-card-trigger>A</hp-hover-card-trigger><hp-hover-card-content>a</hp-hover-card-content></hp-hover-card>`,
  `<hp-menubar>
    <hp-menubar-menu>
      <hp-menubar-trigger>File</hp-menubar-trigger>
      <hp-menubar-content>
        <hp-menubar-item>New</hp-menubar-item>
        <hp-menubar-checkbox-item>Wrap</hp-menubar-checkbox-item>
        <hp-menubar-radio-group><hp-menubar-radio-item value="x">X</hp-menubar-radio-item></hp-menubar-radio-group>
        <hp-menubar-sub><hp-menubar-sub-trigger>More</hp-menubar-sub-trigger><hp-menubar-sub-content><hp-menubar-item>Y</hp-menubar-item></hp-menubar-sub-content></hp-menubar-sub>
      </hp-menubar-content>
    </hp-menubar-menu>
    <hp-menubar-menu value="edit"><hp-menubar-trigger>Edit</hp-menubar-trigger><hp-menubar-content><hp-menubar-item>Cut</hp-menubar-item></hp-menubar-content></hp-menubar-menu>
  </hp-menubar>`,
  // In these ranges, `low`, `high` and `optimum` change the state.
  `<hp-meter value="60" low="40" high="80" optimum="90"><hp-meter-track><hp-meter-fill></hp-meter-fill></hp-meter-track></hp-meter>`,
  `<hp-navigation-menu>
    <hp-navigation-menu-list>
      <hp-navigation-menu-item><hp-navigation-menu-trigger>A</hp-navigation-menu-trigger><hp-navigation-menu-content>a</hp-navigation-menu-content></hp-navigation-menu-item>
      <hp-navigation-menu-item value="b"><hp-navigation-menu-trigger>B</hp-navigation-menu-trigger><hp-navigation-menu-content>b</hp-navigation-menu-content></hp-navigation-menu-item>
      <hp-navigation-menu-item value="c"><hp-navigation-menu-link>C</hp-navigation-menu-link></hp-navigation-menu-item>
    </hp-navigation-menu-list>
  </hp-navigation-menu>`,
  `<hp-pin-input name="n"></hp-pin-input>`,
  `<hp-popover><hp-popover-trigger>Open</hp-popover-trigger><hp-popover-content>Text</hp-popover-content></hp-popover>`,
  `<hp-radio-group name="n" value="b"><hp-radio value="a">A</hp-radio><hp-radio value="b">B</hp-radio></hp-radio-group>`,
  `<hp-resizable>
    <hp-resizable-panel>A</hp-resizable-panel><hp-resizable-handle></hp-resizable-handle><hp-resizable-panel>B</hp-resizable-panel>
  </hp-resizable>`,
  `<hp-scroll-area>
    <hp-scroll-area-viewport><hp-scroll-area-content>Text</hp-scroll-area-content></hp-scroll-area-viewport>
    <hp-scroll-area-scrollbar><hp-scroll-area-thumb></hp-scroll-area-thumb></hp-scroll-area-scrollbar>
  </hp-scroll-area>`,
  `<hp-select name="n" value="a">
    <hp-select-trigger><hp-select-value></hp-select-value></hp-select-trigger>
    <hp-select-content><hp-select-item value="a">Apple</hp-select-item><hp-select-item value="b">Banana</hp-select-item></hp-select-content>
  </hp-select>`,
  `<hp-stepper>
    <hp-stepper-list><hp-stepper-item>1</hp-stepper-item><hp-stepper-item>2</hp-stepper-item><hp-stepper-item>3</hp-stepper-item></hp-stepper-list>
    <hp-stepper-panel>1</hp-stepper-panel><hp-stepper-panel>2</hp-stepper-panel><hp-stepper-panel>3</hp-stepper-panel>
    <hp-stepper-prev>Previous</hp-stepper-prev><hp-stepper-next>Next</hp-stepper-next><hp-stepper-finish>Finish</hp-stepper-finish>
  </hp-stepper>`,
  // Without a value, the root takes the one of its first tab, and which one that is depends on
  // what is defined first. So the first tab is tested in a root that has one.
  `<hp-tabs value="a"><hp-tab-list><hp-tab value="a">A</hp-tab></hp-tab-list><hp-tab-panel value="a">a</hp-tab-panel></hp-tabs>`,
  `<hp-tabs>
    <hp-tab-list><hp-tab value="a">A</hp-tab><hp-tab value="b">B</hp-tab></hp-tab-list>
    <hp-tab-panel value="a">a</hp-tab-panel><hp-tab-panel value="b">b</hp-tab-panel>
  </hp-tabs>`,
  `<hp-tag-group><hp-tag>A<hp-tag-dismiss></hp-tag-dismiss></hp-tag><hp-tag value="b">B</hp-tag></hp-tag-group>`,
  `<hp-toggle-group name="n" value="a"><hp-toggle value="a">A</hp-toggle><hp-toggle value="b">B</hp-toggle></hp-toggle-group>`,
  `<hp-toolbar><button>A</button><button>B</button></hp-toolbar>`,
  `<hp-tooltip><hp-tooltip-trigger>A</hp-tooltip-trigger><hp-tooltip-content>a</hp-tooltip-content></hp-tooltip>`,
  `<hp-tree>
    <hp-tree-item value="a">A<hp-tree-group><hp-tree-item value="a1">A1</hp-tree-item></hp-tree-group></hp-tree-item>
    <hp-tree-item value="b">B</hp-tree-item>
  </hp-tree>`,
];

export interface Declaration {
  /** A right value that is not the default. */
  value: unknown;
  /** The property only takes some texts. These are the others, besides `value` and the default. */
  oneOf?: string[];
  /** These values are ignored: the last one stays, instead of the default. */
  ignores?: "wrong" | "wrong and empty";
  /** Values that clear other properties and that this one takes as they are: `""` or `0`. */
  real?: unknown[];
  /** Vue also removes the attribute, and that clears it although the value before is real. */
  clearsWithAttribute?: boolean;
  /**
   * Something that is right stays after the value is cleared. So the element is compared with
   * one that had the value and got the default, and not with one that never had it.
   */
  leavesTrace?: boolean;
  /** Its effect is decided when the element connects, and a later value does not change it. */
  atStart?: boolean;
  /** How to read it, when it does not return what was assigned. */
  read?: (element: HTMLElement) => unknown;
  /** More values, each one with what the property has to be after it. */
  more?: [value: unknown, expected: unknown][];
}

/** In `more`: the value that the property had before. */
export const KEPT = Symbol("kept");

const text = (value: string): Declaration => ({ value });
const oneOf = (value: string, ...others: string[]): Declaration => ({ value, oneOf: others });
// Nothing tells a delay of 0 from the 0 that Vue assigns to clear a number.
const delay: Declaration = { value: 600, real: [0] };
const color: Declaration = { value: "#ff0000", oneOf: [], ignores: "wrong and empty" };
// `form=""` leaves the element without a form, as in HTML. Without `ElementInternals` the
// property has nothing to return.
const form: Declaration = {
  value: "f",
  real: [""],
  clearsWithAttribute: true,
  read: (element) => element.getAttribute("form"),
};

/**
 * The properties whose kind or right value cannot be guessed from their default. The test
 * fails for a new one that has to be here.
 */
export const declarations: Record<string, Declaration> = {
  "hp-accordion-item.value": text("x"),
  "hp-aspect-ratio.ratio": oneOf("16/9"),
  "hp-avatar.delay": { ...delay, atStart: true },
  // Without "loaded": the avatar also hides its fallback then, but not for an assigned value.
  "hp-avatar.state": oneOf("error", "idle"),
  "hp-badge.size": oneOf("lg", "sm"),
  "hp-badge.variant": oneOf("info", "success", "warning", "danger"),
  "hp-breadcrumb.label": text("Trail"),
  "hp-callout.live": oneOf("assertive", "off"),
  "hp-callout.severity": oneOf("warning", "success", "error"),
  "hp-carousel.activeIndex": {
    value: 1,
    ignores: "wrong and empty",
    real: [0],
    more: [
      [3, KEPT],
      [-1, KEPT],
      [1.5, KEPT],
    ],
  },
  "hp-carousel.label": text("Photos"),
  "hp-carousel.orientation": oneOf("vertical"),
  "hp-checkbox.checked": { value: true, more: [["mixed", "mixed"]] },
  "hp-checkbox.form": form,
  "hp-color-area.brightnessLabel": text("B"),
  "hp-color-area.saturationLabel": text("S"),
  "hp-color-area.value": color,
  "hp-color-input.format": oneOf("rgb", "hsl", "hex"),
  "hp-color-input.label": text("Accent"),
  "hp-color-input.value": color,
  "hp-color-picker.form": form,
  "hp-color-picker.format": oneOf("rgb", "hsl"),
  "hp-color-picker.value": color,
  "hp-color-slider.channel": oneOf("alpha", "saturation", "brightness"),
  "hp-color-slider.value": color,
  "hp-color-swatch.value": { ...color, ignores: "wrong" },
  "hp-combobox.value": text("b"),
  // The next item became the active one, and it stays active.
  "hp-command-item.disabled": { value: true, leavesTrace: true },
  "hp-command-item.value": text("x"),
  "hp-command.filter": oneOf("exact", "none"),
  "hp-command.search": text("ban"),
  // It is the active item. A value with no item waits for one and changes nothing.
  "hp-command.value": { value: "b", oneOf: [], ignores: "wrong and empty" },
  "hp-drawer.position": oneOf("right", "top", "bottom"),
  "hp-hover-card.align": oneOf("end"),
  "hp-hover-card.closeDelay": delay,
  "hp-hover-card.defaultOpen": { value: true, atStart: true },
  // The side and the alignment that it had stay on the content.
  "hp-hover-card.open": { value: true, leavesTrace: true },
  "hp-hover-card.openDelay": delay,
  "hp-label.htmlFor": text("f"),
  "hp-menubar-menu.value": text("file"),
  "hp-menubar.value": text("edit"),
  "hp-meter.high": { value: 70, real: [0], clearsWithAttribute: true },
  "hp-meter.low": { value: 70, real: [0], clearsWithAttribute: true },
  "hp-meter.optimum": { value: 90, real: [0], clearsWithAttribute: true },
  "hp-navigation-menu.closeDelay": delay,
  "hp-navigation-menu.delay": delay,
  "hp-navigation-menu.value": text("b"),
  "hp-pin-input.form": form,
  // An empty one shows nothing in the boxes.
  "hp-pin-input.placeholder": { value: "-", real: [""], clearsWithAttribute: true },
  "hp-pin-input.type": oneOf("alphanumeric"),
  "hp-popover.align": oneOf("end"),
  "hp-progress.value": { value: 30 },
  "hp-radio-group.form": form,
  "hp-radio-group.orientation": oneOf("horizontal"),
  "hp-radio-group.value": text("b"),
  "hp-resizable-panel.defaultSize": { value: 30, real: [0] },
  "hp-resizable-panel.maxSize": { value: 40 },
  "hp-resizable.orientation": oneOf("vertical"),
  "hp-resizable.sizes": {
    value: [30, 70],
    ignores: "wrong and empty",
    more: [
      [30, KEPT],
      [[-1, 101], KEPT],
    ],
  },
  "hp-scroll-area-scrollbar.orientation": oneOf("horizontal"),
  "hp-scroll-area.orientation": oneOf("horizontal", "both"),
  "hp-select.form": form,
  "hp-select.value": text("b"),
  "hp-separator.orientation": oneOf("vertical"),
  "hp-skeleton.as": text("circle"),
  "hp-slider.form": form,
  "hp-slider.orientation": oneOf("vertical"),
  "hp-stepper.orientation": oneOf("vertical"),
  // There are three steps, so 3 is not one.
  "hp-stepper.value": {
    value: 1,
    more: [
      [99, KEPT],
      [3, KEPT],
      [-1, KEPT],
      [1.5, KEPT],
    ],
  },
  "hp-switch.form": form,
  "hp-tab.value": text("a"),
  "hp-tabs.value": text("b"),
  "hp-toast-container.position": oneOf(
    "top-left",
    "top-center",
    "top-right",
    "bottom-left",
    "bottom-center",
  ),
  "hp-toast.duration": delay,
  "hp-toggle-group.form": form,
  "hp-toggle-group.orientation": oneOf("vertical"),
  "hp-toggle-group.type": oneOf("multiple"),
  "hp-toggle-group.value": { value: ["b"], more: [["b", ["b"]]] },
  "hp-toolbar.orientation": oneOf("vertical"),
  "hp-tooltip.hideDelay": delay,
  "hp-tooltip.showDelay": delay,
  "hp-tree-item.value": text("x"),
  "hp-tree.selected": text("b"),
};
