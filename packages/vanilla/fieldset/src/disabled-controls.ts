import type { FormAssociatedElement } from "@headless-primitives/utils";
import {
  FIELDSET_LEGEND_SELECTOR,
  FIELDSET_SELECTOR,
  isInDisabledFieldset,
} from "@headless-primitives/utils";
import { ARIA_CONTROL_SELECTOR, NATIVE_CONTROL_SELECTOR } from "./types.js";

/**
 * Lists the attributes of a control that a fieldset wrote. The ones that are not listed are
 * the author's. It is in the DOM so that a clone of a disabled fieldset has it too.
 */
const MARK = "data-hp-fieldset-disabled";

const DISABLED_STATES = [
  { attribute: "disabled", value: "", controls: NATIVE_CONTROL_SELECTOR },
  { attribute: "aria-disabled", value: "true", controls: ARIA_CONTROL_SELECTOR },
];

const CANDIDATES = `${NATIVE_CONTROL_SELECTOR}, ${ARIA_CONTROL_SELECTOR}, [${MARK}]`;

const OBSERVED = {
  childList: true,
  subtree: true,
  attributeFilter: ["disabled", "aria-disabled", "role"],
};

// One for all the fieldsets: with one for each, the writes for a fieldset would look like
// changes of the author to the ones around it. Created late, as Node has no MutationObserver.
let observer: MutationObserver | undefined;

/** Updates the controls of a fieldset after its `disabled` may have changed. */
export function syncControls(fieldset: Element, isDisabled: boolean) {
  observer ??= new MutationObserver((records) => update(records));
  update([], fieldset);
  // It goes on after the fieldset is enabled, when it finds nothing to do.
  if (isDisabled) observer.observe(fieldset, OBSERVED);
}

function update(records: MutationRecord[], fieldset?: Element) {
  const controls = new Set<Element>();
  const addTree = (root: Element) => {
    if (root.matches(CANDIDATES)) controls.add(root);
    root.querySelectorAll(CANDIDATES).forEach((control) => controls.add(control));
  };

  for (const record of [...records, ...observer!.takeRecords()]) {
    const target = record.target as Element;
    if (record.type === "attributes") {
      // The writes of this module are never in the records, so this one is the author's, or
      // that of a component such as hp-checkbox, which follows the fieldset by itself.
      setMarked(target, record.attributeName!, false);
      controls.add(target);
      continue;
    }
    const nodes = [...record.addedNodes, ...record.removedNodes].filter(isElement);
    nodes.forEach(addTree);
    if (target.matches(FIELDSET_SELECTOR) && nodes.some(isLegend)) {
      // Another one may be the first now.
      for (const legend of Array.from(target.children).filter(isLegend)) {
        addTree(legend);
        notifyComponents(legend);
      }
    }
  }
  if (fieldset) addTree(fieldset);

  controls.forEach(syncControl);
  // Drops the records of the writes above.
  observer!.takeRecords();
}

const isElement = (node: Node): node is Element => node.nodeType === Node.ELEMENT_NODE;
const isLegend = (element: Element) => element.matches(FIELDSET_LEGEND_SELECTOR);

/**
 * Tells the components in a legend to read the state of the fieldset again. Only the ones
 * that extend `FormAssociatedElement`: others expect an argument from the browser.
 */
function notifyComponents(legend: Element) {
  for (const element of legend.querySelectorAll<FormAssociatedElement>("*")) {
    if ("isInDisabledFieldset" in element) element.formDisabledCallback();
  }
}

function syncControl(control: Element) {
  const isDisabled = isInDisabledFieldset(control);
  for (const { attribute, value, controls } of DISABLED_STATES) {
    if (isDisabled && control.matches(controls)) {
      const current = control.getAttribute(attribute);
      // Any value of `disabled` disables. For `aria-disabled`, only "true" does.
      if (current === "true" || (current !== null && attribute === "disabled")) continue;
      control.setAttribute(attribute, value);
      setMarked(control, attribute, true);
    } else if (isMarked(control, attribute)) {
      control.removeAttribute(attribute);
      setMarked(control, attribute, false);
    }
  }
}

const marksOf = (control: Element) => control.getAttribute(MARK)?.split(" ") ?? [];
const isMarked = (control: Element, attribute: string) => marksOf(control).includes(attribute);

function setMarked(control: Element, attribute: string, marked: boolean) {
  const others = marksOf(control).filter((name) => name !== attribute);
  const marks = marked ? [...others, attribute] : others;
  if (marks.length > 0) control.setAttribute(MARK, marks.join(" "));
  else control.removeAttribute(MARK);
}
