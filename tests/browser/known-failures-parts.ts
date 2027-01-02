/**
 * What fails today of the rules in `parts.spec.ts`, for the entries of `subjects/parts.ts` that
 * have something. It works as `known-failures.ts`: a test that is here has to fail, its line goes
 * when a fix makes it pass, and nothing that passed before gets one.
 */
export const partsFailures: Record<string, Record<string, string>> = {
  dialog: {
    "M1 one by one": "a late panel has no role and no state until it opens",
    "M1 together": "a late panel has no role and no state until it opens",
    "M2 content": "a new panel opens with no role, under the backdrop",
  },

  "alert-dialog": {
    "M1 one by one": "a late panel has no role and no state until it opens",
    "M1 together": "a late panel has no role and no state until it opens",
    "M2 content": "a new panel opens with no role, under the backdrop",
  },

  drawer: {
    "M1 one by one": "a late title and description do not name the panel",
    "M1 together": "a late panel has no role and no state until it opens",
    "M2 content": "a new panel opens with no role, under the backdrop",
  },

  popover: {
    "M1 one by one": "a late title and description do not name the panel",
    "M4 at rest": "a copy repeats the ids, and its parts refer to those of the original",
    "M4 in use": "a copy repeats the ids, and its parts refer to those of the original",
    "M6 before the trigger": "it takes the trigger of the one inside",
  },

  select: {
    "M4 at rest": "a copy repeats the ids and the hidden input",
    "M4 in use": "a copy repeats the ids and the hidden input",
    "M5 copied": "a copy has two hidden inputs",
    "M6 before the trigger": "it takes the trigger and the list of the one inside",
  },

  combobox: {
    "M1 one by one": "late parts do nothing",
    "M1 together": "late parts do nothing",
    "M2 content": "the options of a new list do nothing",
    "M2 trigger": "a new input does nothing",
    "M4 at rest": "a copy repeats the ids, and its parts refer to those of the original",
    "M4 in use": "a copy repeats the ids, and its parts refer to those of the original",
    "M6 after the trigger": "a choice in the one inside is also a choice in the outer one",
    "M6 before the trigger": "it takes the input and the list of the one inside",
  },

  "dropdown-menu": {
    "M4 at rest": "a copy repeats the ids, and its parts refer to those of the original",
    "M4 in use": "a copy repeats the ids, and its parts refer to those of the original",
  },

  "context-menu": {
    "M4 at rest": "a copy repeats the ids",
    "M4 in use": "a copy repeats the ids",
  },

  menubar: {
    "M4 at rest": "a copy repeats the ids, and its parts refer to those of the original",
    "M4 in use": "a copy repeats the ids, and its parts refer to those of the original",
    "M6 after the trigger": "it takes the triggers of the one inside",
    "M6 before the trigger": "it takes the triggers of the one inside",
  },

  "navigation-menu": {
    "M2 content": "the trigger refers to the panel that is gone",
    "M4 at rest": "a copy repeats the ids, and its parts refer to those of the original",
    "M4 in use": "a copy repeats the ids, and its parts refer to those of the original",
    "M6 before the trigger": "it takes the trigger of the one inside",
  },

  tooltip: {
    "M1 one by one": "late parts do nothing",
    "M1 together": "late parts do nothing",
    "M2 trigger": "a new trigger does nothing",
    "M4 at rest": "a copy repeats the ids, and its parts refer to those of the original",
    "M4 in use": "a copy repeats the ids, and its parts refer to those of the original",
    "M6 before the trigger": "it takes the trigger and the content of the one inside",
  },

  collapsible: {
    "M1 one by one": "a late panel is open until the first use",
    "M1 together": "a late panel is open until the first use",
    "M2 content": "a new panel is open until the first use",
    "M2 trigger": "a new trigger has no state until the first use",
    "M4 at rest": "a copy repeats the ids, and its parts refer to those of the original",
    "M4 in use": "a copy repeats the ids, and its parts refer to those of the original",
  },

  accordion: {
    "M1 one by one": "a late panel is open until the first use of its trigger",
    "M2 content": "a new panel is open until the first use",
    "M2 trigger": "a new trigger has no state until the first use",
    "M4 at rest": "a copy repeats the ids, and its parts refer to those of the original",
    "M4 in use": "a copy repeats the ids, and its parts refer to those of the original",
  },

  field: {
    "M1 one by one": "a late description and error do not describe the control",
    "M1 together": "a late description and error do not describe the control",
    "M4 at rest": "a copy repeats the ids, and its parts refer to those of the original",
    "M4 in use": "a copy repeats the ids, and its parts refer to those of the original",
    "M6 before the trigger": "its control takes the label and the description of the one inside",
  },

  fieldset: {
    "M4 at rest": "a copy repeats the id of the legend, and refers to the one of the original",
    "M4 in use": "a copy repeats the id of the legend, and refers to the one of the original",
  },

  stepper: {
    "M2 content": "a new panel has no `aria-hidden` until the first use",
  },

  tree: {
    "M1 one by one": "with late items, none of them is a tab stop",
    "M1 together": "with late items, none of them is a tab stop",
    "M2 trigger": "with a new first item, none of them is a tab stop",
  },

  toolbar: {
    "M1 one by one": "each late item is a tab stop until the first key",
    "M1 together": "each late item is a tab stop until the first key",
    "M6 after the trigger": "it takes the items of the one inside",
    "M6 before the trigger": "it takes the items of the one inside",
  },

  resizable: {
    "M4 at rest": "a copy repeats the ids, and its parts refer to those of the original",
    "M4 in use": "a copy repeats the ids, and its parts refer to those of the original",
  },

  "scroll-area": {
    "M1 one by one": "a late scrollbar has no state until the first scroll",
    "M2 content": "the scrollbar refers to the viewport that is gone",
    "M2 trigger": "a new scrollbar has no state until the first scroll",
    "M4 at rest": "a copy repeats the ids, and its parts refer to those of the original",
    "M4 in use": "a copy repeats the ids, and its parts refer to those of the original",
    "M6 after the trigger": "it moves the scrollbar of the one inside, and not its own",
    "M6 before the trigger": "it moves the scrollbar of the one inside, and not its own",
  },

  toast: {
    "M1 one by one": "a close button that comes after the toast does nothing",
    "M2 trigger": "a new close button does nothing",
    "M3 at rest": "it listens to its close button once more, and sends `hp-dismiss` twice",
    M7: "it listens to its close button once more each time, and sends `hp-dismiss` for each one",
  },
};
