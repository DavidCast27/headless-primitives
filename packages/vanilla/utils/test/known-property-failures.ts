/**
 * What `reactive-properties.test.ts` finds wrong today, with its issue or the reason. The list
 * only gets shorter: a line whose case passes fails the test, and so does a line that matches
 * no case.
 *
 * There is one block for each component. Leave a block that you empty, as `{}`, and the blank
 * line between two blocks, so that branches that fix neighbouring components merge without a
 * conflict.
 */
export const knownFailures: Record<string, Record<string, string>> = {
  accordion: {
    'hp-accordion.singlePanel with single-panel="false"': "#289",
    "hp-accordion-item.open = null": "#281",
    "hp-accordion-item.open = undefined": "#281",
    'hp-accordion-item.open = ""': "#281",
    "hp-accordion-item.open = 1": "#281",
    "hp-accordion-item.value = null": "no value is generated again",
    "hp-accordion-item.value = undefined": "no value is generated again",
    'hp-accordion-item.value = ""': "no value is generated again",
  },

  avatar: {
    "hp-avatar.delay = null": "any value is stored",
    "hp-avatar.delay = undefined": "any value is stored",
    'hp-avatar.delay = ""': "any value is stored",
    "hp-avatar.delay = NaN": "any value is stored",
    'hp-avatar.delay = "wrong"': "any value is stored",
    "hp-avatar.delay before it is defined": "applied after the element connects",
    "hp-avatar.state = null": "any value is stored",
    "hp-avatar.state = undefined": "any value is stored",
    'hp-avatar.state = ""': "any value is stored",
    "hp-avatar.state cleared by Vue": "any value is stored",
    'hp-avatar.state = "wrong"': "any value is stored",
  },

  badge: {
    "hp-badge.variant before it is connected": "lost when the element connects",
    "hp-badge.size before it is connected": "lost when the element connects",
  },

  callout: {
    'hp-callout.severity = ""': "#281",
    "hp-callout.severity cleared by Vue": "#281",
    'hp-callout.severity = "wrong"': "any text is taken",
    'hp-callout.live = ""': "any text is taken",
    "hp-callout.live cleared by Vue": "any text is taken",
    'hp-callout.live = "wrong"': "any text is taken",
  },

  carousel: {
    'hp-carousel.label = ""': "an empty name is written",
    "hp-carousel.label cleared by Vue": "an empty name is written",
    "hp-carousel-dot.index = null": "null, undefined and NaN are stored",
    "hp-carousel-dot.index = undefined": "null, undefined and NaN are stored",
    "hp-carousel-dot.index = NaN": "null, undefined and NaN are stored",
    'hp-carousel-dot.index = "wrong"': "null, undefined and NaN are stored",
  },

  checkbox: {
    "hp-checkbox.checked before it is defined": "#288",
    "hp-checkbox.form = 7": "a number is taken as no form",
    "hp-checkbox.form before it is defined": "#288",
  },

  collapsible: {
    "hp-collapsible.open = 1": "written as it is in aria-expanded",
  },

  combobox: {
    "hp-combobox-option.value = null": "null and undefined are stored",
    "hp-combobox-option.value = undefined": "null and undefined are stored",
    "hp-combobox-option.value cleared by Vue": "null and undefined are stored",
    "hp-combobox.value = null": "#281",
    "hp-combobox.value = undefined": "#281",
    'hp-combobox.value = ""': "#281",
    "hp-combobox.value cleared by Vue": "#281",
    "hp-combobox.value before it is connected": "the input stays empty",
  },

  command: {
    "hp-command.search = 7": "throws",
    'hp-command-item.value = ""': "the text of the item is not used",
  },

  "context-menu": {
    "hp-context-menu-item.value = null": "#281",
    "hp-context-menu-item.value = undefined": "#281",
  },

  drawer: {
    "hp-drawer.position = null": "#281",
    "hp-drawer.position = undefined": "#281",
    'hp-drawer.position = ""': "#281",
    "hp-drawer.position cleared by Vue": "#281",
    'hp-drawer.position = "wrong"': "any text is taken",
  },

  "dropdown-menu": {
    "hp-dropdown-menu-item.value = null": "#281",
    "hp-dropdown-menu-item.value = undefined": "#281",
  },

  "hover-card": {
    'hp-hover-card.defaultOpen with default-open="false"': "#289",
    'hp-hover-card.openDelay = ""': "an empty text is read as 0",
    'hp-hover-card.closeDelay = ""': "an empty text is read as 0",
  },

  meter: {
    "hp-meter.max cleared by Vue": "#281",
  },

  "navigation-menu": {
    "hp-navigation-menu-item.value = null": "#281",
    "hp-navigation-menu-item.value = undefined": "#281",
    'hp-navigation-menu-item.value = ""': "#281",
    "hp-navigation-menu-item.value cleared by Vue": "#281",
    "hp-navigation-menu.value = null": "null and undefined are stored",
    "hp-navigation-menu.value = undefined": "null and undefined are stored",
    "hp-navigation-menu.value cleared by Vue": "null and undefined are stored",
    "hp-navigation-menu.delay = 0": "#281",
    "hp-navigation-menu.closeDelay = null": "#281",
    "hp-navigation-menu.closeDelay = undefined": "#281",
    'hp-navigation-menu.closeDelay = ""': "#281",
    "hp-navigation-menu.closeDelay = NaN": "#281",
    'hp-navigation-menu.closeDelay = "wrong"': "#281",
    "hp-navigation-menu.closeDelay = 0": "#281",
  },

  "pin-input": {
    "hp-pin-input.length = null": "#281",
    "hp-pin-input.length = undefined": "#281",
    'hp-pin-input.length = ""': "#281",
    "hp-pin-input.length = NaN": "#281",
    'hp-pin-input.length = "wrong"': "#281",
    "hp-pin-input.length cleared by Vue": "#281",
    'hp-pin-input.placeholder = ""': "an empty text is shown",
    "hp-pin-input.placeholder cleared by Vue": "an empty text is shown",
    "hp-pin-input.placeholder = 7": "throws",
  },

  popover: {
    "hp-popover.align = null": "any value is stored",
    "hp-popover.align = undefined": "any value is stored",
    'hp-popover.align = ""': "any value is stored",
    "hp-popover.align cleared by Vue": "any value is stored",
    'hp-popover.align = "wrong"': "any value is stored",
  },

  "radio-group": {
    'hp-radio-group.orientation = "wrong"': "any text is taken",
    "hp-radio-group.form = 7": "a number is taken as no form",
    "hp-radio-group.form before it is defined": "#288",
  },

  resizable: {
    'hp-resizable-panel.defaultSize = "30"': "a number as text is ignored",
    'hp-resizable-panel.minSize = "1"': "a number as text is ignored",
    'hp-resizable-panel.maxSize = "40"': "a number as text is ignored",
    "hp-resizable-panel.maxSize cleared by Vue": "#281",
    'hp-resizable-panel.collapsedSize = "1"': "a number as text is ignored",
  },

  "scroll-area": {
    'hp-scroll-area.orientation = "wrong"': "any text is taken",
    'hp-scroll-area-scrollbar.orientation = "wrong"': "any text is taken",
  },

  slider: {
    'hp-slider.showValue with show-value="false"': "#289",
  },

  stepper: {
    "hp-stepper.value = 99": "#292",
    "hp-stepper.value = 3": "#292",
    "hp-stepper.value = -1": "#292",
    "hp-stepper.value = 1.5": "#292",
    'hp-stepper.orientation = "wrong"': "any text is taken",
  },

  switch: {
    "hp-switch.form = 7": "a number is taken as no form",
    "hp-switch.form before it is defined": "#288",
  },

  tabs: {
    "hp-tabs.value = null": "#281",
    "hp-tabs.value = undefined": "#281",
    'hp-tabs.value = ""': "#281",
    "hp-tabs.value cleared by Vue": "#281",
  },

  toast: {
    "hp-toast.duration = null": "#281",
    "hp-toast.duration = undefined": "#281",
    'hp-toast.duration = ""': "#281",
    "hp-toast.duration = NaN": "#281",
    'hp-toast.duration = "wrong"': "#281",
    "hp-toast-container.position = null": "any value is stored",
    "hp-toast-container.position = undefined": "any value is stored",
    'hp-toast-container.position = ""': "any value is stored",
    "hp-toast-container.position cleared by Vue": "any value is stored",
    'hp-toast-container.position = "wrong"': "any value is stored",
  },

  toggle: {
    "hp-toggle.value = null": "null and undefined are stored",
    "hp-toggle.value = undefined": "null and undefined are stored",
  },

  "toggle-group": {
    'hp-toggle-group.orientation = "wrong"': "any text is taken",
    'hp-toggle-group.type = "wrong"': "any text is taken",
    "hp-toggle-group.value before it is defined": "#288",
  },

  toolbar: {
    'hp-toolbar.orientation = "wrong"': "any text is taken",
  },

  tooltip: {
    "hp-tooltip.showDelay = null": "#281",
    "hp-tooltip.showDelay = undefined": "#281",
    'hp-tooltip.showDelay = ""': "#281",
    "hp-tooltip.showDelay = NaN": "#281",
    'hp-tooltip.showDelay = "wrong"': "#281",
    "hp-tooltip.hideDelay = null": "#281",
    "hp-tooltip.hideDelay = undefined": "#281",
    'hp-tooltip.hideDelay = ""': "#281",
    "hp-tooltip.hideDelay = NaN": "#281",
    'hp-tooltip.hideDelay = "wrong"': "#281",
  },

  tree: {
    "hp-tree-item.value = null": "no value is generated again",
    "hp-tree-item.value = undefined": "no value is generated again",
    'hp-tree-item.value = ""': "no value is generated again",
    "hp-tree-item.expanded = null": "#281",
    "hp-tree-item.expanded = undefined": "#281",
    'hp-tree-item.expanded = ""': "#281",
    "hp-tree-item.expanded = 1": "#281",
    'hp-tree.multiSelect with multi-select="false"': "#289",
  },
};
