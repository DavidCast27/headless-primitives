/// <reference types="vite/client" />
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import baseCss from "@headless-primitives/utils/base.css?raw";
import "./index.js";
import type {
  HeadlessMenubar,
  HeadlessMenubarCheckboxItem,
  HeadlessMenubarContent,
  HeadlessMenubarItem,
  HeadlessMenubarMenu,
  HeadlessMenubarRadioGroup,
  HeadlessMenubarRadioItem,
  HeadlessMenubarSub,
  HeadlessMenubarSubContent,
  HeadlessMenubarSubTrigger,
} from "./index.js";

const menu = (value: string, label: string, items: string, triggerAttributes = "") => `
  <hp-menubar-menu value="${value}">
    <hp-menubar-trigger ${triggerAttributes}>${label}</hp-menubar-trigger>
    <hp-menubar-content>${items}</hp-menubar-content>
  </hp-menubar-menu>`;
const item = (value: string, label: string, attributes = "") =>
  `<hp-menubar-item value="${value}" ${attributes}>${label}</hp-menubar-item>`;
const sub = (label: string, items: string, attributes = "") => `
  <hp-menubar-sub ${attributes}>
    <hp-menubar-sub-trigger>${label}</hp-menubar-sub-trigger>
    <hp-menubar-sub-content>${items}</hp-menubar-sub-content>
  </hp-menubar-sub>`;

const FILE = menu("file", "File", item("new", "New") + item("open", "Open") + item("quit", "Quit"));
const EDIT = menu("edit", "Edit", item("undo", "Undo") + item("redo", "Redo"));
const VIEW = menu("view", "View", item("zoom", "Zoom") + item("full", "Full screen"));
const DISABLED_EDIT = EDIT.replace("<hp-menubar-trigger", "<hp-menubar-trigger disabled");

function mount(menus = FILE + EDIT + VIEW, attributes = ""): HeadlessMenubar {
  document.body.innerHTML = `<hp-menubar ${attributes}>${menus}</hp-menubar>`;
  return bar();
}

function create<T extends HTMLElement>(html: string): T {
  const template = document.createElement("div");
  template.innerHTML = html;
  return template.firstElementChild as T;
}

const bar = () => document.querySelector<HeadlessMenubar>("hp-menubar")!;
const triggers = () => [
  ...document.querySelectorAll<HTMLElement & { disabled: boolean }>("hp-menubar-trigger"),
];
const trigger = (label: string) =>
  triggers().find((element) => element.textContent!.trim() === label)!;
const panel = (label: string) =>
  trigger(label).parentElement!.querySelector<HeadlessMenubarContent>("hp-menubar-content")!;
const itemOf = (value: string) =>
  document.querySelector<HeadlessMenubarItem>(`hp-menubar-item[value="${value}"]`)!;
const byValue = <T extends HTMLElement>(value: string) =>
  document.querySelector<T>(`[role^="menuitem"][value="${value}"]`)!;

const subTriggers = () => [
  ...document.querySelectorAll<HeadlessMenubarSubTrigger>("hp-menubar-sub-trigger"),
];
const subTrigger = (label: string) =>
  subTriggers().find((element) => element.textContent!.trim() === label)!;
const subOf = (label: string) => subTrigger(label).parentElement as HeadlessMenubarSub;
const subPanel = (label: string) =>
  [...subOf(label).children].find((element): element is HeadlessMenubarSubContent =>
    element.matches("hp-menubar-sub-content"),
  )!;

const labels = (elements: Element[]) => elements.map((element) => element.textContent!.trim());
const focused = () => document.activeElement!.textContent!.trim();
const tabStops = () =>
  labels(triggers().filter((element) => element.getAttribute("tabindex") === "0"));
const openMenus = () =>
  labels(
    triggers().filter((element) => {
      const open = panel(element.textContent!.trim()).getAttribute("data-state") === "open";
      expect(element.getAttribute("aria-expanded")).toBe(String(open));
      expect(element.getAttribute("data-state")).toBe(open ? "open" : "closed");
      return open;
    }),
  );
/** The open submenus, after checking that all their parts agree. */
const openSubs = () =>
  labels(
    subTriggers().filter((element) => {
      const label = element.textContent!.trim();
      const open = subPanel(label).getAttribute("data-state") === "open";
      expect(element.getAttribute("aria-expanded")).toBe(String(open));
      expect(element.getAttribute("data-state")).toBe(open ? "open" : "closed");
      expect(subPanel(label).controller!.isOpen).toBe(open);
      return open;
    }),
  );

function checkedState(element: Element): boolean {
  const checked = element.getAttribute("aria-checked") === "true";
  expect(element.getAttribute("aria-checked")).toBe(String(checked));
  expect(element.getAttribute("data-state")).toBe(checked ? "checked" : "unchecked");
  return checked;
}

function press(key: string, init: KeyboardEventInit = {}): KeyboardEvent {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init });
  document.activeElement!.dispatchEvent(event);
  return event;
}

function pointer(type: string, target: Element, pointerType = "mouse") {
  target.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType }));
}

/**
 * Browsers also focus a disabled part, because it is a custom element with a `tabindex`. happy-dom
 * skips every element whose `disabled` is true, so the property is hidden from it for the call.
 */
function focusOn(target: HTMLElement) {
  Object.defineProperty(target, "disabled", { value: false, configurable: true });
  target.focus();
  delete (target as { disabled?: boolean }).disabled;
  expect(document.activeElement).toBe(target);
}

/** The events of a real press: it focuses the target before the click. */
function realClick(target: HTMLElement, pointerType = "mouse") {
  pointer("pointermove", target, pointerType);
  pointer("pointerdown", target, pointerType);
  pointer("pointerup", target, pointerType);
  focusOn(target);
  target.click();
}

function record(type: string, target: EventTarget = document.body) {
  const details: unknown[] = [];
  const listener = (event: Event) => details.push((event as CustomEvent).detail);
  target.addEventListener(type, listener);
  cleanups.push(() => target.removeEventListener(type, listener));
  return details;
}

/** Like `record`, for several types in the order they fire. */
function recordOrder(...types: string[]) {
  const events: [type: string, detail: unknown][] = [];
  const listener = (event: Event) => events.push([event.type, (event as CustomEvent).detail]);
  for (const type of types) {
    document.body.addEventListener(type, listener);
    cleanups.push(() => document.body.removeEventListener(type, listener));
  }
  return events;
}

/** Runs the pending mutation callbacks and animation frames. */
const settle = () => vi.advanceTimersByTimeAsync(50);

/** Runs only the pending mutation callbacks: what waits for a frame is too late. */
const deliverMutations = () => Promise.resolve();

let cleanups: (() => void)[] = [];

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanups.forEach((cleanup) => cleanup());
  cleanups = [];
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("hp-menubar", () => {
  describe("roles and ARIA", () => {
    it.each([
      ["hp-menubar", "menubar"],
      ["hp-menubar-menu", "none"],
      ["hp-menubar-trigger", "menuitem"],
      ["hp-menubar-content", "menu"],
      ["hp-menubar-item", "menuitem"],
    ])("gives %s the role %s", (tag, role) => {
      mount();
      expect(document.querySelector(tag)!.getAttribute("role")).toBe(role);
    });

    it("links each trigger with its panel", () => {
      mount();
      for (const element of triggers()) {
        const content = panel(element.textContent!.trim());
        expect(element.id).not.toBe("");
        expect(element.getAttribute("aria-haspopup")).toBe("menu");
        expect(element.getAttribute("aria-controls")).toBe(content.id);
        expect(content.getAttribute("aria-labelledby")).toBe(element.id);
      }
      expect(new Set(triggers().map((element) => element.id)).size).toBe(3);
      expect(openMenus()).toEqual([]);
    });

    it("keeps the ids of the consumer", async () => {
      mount(FILE.replace("-trigger ", "-trigger id='t' ").replace("-content>", "-content id='c'>"));
      await settle();
      expect(trigger("File").getAttribute("aria-controls")).toBe("c");
      expect(panel("File").getAttribute("aria-labelledby")).toBe("t");
    });

    it("makes panels and items focusable but no tab stops", () => {
      mount();
      expect(panel("File").getAttribute("tabindex")).toBe("-1");
      expect(itemOf("new").getAttribute("tabindex")).toBe("-1");
    });

    it("reflects the disabled state of an item, also from JavaScript", () => {
      mount(menu("file", "File", item("new", "New", "disabled") + item("open", "Open")));
      expect(itemOf("new").getAttribute("aria-disabled")).toBe("true");
      itemOf("new").disabled = false;
      itemOf("open").disabled = true;
      expect(itemOf("new").hasAttribute("aria-disabled")).toBe(false);
      expect(itemOf("open").getAttribute("aria-disabled")).toBe("true");
    });

    it("combines the disabled state of the menubar with each trigger's own", () => {
      const menubar = mount(FILE + DISABLED_EDIT);
      const states = () => triggers().map((element) => element.getAttribute("aria-disabled"));
      expect(states()).toEqual([null, "true"]);

      menubar.disabled = true;
      expect(states()).toEqual(["true", "true"]);
      expect(trigger("File").disabled).toBe(false);

      menubar.disabled = false;
      expect(states()).toEqual([null, "true"]);
    });
  });

  describe("tab stop", () => {
    it("is one trigger, which follows focus", () => {
      mount();
      expect(tabStops()).toEqual(["File"]);
      trigger("File").focus();
      press("ArrowRight");
      expect(tabStops()).toEqual(["Edit"]);
      trigger("View").focus();
      expect(tabStops()).toEqual(["View"]);
    });

    it("moves on when its trigger is removed", async () => {
      mount();
      trigger("Edit").focus();
      trigger("Edit").parentElement!.remove();
      await settle();
      expect(tabStops()).toEqual(["File"]);
    });

    it("moves on when its trigger is disabled, and skips disabled ones", () => {
      mount();
      trigger("File").disabled = true;
      expect(tabStops()).toEqual(["Edit"]);
      trigger("Edit").setAttribute("disabled", "");
      expect(tabStops()).toEqual(["View"]);
      focusOn(trigger("Edit"));
      expect(tabStops()).toEqual(["View"]);
    });

    it("moves on when its trigger was hidden by the time Tab is pressed", () => {
      mount();
      trigger("File").checkVisibility = () => false;
      press("Tab");
      expect(tabStops()).toEqual(["Edit"]);
    });

    it("exists while the whole menubar is hidden", () => {
      mount();
      triggers().forEach((element) => (element.checkVisibility = () => false));
      press("Tab");
      expect(tabStops()).toEqual(["File"]);
    });

    it("is gone while the menubar is disabled", () => {
      const menubar = mount();
      menubar.disabled = true;
      expect(tabStops()).toEqual([]);
      menubar.disabled = false;
      expect(tabStops()).toEqual(["File"]);
    });
  });

  describe("keys on a trigger", () => {
    it.each([
      ["ArrowRight", "File", "Edit"],
      ["ArrowRight", "View", "File"],
      ["ArrowLeft", "View", "Edit"],
      ["ArrowLeft", "File", "View"],
      ["Home", "View", "File"],
      ["End", "File", "View"],
      ["e", "File", "Edit"],
      ["V", "File", "View"],
    ])("%s moves from %s to %s", (key, from, to) => {
      mount();
      trigger(from).focus();
      const event = press(key);
      expect(focused()).toBe(to);
      expect(event.defaultPrevented).toBe(true);
      expect(openMenus()).toEqual([]);
    });

    it.each([
      ["ArrowRight", "Edit"],
      ["ArrowLeft", "View"],
      ["End", "View"],
      ["e", "Edit"],
    ])("%s keeps a menu open and emits one change", (key, to) => {
      const menubar = mount();
      trigger("File").focus();
      trigger("File").click();
      const changes = record("hp-value-change");
      press(key);
      expect(focused()).toBe(to);
      expect(openMenus()).toEqual([to]);
      expect(changes).toEqual([{ value: menubar.value }]);
    });

    it("mirrors Left and Right in RTL", () => {
      mount(undefined, 'style="direction: rtl"');
      trigger("File").focus();
      press("ArrowLeft");
      expect(focused()).toBe("Edit");
      press("ArrowRight");
      expect(focused()).toBe("File");
    });

    it("skips disabled triggers", () => {
      mount(FILE + DISABLED_EDIT + VIEW);
      trigger("File").focus();
      press("ArrowRight");
      expect(focused()).toBe("View");
      press("ArrowLeft");
      expect(focused()).toBe("File");
      press("e");
      expect(focused()).toBe("File");
    });

    describe.each([
      ["ArrowDown", "New"],
      ["ArrowUp", "Quit"],
      ["Enter", "New"],
      [" ", "New"],
    ])("%s", (key, expected) => {
      it("opens the menu", () => {
        const menubar = mount();
        const changes = record("hp-value-change");
        trigger("File").focus();
        const event = press(key);
        expect(openMenus()).toEqual(["File"]);
        expect(focused()).toBe(expected);
        expect(event.defaultPrevented).toBe(true);
        expect(menubar.value).toBe("file");
        expect(changes).toEqual([{ value: "file" }]);
      });

      it("enters a menu that is already open", () => {
        mount();
        trigger("File").focus();
        trigger("File").click();
        const changes = record("hp-value-change");
        press(key);
        expect(focused()).toBe(expected);
        expect(changes).toEqual([]);
      });

      it("does nothing on a disabled trigger", () => {
        mount(FILE + DISABLED_EDIT);
        focusOn(trigger("Edit"));
        expect(press(key).defaultPrevented).toBe(false);
        expect(openMenus()).toEqual([]);
      });
    });

    it("Space continues a search instead of opening", () => {
      mount(FILE + menu("go", "Go", "") + menu("go-to", "Go to", ""));
      trigger("File").focus();
      for (const key of ["g", "o", " ", "t"]) press(key);
      expect(focused()).toBe("Go to");
      expect(bar().value).toBe("");
    });

    it.each(["Shift", "CapsLock"])("%s does not end a search", (modifier) => {
      mount(FILE + menu("go", "Go", "") + menu("go-to", "Go To", ""));
      trigger("File").focus();
      for (const key of [modifier, "G", "o", modifier, " ", modifier, "T"]) press(key);
      expect(focused()).toBe("Go To");
      expect(bar().value).toBe("");
    });

    it("Space opens right after an arrow ends the search", () => {
      mount();
      trigger("File").focus();
      press("e");
      press("ArrowRight");
      press(" ");
      expect(openMenus()).toEqual(["View"]);
    });

    it("Escape closes the open menu, and the page sees that it was used", () => {
      mount();
      trigger("File").focus();
      trigger("File").click();
      const changes = record("hp-value-change");
      const used: boolean[] = [];
      document.body.addEventListener("keydown", (e) => used.push(e.defaultPrevented), {
        once: true,
      });
      expect(press("Escape").defaultPrevented).toBe(true);
      expect(used).toEqual([true]);
      expect(openMenus()).toEqual([]);
      expect(focused()).toBe("File");
      expect(changes).toEqual([{ value: "" }]);
    });

    it("Escape reaches the page when nothing is open", () => {
      mount();
      trigger("File").focus();
      const outer = record("keydown");
      expect(press("Escape").defaultPrevented).toBe(false);
      expect(outer).toHaveLength(1);
    });

    it("Tab closes the open menu and stays untouched", () => {
      mount();
      trigger("File").focus();
      trigger("File").click();
      const changes = record("hp-value-change");
      expect(press("Tab").defaultPrevented).toBe(false);
      expect(openMenus()).toEqual([]);
      expect(changes).toEqual([{ value: "" }]);
    });

    // In Safari, Tab stops at the buttons only with Option.
    it.each([
      ["a trigger", false],
      ["an item", true],
    ])("Tab with Option closes the open menu from %s", (_from, isInPanel) => {
      mount();
      trigger("File").focus();
      trigger("File").click();
      if (isInPanel) press("ArrowDown");
      expect(focused()).toBe(isInPanel ? "New" : "File");
      expect(press("Tab", { altKey: true, shiftKey: true }).defaultPrevented).toBe(false);
      expect(openMenus()).toEqual([]);
      expect(focused()).toBe("File");
    });

    it.each(["ctrlKey", "metaKey", "altKey"])("leaves combinations with %s alone", (modifier) => {
      mount();
      trigger("File").focus();
      expect(press("ArrowRight", { [modifier]: true }).defaultPrevented).toBe(false);
      expect(focused()).toBe("File");
    });
  });

  describe.each(["Enter", " "])("holding %j", (key) => {
    it("opens the menu without activating its first item", () => {
      mount();
      const selections = record("hp-select");
      const changes = record("hp-value-change");
      trigger("File").focus();
      press(key);
      press(key, { repeat: true });
      press(key, { repeat: true });
      expect(openMenus()).toEqual(["File"]);
      expect(focused()).toBe("New");
      expect(selections).toEqual([]);
      expect(changes).toEqual([{ value: "file" }]);
    });

    it("does not reopen the menu after activating an item", () => {
      mount();
      const selections = record("hp-select");
      trigger("File").focus();
      press("ArrowDown");
      press(key);
      const outer = record("keydown");
      expect(press(key, { repeat: true }).defaultPrevented).toBe(true);
      expect(outer).toEqual([]);
      expect(openMenus()).toEqual([]);
      expect(document.activeElement).toBe(trigger("File"));
      expect(selections).toHaveLength(1);
    });

    it("does not enter a menu that a click opened", () => {
      mount();
      trigger("File").click();
      press(key, { repeat: true });
      expect(openMenus()).toEqual(["File"]);
      expect(document.activeElement).toBe(trigger("File"));
    });
  });

  it("moves along the triggers while an arrow is held", () => {
    mount();
    trigger("File").focus();
    press("ArrowRight", { repeat: true });
    press("ArrowRight", { repeat: true });
    expect(focused()).toBe("View");
  });

  describe("keys in a panel", () => {
    it.each([
      ["ArrowRight", "File", "Edit", "Undo"],
      ["ArrowLeft", "Edit", "File", "New"],
      ["ArrowRight", "View", "File", "New"],
      ["ArrowLeft", "File", "View", "Zoom"],
    ])("%s goes from %s to the first item of %s", (key, from, to, first) => {
      const menubar = mount();
      trigger(from).focus();
      press("ArrowDown");
      const changes = record("hp-value-change");
      press(key);
      expect(openMenus()).toEqual([to]);
      expect(focused()).toBe(first);
      expect(changes).toEqual([{ value: menubar.value }]);
      expect(tabStops()).toEqual([to]);
    });

    it("mirrors Left and Right in RTL", () => {
      mount(undefined, 'style="direction: rtl"');
      trigger("File").focus();
      press("ArrowDown");
      press("ArrowLeft");
      expect(openMenus()).toEqual(["Edit"]);
    });

    it("skips disabled triggers", () => {
      mount(FILE + DISABLED_EDIT + VIEW);
      trigger("File").focus();
      press("ArrowDown");
      press("ArrowRight");
      expect(openMenus()).toEqual(["View"]);
    });

    it("stays in the only usable menu", () => {
      mount(FILE + DISABLED_EDIT);
      trigger("File").focus();
      press("ArrowDown");
      press("ArrowDown");
      press("ArrowRight");
      expect(openMenus()).toEqual(["File"]);
      expect(focused()).toBe("Open");
    });

    it("leaves the old panel even if the new one has no items", () => {
      mount(FILE + menu("empty", "Empty", ""));
      trigger("File").focus();
      press("ArrowDown");
      press("ArrowRight");
      expect(openMenus()).toEqual(["Empty"]);
      expect(focused()).toBe("Empty");
    });

    it("Escape closes the menu and focuses its trigger", () => {
      mount();
      trigger("Edit").focus();
      press("ArrowDown");
      const changes = record("hp-value-change");
      press("Escape");
      expect(openMenus()).toEqual([]);
      expect(focused()).toBe("Edit");
      expect(changes).toEqual([{ value: "" }]);
    });
  });

  describe("controls in a panel", () => {
    function openWith(html: string): HTMLElement {
      mount(menu("file", "File", html + item("new", "New") + item("open", "Open")) + EDIT);
      trigger("File").click();
      const control = panel("File").firstElementChild as HTMLElement;
      control.focus();
      return control;
    }

    it("lets the user type in a field, and keeps the arrows down and up", () => {
      const field = openWith("<input>");
      for (const key of [
        "o",
        " ",
        "Backspace",
        "Home",
        "End",
        "Enter",
        "ArrowLeft",
        "ArrowRight",
      ]) {
        expect(press(key).defaultPrevented, key).toBe(false);
        expect(document.activeElement, key).toBe(field);
      }
      expect(openMenus()).toEqual(["File"]);

      press("ArrowDown");
      expect(focused()).toBe("New");
    });

    it("closes with Escape from a field", () => {
      openWith("<input>");
      press("Escape");
      expect(openMenus()).toEqual([]);
      expect(document.activeElement).toBe(trigger("File"));
    });

    it("leaves focus in a field when the pointer crosses the items", () => {
      const field = openWith("<input>");
      pointer("pointermove", itemOf("open"));
      expect(document.activeElement).toBe(field);
    });

    it.each(["<button>B</button>", "<input type='checkbox'>"])("leaves Space to %s", (html) => {
      const control = openWith(html);
      expect(press(" ").defaultPrevented).toBe(false);
      expect(document.activeElement).toBe(control);
    });
  });

  describe("click", () => {
    it("toggles the menu and leaves focus on the trigger", () => {
      mount();
      const changes = record("hp-value-change");
      realClick(trigger("File"));
      expect(openMenus()).toEqual(["File"]);
      expect(document.activeElement).toBe(trigger("File"));
      realClick(trigger("File"));
      expect(openMenus()).toEqual([]);
      expect(changes).toEqual([{ value: "file" }, { value: "" }]);
    });

    it("focuses the trigger when the click did not, as assistive technology does", () => {
      mount();
      trigger("Edit").click();
      expect(document.activeElement).toBe(trigger("Edit"));
    });

    it("works on an element inside the trigger", () => {
      mount(FILE.replace("File", "<span>File</span>"));
      trigger("File").querySelector("span")!.click();
      expect(openMenus()).toEqual(["File"]);
    });

    it("does not open a disabled trigger", () => {
      mount(FILE + DISABLED_EDIT);
      realClick(trigger("Edit"));
      expect(openMenus()).toEqual([]);
    });

    it("does not open in a disabled menubar", () => {
      mount(undefined, "disabled");
      realClick(trigger("File"));
      expect(openMenus()).toEqual([]);
    });
  });

  describe("touch", () => {
    it("opens with a tap and stays open", () => {
      mount();
      const changes = record("hp-value-change");
      realClick(trigger("File"), "touch");
      expect(openMenus()).toEqual(["File"]);
      expect(changes).toEqual([{ value: "file" }]);
    });

    it("switches with a tap on another trigger, as one change", () => {
      mount();
      realClick(trigger("File"), "touch");
      const changes = record("hp-value-change");
      realClick(trigger("Edit"), "touch");
      expect(openMenus()).toEqual(["Edit"]);
      expect(changes).toEqual([{ value: "edit" }]);
    });

    it("switches as one change when focus was in the panel", () => {
      mount();
      trigger("File").focus();
      press("ArrowDown");
      const changes = record("hp-value-change");
      realClick(trigger("Edit"), "touch");
      expect(openMenus()).toEqual(["Edit"]);
      expect(changes).toEqual([{ value: "edit" }]);
    });

    it("closes the menu with a tap on a disabled trigger", () => {
      mount(FILE + DISABLED_EDIT);
      realClick(trigger("File"), "touch");
      const changes = record("hp-value-change");
      realClick(trigger("Edit"), "touch");
      expect(openMenus()).toEqual([]);
      expect(changes).toEqual([{ value: "" }]);
    });
  });

  describe("hover", () => {
    it("does nothing while every menu is closed", () => {
      mount();
      pointer("pointermove", trigger("File"));
      expect(openMenus()).toEqual([]);
    });

    it("switches when a menu is open, and moves focus out of the old panel", () => {
      mount();
      trigger("File").focus();
      press("ArrowDown");
      const changes = record("hp-value-change");
      pointer("pointermove", trigger("Edit"));
      pointer("pointermove", trigger("Edit"));
      expect(openMenus()).toEqual(["Edit"]);
      expect(document.activeElement).toBe(trigger("Edit"));
      expect(changes).toEqual([{ value: "edit" }]);
    });

    it("ignores touch and disabled triggers", () => {
      mount(FILE + DISABLED_EDIT + VIEW);
      trigger("File").click();
      pointer("pointermove", trigger("View"), "touch");
      pointer("pointermove", trigger("Edit"));
      expect(openMenus()).toEqual(["File"]);
    });
  });

  describe("dismissal", () => {
    it("closes on an outside press", () => {
      const menubar = mount();
      trigger("File").click();
      const changes = record("hp-value-change");
      pointer("pointerdown", document.body);
      expect(openMenus()).toEqual([]);
      expect(menubar.value).toBe("");
      expect(changes).toEqual([{ value: "" }]);
    });

    it("closes when focus leaves", () => {
      mount();
      const outside = document.createElement("button");
      document.body.append(outside);
      trigger("File").focus();
      press("ArrowDown");
      const changes = record("hp-value-change");
      outside.focus();
      expect(openMenus()).toEqual([]);
      expect(document.activeElement).toBe(outside);
      expect(changes).toEqual([{ value: "" }]);
    });

    it("closes a menu that code opened with Escape, wherever the focus is", () => {
      const menubar = mount();
      const outside = document.createElement("button");
      document.body.append(outside);
      const changes = record("hp-value-change");
      menubar.value = "file";
      expect(press("Escape").defaultPrevented).toBe(true);
      expect(openMenus()).toEqual([]);
      expect(focused(), "nothing had it").toBe("File");

      outside.focus();
      menubar.value = "edit";
      press("Escape");
      expect(openMenus()).toEqual([]);
      expect(document.activeElement).toBe(outside);
      expect(changes).toEqual([{ value: "" }, { value: "" }]);
    });

    it("stays open with an Escape that something else used", () => {
      mount();
      trigger("File").focus();
      press("ArrowDown");
      itemOf("new").addEventListener("keydown", (event) => event.preventDefault());
      press("Escape");
      expect(openMenus()).toEqual(["File"]);
    });

    it("closes on a click outside that has no press", () => {
      mount();
      trigger("File").focus();
      press("ArrowDown");
      const outside = document.createElement("button");
      document.body.append(outside);
      outside.click();
      expect(openMenus()).toEqual([]);
      expect(focused(), "the item is hidden").toBe("File");
    });

    it.each<[string, (outside: HTMLElement) => void]>([
      ["moves the focus", (outside) => outside.focus()],
      ["clicks an element outside", (outside) => outside.click()],
    ])("sends hp-value-change after hp-select when a listener %s", (_, act) => {
      const menubar = mount();
      const outside = document.createElement("button");
      document.body.append(outside);
      trigger("File").focus();
      press("ArrowDown");
      const log: string[] = [];
      menubar.addEventListener("hp-select", () => act(outside), { capture: true });
      menubar.addEventListener("hp-select", () => log.push("last listener"));
      menubar.addEventListener("hp-value-change", () => log.push("hp-value-change"));
      press("Enter");
      expect(log).toEqual(["last listener", "hp-value-change"]);
      expect(openMenus()).toEqual([]);
    });

    it.each([
      ["the property", (menubar: HeadlessMenubar) => (menubar.disabled = true)],
      ["the attribute", (menubar: HeadlessMenubar) => menubar.setAttribute("disabled", "")],
    ])("closes when it is disabled with %s, and reports it once", async (_name, disable) => {
      const menubar = mount();
      trigger("File").focus();
      press("ArrowDown");
      const changes = record("hp-value-change");
      disable(menubar);
      await settle();
      expect(openMenus()).toEqual([]);
      expect(menubar.value).toBe("");
      expect(focused()).toBe("File");
      expect(changes).toEqual([{ value: "" }]);

      menubar.value = "edit";
      menubar.disabled = true;
      await settle();
      expect(openMenus(), "code can open it, and nothing changed").toEqual(["Edit"]);
    });

    it("starts open and disabled, as the page says", async () => {
      mount(undefined, 'value="edit" disabled');
      await settle();
      expect(openMenus()).toEqual(["Edit"]);
    });

    it("can be undone by the change handler", () => {
      const menubar = mount();
      trigger("File").click();
      menubar.addEventListener("hp-value-change", () => (menubar.value = "file"), { once: true });
      pointer("pointerdown", document.body);
      expect(openMenus()).toEqual(["File"]);
    });
  });

  describe("value", () => {
    it("opens and closes from JavaScript without events or focus", () => {
      const menubar = mount();
      const changes = record("hp-value-change");
      menubar.value = "edit";
      expect(openMenus()).toEqual(["Edit"]);
      menubar.value = "view";
      expect(openMenus()).toEqual(["View"]);
      menubar.value = "";
      expect(openMenus()).toEqual([]);
      expect(document.activeElement).toBe(document.body);
      expect(changes).toEqual([]);
    });

    it("opens nothing when it is unknown", () => {
      const menubar = mount();
      menubar.value = "file";
      menubar.value = "nope";
      expect(openMenus()).toEqual([]);
      trigger("File").focus();
      expect(press("Escape").defaultPrevented).toBe(false);
    });

    it.each([null, undefined])("closes with %s", (empty) => {
      const menubar = mount();
      menubar.value = "file";
      menubar.value = empty as unknown as string;
      expect(menubar.value).toBe("");
      expect(openMenus()).toEqual([]);
    });

    it("works as an attribute and before the element is connected", () => {
      mount(undefined, 'value="edit"');
      expect(openMenus()).toEqual(["Edit"]);

      const menubar = create<HeadlessMenubar>(`<hp-menubar>${FILE + EDIT}</hp-menubar>`);
      menubar.value = "file";
      document.body.replaceChildren(menubar);
      expect(openMenus()).toEqual(["File"]);
    });

    it("opens disabled menus from code", () => {
      const menubar = mount(FILE + DISABLED_EDIT);
      menubar.value = "edit";
      expect(openMenus()).toEqual(["Edit"]);
    });

    it("does not leave focus in the panel it closes", () => {
      const menubar = mount();
      trigger("File").focus();
      press("ArrowDown");
      menubar.value = "edit";
      expect(document.activeElement).toBe(trigger("Edit"));
      press("ArrowDown");
      menubar.value = "";
      expect(document.activeElement).toBe(trigger("Edit"));
    });

    it("does not leave focus in the panel when the value of its menu changes", () => {
      const menubar = mount();
      trigger("File").focus();
      press("ArrowDown");
      menubar.querySelector<HeadlessMenubarMenu>("hp-menubar-menu")!.value = "other";
      expect(openMenus()).toEqual([]);
      expect(document.activeElement).toBe(trigger("File"));
    });

    it("moves focus from the trigger of the menu it closes to the one it opens", () => {
      const menubar = mount();
      trigger("File").click();
      expect(document.activeElement).toBe(trigger("File"));
      menubar.value = "edit";
      expect(document.activeElement).toBe(trigger("Edit"));
      menubar.value = "";
      expect(document.activeElement).toBe(trigger("Edit"));
    });

    it("leaves focus on a trigger whose menu was not open", () => {
      const menubar = mount();
      trigger("File").focus();
      menubar.value = "edit";
      expect(document.activeElement).toBe(trigger("File"));
    });

    it("is generated for a menu without one", () => {
      const menubar = mount(
        (FILE + EDIT).replace(/hp-menubar-menu value="\w+"/g, "hp-menubar-menu"),
      );
      trigger("Edit").click();
      expect(openMenus()).toEqual(["Edit"]);
      expect(menubar.value).not.toBe("");
      expect(menubar.value).toBe(
        menubar.querySelectorAll<HeadlessMenubarMenu>("hp-menubar-menu")[1].value,
      );
    });

    it("follows a menu whose value changes, silently", () => {
      const menubar = mount();
      const changes = record("hp-value-change");
      menubar.value = "help";
      menubar.querySelector<HeadlessMenubarMenu>("hp-menubar-menu")!.value = "help";
      expect(openMenus()).toEqual(["File"]);
      menubar.querySelector<HeadlessMenubarMenu>("hp-menubar-menu")!.value = "file";
      expect(openMenus()).toEqual([]);
      expect(changes).toEqual([]);
    });
  });

  describe("select", () => {
    it("bubbles, closes the menu and focuses the trigger", () => {
      mount();
      const selections = record("hp-select");
      const changes = record("hp-value-change");
      trigger("File").click();
      itemOf("open").click();
      expect(selections).toEqual([{ value: "open", label: "Open", item: itemOf("open") }]);
      expect(openMenus()).toEqual([]);
      expect(document.activeElement).toBe(trigger("File"));
      expect(changes).toEqual([{ value: "file" }, { value: "" }]);
    });

    it.each(["Enter", " "])("works with the key %j", (key) => {
      mount();
      const selections = record("hp-select");
      trigger("File").focus();
      press("ArrowDown");
      press(key);
      expect(selections).toHaveLength(1);
      expect(openMenus()).toEqual([]);
    });

    it("keeps the menu open when it is prevented", () => {
      const menubar = mount();
      menubar.addEventListener("hp-select", (event) => event.preventDefault());
      trigger("File").focus();
      press("ArrowDown");
      press("Enter");
      expect(openMenus()).toEqual(["File"]);
      expect(document.activeElement).toBe(itemOf("new"));
    });

    it("closes the menu even if the handler removes the item", () => {
      const menubar = mount();
      menubar.addEventListener("hp-select", () => itemOf("new").remove());
      trigger("File").click();
      itemOf("new").click();
      expect(openMenus()).toEqual([]);
    });

    it("ignores disabled items and has no label without text", () => {
      mount(menu("file", "File", item("off", "Off", "disabled") + item("icon", "")));
      const selections = record("hp-select");
      trigger("File").click();
      itemOf("off").click();
      itemOf("icon").click();
      expect(selections).toEqual([{ value: "icon", label: null, item: expect.anything() }]);
    });

    it("never emits hp-open or hp-close", () => {
      mount();
      const forbidden = [record("hp-open"), record("hp-close")];
      trigger("File").focus();
      press("ArrowDown");
      press("ArrowRight");
      press("Enter");
      realClick(trigger("File"));
      press("Escape");
      expect(forbidden).toEqual([[], []]);
    });
  });

  describe("a click listener of the page on the item", () => {
    const listeners: [string, (event: Event, element: HTMLElement) => void][] = [
      ["stops the click", (event) => event.stopPropagation()],
      ["replaces the child that was clicked", (_, element) => (element.innerHTML = "<b>on</b>")],
      ["removes the item", (_, element) => element.remove()],
    ];
    const inMenu = item("a", "<b>A</b>") + item("z", "Z");

    describe.each([
      ["a menu", inMenu],
      ["a submenu", sub("Share", inMenu, "open")],
    ])("in %s", (_, items) => {
      it.each(listeners)("%s, and the item is still selected", (_name, listener) => {
        mount(menu("file", "File", items));
        const element = itemOf("a");
        const onSelect = vi.fn((event: Event) => (event as CustomEvent).detail);
        const onItemSelect = vi.fn();
        bar().addEventListener("hp-select", onSelect);
        element.addEventListener("hp-select", onItemSelect);
        element.addEventListener("click", (event) => listener(event, element));
        trigger("File").click();

        element.querySelector("b")!.click();

        expect(onSelect).toHaveBeenCalledOnce();
        expect(onSelect).toHaveReturnedWith(expect.objectContaining({ value: "a", item: element }));
        expect(onItemSelect).toHaveBeenCalledOnce();
        expect(openMenus()).toEqual([]);
        expect(document.activeElement).toBe(trigger("File"));
      });
    });

    it("replaces the trigger of the menu, and the item is still selected", () => {
      mount();
      const onSelect = vi.fn();
      bar().addEventListener("hp-select", onSelect);
      itemOf("new").addEventListener("click", () => {
        trigger("File").replaceWith(trigger("File").cloneNode(true));
      });
      trigger("File").click();
      itemOf("new").click();
      expect(onSelect).toHaveBeenCalledOnce();
      expect(openMenus()).toEqual([]);
    });

    describe("on a checkbox or radio item that it or a handler removes", () => {
      const CHECKABLE = menu(
        "view",
        "View",
        `<hp-menubar-checkbox-item value="ruler">Ruler</hp-menubar-checkbox-item>
        <hp-menubar-radio-group value="light">
          <hp-menubar-radio-item value="dark">Dark</hp-menubar-radio-item>
        </hp-menubar-radio-group>`,
      );

      function setup(value: string) {
        mount(CHECKABLE);
        const log: string[] = [];
        const element = byValue(value);
        const group = document.querySelector<HeadlessMenubarRadioGroup>("hp-menubar-radio-group")!;
        for (const type of ["hp-change", "hp-select"]) {
          element.addEventListener(type, () => log.push(`item ${type}`));
          bar().addEventListener(type, () => log.push(`bar ${type}`));
        }
        trigger("View").click();
        return { element, group, log };
      }

      it("reports the change of a removed checkbox item only on the item", () => {
        const { element, log } = setup("ruler");
        element.addEventListener("click", () => element.remove());
        element.click();
        expect(log).toEqual(["item hp-change", "item hp-select", "bar hp-select"]);
        expect((element as HeadlessMenubarCheckboxItem).checked).toBe(true);
        expect(openMenus()).toEqual([]);
      });

      it("selects a removed radio item without changing its group", () => {
        const { element, group, log } = setup("dark");
        element.addEventListener("click", () => element.remove());
        element.click();
        expect(log).toEqual(["item hp-select", "bar hp-select"]);
        expect(group.value).toBe("light");
        expect(openMenus()).toEqual([]);
      });

      it.each(["ruler", "dark"])("selects %s when an hp-change handler removes it", (value) => {
        const { element, log } = setup(value);
        bar().addEventListener("hp-change", () => element.remove());
        element.click();
        expect(log.filter((entry) => entry.endsWith("select"))).toEqual([
          "item hp-select",
          "bar hp-select",
        ]);
        expect(openMenus()).toEqual([]);
      });

      it("reports hp-select once when an hp-change handler removes the menubar", () => {
        const { element, log } = setup("ruler");
        const menubar = bar();
        menubar.addEventListener("hp-change", () => menubar.remove());
        element.click();
        expect(log.filter((entry) => entry === "bar hp-select")).toHaveLength(1);
      });
    });

    it("keeps the menu open when hp-select of a removed item is prevented", () => {
      mount();
      bar().addEventListener("hp-select", (event) => event.preventDefault());
      const element = itemOf("new");
      element.addEventListener("click", () => element.remove());
      trigger("File").click();
      element.click();
      expect(openMenus()).toEqual(["File"]);
    });
  });

  describe("focus during an activation", () => {
    const SHARE = menu(
      "file",
      "File",
      `${item("new", "New")}
       <hp-menubar-checkbox-item value="wrap">Wrap</hp-menubar-checkbox-item>
       <hp-menubar-radio-group>
         <hp-menubar-radio-item value="dark">Dark</hp-menubar-radio-item>
       </hp-menubar-radio-group>
       ${sub("Share", item("email", "Email"))}`,
    );

    /** Opens File, and Share too if the item is in there, and focuses the item. */
    function enterItem(value: string): HTMLElement {
      trigger("File").focus();
      press("ArrowDown");
      if (value === "email") {
        subTrigger("Share").focus();
        press("ArrowRight");
      }
      byValue(value).focus();
      return byValue(value);
    }

    function recordFocus() {
      const seen: [type: string, element: Element | null][] = [];
      for (const type of ["hp-change", "hp-select"]) {
        bar().addEventListener(type, () => seen.push([type, document.activeElement]));
      }
      return seen;
    }

    // A dialog opened by the handler returns focus to where it was, and the item is hidden by then.
    it.each([
      ["new", ["hp-select"]],
      ["wrap", ["hp-change", "hp-select"]],
      ["dark", ["hp-change", "hp-select"]],
      ["email", ["hp-select"]],
    ])("is on the top-level trigger when %s reports %j", (value, types) => {
      for (const activate of [() => press("Enter"), () => byValue(value).click()]) {
        mount(SHARE);
        enterItem(value);
        const seen = recordFocus();
        const changes = record("hp-value-change");
        activate();
        expect(seen).toEqual(types.map((type) => [type, trigger("File")]));
        expect(openMenus()).toEqual([]);
        expect(document.activeElement).toBe(trigger("File"));
        expect(changes).toEqual([{ value: "" }]);
      }
    });

    it("keeps the menu and its submenus open until the events are over", () => {
      mount(SHARE);
      enterItem("email");
      const changes = record("hp-value-change");
      const open: string[][] = [];
      bar().addEventListener("hp-select", () => {
        open.push(openMenus(), openSubs());
        expect(changes).toEqual([]);
      });
      press("Enter");
      expect(open).toEqual([["File"], ["Share"]]);
      expect(changes).toEqual([{ value: "" }]);
    });

    it.each(["new", "wrap", "email"])("returns to %s when hp-select is prevented", (value) => {
      mount(SHARE);
      const element = enterItem(value);
      const changes = record("hp-value-change");
      bar().addEventListener("hp-select", (event) => event.preventDefault());
      press("Enter");
      expect(document.activeElement).toBe(element);
      expect(element.hasAttribute("data-highlighted")).toBe(true);
      expect(openMenus()).toEqual(["File"]);
      expect(openSubs()).toEqual(value === "email" ? ["Share"] : []);
      expect(changes).toEqual([]);
    });

    it.each([true, false])("stays where a handler moved it (prevented: %s)", (prevented) => {
      mount(SHARE);
      const outside = document.createElement("button");
      document.body.append(outside);
      enterItem("email");
      const changes = record("hp-value-change");
      bar().addEventListener("hp-select", (event) => {
        if (prevented) event.preventDefault();
        outside.focus();
      });
      press("Enter");
      expect(document.activeElement).toBe(outside);
      expect(changes).toEqual([{ value: "" }]);
    });

    it.each<[string, (menubar: HeadlessMenubar) => void]>([
      [
        "replaces the trigger",
        () => trigger("File").replaceWith(create("<hp-menubar-trigger>File</hp-menubar-trigger>")),
      ],
      ["moves the menubar", (menubar) => document.body.append(menubar)],
    ])("stays where a handler moved it when the handler also %s", (_, act) => {
      const menubar = mount(SHARE);
      const outside = document.createElement("input");
      document.body.append(outside);
      enterItem("new");
      menubar.addEventListener("hp-select", () => {
        outside.focus();
        act(menubar);
      });
      press("Enter");
      expect(document.activeElement).toBe(outside);
      expect(openMenus()).toEqual([]);
    });

    it("stays on another item that a handler focused", () => {
      mount(SHARE);
      enterItem("new");
      bar().addEventListener("hp-select", (event) => {
        event.preventDefault();
        byValue("wrap").focus();
      });
      press("Enter");
      expect(document.activeElement).toBe(byValue("wrap"));
      expect(openMenus()).toEqual(["File"]);
    });

    it("does not return to an item whose menu a handler closed", () => {
      const menubar = mount(SHARE);
      enterItem("new");
      menubar.addEventListener("hp-select", (event) => {
        event.preventDefault();
        menubar.value = "";
      });
      press("Enter");
      expect(document.activeElement).toBe(trigger("File"));
    });

    it.each(["wrap", "dark"])("does not move when Space changes %s", (value) => {
      mount(SHARE);
      const element = enterItem(value);
      const seen = recordFocus();
      const moves = record("focusin");
      press(" ");
      expect(seen).toEqual([
        ["hp-change", element],
        ["hp-select", element],
      ]);
      expect(moves).toEqual([]);
    });

    it.each([true, false])("follows a menu that a handler opened (prevented: %s)", (prevented) => {
      const menubar = mount(SHARE + EDIT);
      enterItem("new");
      menubar.addEventListener("hp-select", (event) => {
        if (prevented) event.preventDefault();
        menubar.value = "edit";
      });
      press("Enter");
      expect(openMenus()).toEqual(["Edit"]);
      expect(document.activeElement).toBe(trigger("Edit"));
    });

    describe("when a handler replaces the trigger", () => {
      function replaceTriggerOnSelect(prevented: boolean) {
        bar().addEventListener("hp-select", (event) => {
          if (prevented) event.preventDefault();
          trigger("File").replaceWith(create("<hp-menubar-trigger>Archive</hp-menubar-trigger>"));
        });
      }

      it.each(["new", "wrap", "email"])("returns to %s when hp-select is prevented", (value) => {
        mount(SHARE);
        const element = enterItem(value);
        replaceTriggerOnSelect(true);
        const changes = record("hp-value-change");
        press("Enter");
        expect(document.activeElement).toBe(element);
        expect(openMenus()).toEqual(["Archive"]);
        expect(changes).toEqual([]);
        press("Escape");
        if (value === "email") press("Escape");
        expect(document.activeElement).toBe(trigger("Archive"));
      });

      it("closes the menu and focuses the new trigger", () => {
        mount(SHARE);
        enterItem("new");
        replaceTriggerOnSelect(false);
        const changes = record("hp-value-change");
        press("Enter");
        expect(openMenus()).toEqual([]);
        expect(document.activeElement).toBe(trigger("Archive"));
        expect(changes).toEqual([{ value: "" }]);
      });

      it("stays where the handler moved it", () => {
        mount(SHARE);
        const outside = document.createElement("button");
        document.body.append(outside);
        enterItem("new");
        replaceTriggerOnSelect(true);
        bar().addEventListener("hp-select", () => outside.focus());
        press("Enter");
        expect(document.activeElement).toBe(outside);
      });

      // In a shadow root, `activeElement` is null both when focus is lost and when it is outside.
      it("stays where the handler moved it outside the shadow root of the menubar", () => {
        const outside = document.createElement("button");
        const host = document.createElement("div");
        document.body.append(outside, host);
        const root = host.attachShadow({ mode: "open" });
        root.innerHTML = `<hp-menubar>${FILE}</hp-menubar>`;
        const pressInRoot = (key: string) =>
          root.activeElement!.dispatchEvent(
            new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
          );
        root.querySelector("hp-menubar")!.addEventListener("hp-select", (event) => {
          event.preventDefault();
          root
            .querySelector("hp-menubar-trigger")!
            .replaceWith(create("<hp-menubar-trigger>Archive</hp-menubar-trigger>"));
          outside.focus();
        });
        root.querySelector<HTMLElement>("hp-menubar-trigger")!.focus();
        pressInRoot("ArrowDown");
        expect(root.activeElement).toBe(root.querySelector('hp-menubar-item[value="new"]'));
        pressInRoot("Enter");
        expect(document.activeElement).toBe(outside);
      });
    });
  });

  // A dialog returns focus to where it was when it opened. Space leaves it on the item, which is
  // hidden once focus moves into the dialog and the menu closes.
  describe("focus that returns to an item of a closed menu", () => {
    const VIEW_MENU = menu(
      "view",
      "View",
      `<hp-menubar-checkbox-item value="wrap">Wrap</hp-menubar-checkbox-item>
       <hp-menubar-radio-group>
         <hp-menubar-radio-item value="dark">Dark</hp-menubar-radio-item>
       </hp-menubar-radio-group>
       ${sub("More", item("deep", "Deep"))}`,
    );

    const okOf = (dialog: HTMLDialogElement) => dialog.querySelector("button")!;

    /** Changes the item with Space and moves focus into a dialog, which closes the menu. */
    function openDialogFrom(value: string): { element: HTMLElement; dialog: HTMLDialogElement } {
      mount(FILE + VIEW_MENU);
      const dialog = create<HTMLDialogElement>("<dialog><button>OK</button></dialog>");
      document.body.append(dialog);
      trigger("View").focus();
      press("ArrowDown");
      const element = byValue<HTMLElement>(value);
      element.focus();
      press(" ");
      expect(openMenus()).toEqual(["View"]);
      expect(document.activeElement).toBe(element);
      dialog.show();
      okOf(dialog).focus();
      expect(openMenus()).toEqual([]);
      return { element, dialog };
    }

    it.each(["wrap", "dark"])("goes to the trigger when code focuses %s", (value) => {
      const { element } = openDialogFrom(value);
      const changes = record("hp-value-change");
      element.focus();
      expect(document.activeElement).toBe(trigger("View"));
      expect(openMenus()).toEqual([]);
      expect(changes).toEqual([]);
    });

    it("goes to the top-level trigger from an item of a submenu", () => {
      mount(FILE + VIEW_MENU);
      trigger("View").focus();
      press("ArrowUp");
      press("ArrowRight");
      expect(focused()).toBe("Deep");
      bar().value = "";
      itemOf("deep").focus();
      expect(document.activeElement).toBe(trigger("View"));
    });

    it("still focuses an item of an open menu", () => {
      const menubar = mount(FILE + VIEW_MENU);
      menubar.value = "view";
      byValue<HTMLElement>("wrap").focus();
      expect(document.activeElement).toBe(byValue("wrap"));
    });

    // The browser returns focus by itself, without calling `focus()`, and a hidden item cannot
    // take it. Chromium then leaves focus in the closed dialog until the event is over.
    describe("when a native dialog closes", () => {
      it.each(["wrap", "dark"])("goes to the trigger from the closed dialog (%s)", (value) => {
        const { dialog } = openDialogFrom(value);
        dialog.close();
        expect(document.activeElement).toBe(trigger("View"));
        expect(openMenus()).toEqual([]);
      });

      it("goes to the trigger when the close already left focus nowhere", () => {
        const { dialog } = openDialogFrom("wrap");
        dialog.open = false;
        okOf(dialog).blur();
        dialog.dispatchEvent(new Event("close"));
        expect(document.activeElement).toBe(trigger("View"));
      });

      it("does not scroll to the trigger", () => {
        const { dialog } = openDialogFrom("wrap");
        const focus = vi.spyOn(trigger("View"), "focus");
        dialog.close();
        expect(focus).toHaveBeenCalledWith({ preventScroll: true });
      });

      // A click on an empty part of the page.
      it("leaves focus nowhere after the user took it out of the open dialog", () => {
        const { dialog } = openDialogFrom("wrap");
        okOf(dialog).blur();
        dialog.close();
        expect(document.activeElement).toBe(document.body);
      });

      it("goes to the trigger when focus left the open dialog and came back", () => {
        const { dialog } = openDialogFrom("wrap");
        okOf(dialog).blur();
        okOf(dialog).focus();
        dialog.close();
        expect(document.activeElement).toBe(trigger("View"));
      });

      it("leaves focus on another element that took it", () => {
        const { dialog } = openDialogFrom("wrap");
        const outside = document.createElement("button");
        document.body.append(outside);
        outside.focus();
        dialog.close();
        expect(document.activeElement).toBe(outside);
      });

      it("leaves focus in a dialog that opened again, until the close that follows", () => {
        const { dialog } = openDialogFrom("wrap");
        // The event of a `close()` arrives after a `show()` in the same task.
        dialog.dispatchEvent(new Event("close"));
        expect(document.activeElement).toBe(okOf(dialog));
        dialog.close();
        expect(document.activeElement).toBe(trigger("View"));
      });

      it("moves focus only once", () => {
        const { dialog } = openDialogFrom("wrap");
        dialog.close();
        trigger("View").blur();
        dialog.show();
        dialog.close();
        expect(document.activeElement).toBe(document.body);
      });

      it("ignores a dialog that the menubar is in", () => {
        document.body.innerHTML = `<dialog open><hp-menubar>${VIEW_MENU}</hp-menubar><button>OK</button></dialog>`;
        const dialog = document.querySelector("dialog")!;
        trigger("View").focus();
        press("ArrowDown");
        okOf(dialog).focus();
        expect(openMenus()).toEqual([]);
        dialog.close();
        expect(document.activeElement).toBe(okOf(dialog));
      });
    });
  });

  describe("removing the focused item", () => {
    const NESTED = menu(
      "file",
      "File",
      item("new", "New") + item("open", "Open") + sub("Share", item("email", "Email")),
    );

    function enterShare() {
      trigger("File").focus();
      press("ArrowUp");
      press("ArrowRight");
      expect(focused()).toBe("Email");
    }

    it("moves focus to its panel, where the keys still work", async () => {
      mount(NESTED);
      trigger("File").focus();
      press("ArrowDown");
      const changes = record("hp-value-change");
      itemOf("new").remove();
      await deliverMutations();
      expect(document.activeElement).toBe(panel("File"));
      expect(openMenus()).toEqual(["File"]);
      expect(changes).toEqual([]);
      press("ArrowDown");
      expect(focused()).toBe("Open");
      itemOf("open").remove();
      await deliverMutations();
      press("Escape");
      expect(document.activeElement).toBe(trigger("File"));
    });

    it("moves focus to the panel of a submenu", async () => {
      mount(NESTED);
      enterShare();
      itemOf("email").remove();
      await deliverMutations();
      expect(document.activeElement).toBe(subPanel("Share"));
      expect(openSubs()).toEqual(["Share"]);
      press("ArrowLeft");
      expect(document.activeElement).toBe(subTrigger("Share"));
    });

    it("moves focus to the panel around a submenu that was removed with it", async () => {
      mount(NESTED);
      enterShare();
      subOf("Share").remove();
      await deliverMutations();
      expect(document.activeElement).toBe(panel("File"));
    });

    it("leaves focus alone when it is somewhere else", async () => {
      mount(NESTED);
      trigger("File").focus();
      press("ArrowDown");
      itemOf("open").remove();
      await deliverMutations();
      expect(document.activeElement).toBe(itemOf("new"));
      itemOf("new").remove();
      trigger("File").focus();
      await deliverMutations();
      expect(document.activeElement).toBe(trigger("File"));
    });

    it("does not follow a removal after code took focus away from the item", async () => {
      mount(NESTED);
      trigger("File").focus();
      press("ArrowDown");
      itemOf("new").blur();
      itemOf("open").remove();
      await deliverMutations();
      expect(document.activeElement).toBe(document.body);
    });

    it("does not take focus for an item that had it before the menu closed", async () => {
      const menubar = mount(NESTED);
      trigger("File").focus();
      press("ArrowDown");
      const old = itemOf("new");
      pointer("pointerdown", document.body);
      old.blur();
      menubar.value = "file";
      old.remove();
      await deliverMutations();
      expect(openMenus()).toEqual(["File"]);
      expect(document.activeElement).toBe(document.body);
    });

    describe("while the document does not have focus", () => {
      beforeEach(() => {
        mount(NESTED);
        trigger("File").focus();
        press("ArrowDown");
        vi.spyOn(document, "hasFocus").mockReturnValue(false);
      });

      // `focus()` would take focus from the page around the frame, where the user is working.
      it("leaves focus alone in a frame", async () => {
        vi.stubGlobal("parent", {});
        cleanups.push(() => vi.unstubAllGlobals());
        expect(window.parent).not.toBe(window);
        itemOf("new").remove();
        await deliverMutations();
        expect(document.activeElement).toBe(document.body);
        expect(openMenus()).toEqual(["File"]);
      });

      it("still moves focus to the panel in a page of its own, as in an inactive window", async () => {
        expect(window.parent).toBe(window);
        itemOf("new").remove();
        await deliverMutations();
        expect(document.activeElement).toBe(panel("File"));
      });
    });
  });

  describe("changes in the DOM", () => {
    it("wires a menu added later", async () => {
      const menubar = mount(FILE);
      menubar.append(create(EDIT));
      await settle();
      expect(tabStops()).toEqual(["File"]);
      trigger("Edit").click();
      expect(openMenus()).toEqual(["Edit"]);
      press("ArrowDown");
      expect(focused()).toBe("Undo");
    });

    it("opens a menu that arrives after its value was set", () => {
      const menubar = mount(FILE);
      menubar.value = "edit";
      menubar.append(create(EDIT));
      expect(openMenus()).toEqual(["Edit"]);
    });

    it("wires a panel that replaces another", async () => {
      mount();
      const old = panel("File");
      old.replaceWith(create(`<hp-menubar-content>${item("late", "Late")}</hp-menubar-content>`));
      await settle();
      expect(old.controller).toBeNull();
      expect(trigger("File").getAttribute("aria-controls")).toBe(panel("File").id);
      trigger("File").focus();
      press("ArrowDown");
      expect(focused()).toBe("Late");
    });

    it("wires a trigger that replaces another", async () => {
      mount();
      trigger("File").replaceWith(create("<hp-menubar-trigger>Archive</hp-menubar-trigger>"));
      await settle();
      expect(panel("Archive").getAttribute("aria-labelledby")).toBe(trigger("Archive").id);
      trigger("Archive").focus();
      press("ArrowDown");
      press("Escape");
      expect(focused()).toBe("Archive");
    });

    it("resets the trigger when its open panel is removed", async () => {
      mount();
      trigger("File").click();
      panel("File").remove();
      await settle();
      expect(trigger("File").getAttribute("aria-expanded")).toBe("false");
      expect(trigger("File").hasAttribute("aria-controls")).toBe(false);
    });

    it("keeps working after it moves, with each action firing once", async () => {
      const menubar = mount();
      const destination = document.createElement("section");
      document.body.append(destination);
      destination.append(menubar);
      await settle();

      const changes = record("hp-value-change");
      const selections = record("hp-select");
      expect(tabStops()).toEqual(["File"]);
      trigger("File").click();
      expect(openMenus()).toEqual(["File"]);
      press("ArrowDown");
      press("ArrowRight");
      expect(focused()).toBe("Undo");
      press("Enter");
      expect(changes).toEqual([{ value: "file" }, { value: "edit" }, { value: "" }]);
      expect(selections).toHaveLength(1);
    });

    // innerHTML connects the menubar while its children still wait for their upgrade.
    it("ignores a menu that is not upgraded yet", () => {
      const menubar = mount();
      const edit = trigger("Edit").parentElement!;
      const upgraded = Object.getPrototypeOf(edit) as object;
      Object.setPrototypeOf(edit, HTMLElement.prototype);
      expect(() => menubar.refresh()).not.toThrow();
      Object.setPrototypeOf(edit, upgraded);
    });

    // Browsers mark a whole tree as connected first, so the menubar can open a panel before the
    // panel itself connects.
    it("shows a panel that opened before its own connectedCallback", () => {
      const menubar = mount();
      menubar.value = "file";
      panel("File").connectedCallback();
      expect(openMenus()).toEqual(["File"]);
    });

    it("shows as closed a panel that is marked as open after it connects", async () => {
      mount();
      panel("File").setAttribute("data-state", "open");
      await settle();
      expect(openMenus()).toEqual([]);
    });

    it("stays open when it moves while open", () => {
      const menubar = mount();
      trigger("File").click();
      const changes = record("hp-value-change");
      const destination = document.createElement("section");
      document.body.append(destination);
      destination.append(menubar);
      expect(openMenus()).toEqual(["File"]);
      pointer("pointerdown", document.body);
      expect(changes).toEqual([{ value: "" }]);
    });

    it("stops listening once removed", async () => {
      const menubar = mount();
      trigger("File").click();
      const changes = record("hp-value-change", menubar);
      const content = panel("File");
      menubar.remove();
      await settle();
      pointer("pointerdown", document.body);
      expect(content.controller).toBeNull();
      expect(changes).toEqual([]);
    });
  });

  describe("checkbox items", () => {
    const VIEW_CHECKS = menu(
      "view",
      "View",
      `<hp-menubar-checkbox-item value="ruler">Ruler</hp-menubar-checkbox-item>
       <hp-menubar-checkbox-item value="grid" checked>Grid</hp-menubar-checkbox-item>
       <hp-menubar-checkbox-item value="off" disabled>Off</hp-menubar-checkbox-item>`,
    );
    const checkbox = (value: string) => byValue<HeadlessMenubarCheckboxItem>(value);

    it("exposes its role and state", () => {
      mount(VIEW_CHECKS);
      expect(checkbox("ruler").getAttribute("role")).toBe("menuitemcheckbox");
      expect(checkbox("ruler").getAttribute("tabindex")).toBe("-1");
      expect(checkedState(checkbox("ruler"))).toBe(false);
      expect(checkedState(checkbox("grid"))).toBe(true);
    });

    it("toggles with a click, reports it and closes the menu", () => {
      mount(VIEW_CHECKS);
      const events = recordOrder("hp-change", "hp-select", "hp-value-change");
      trigger("View").click();
      checkbox("ruler").click();
      expect(checkbox("ruler").checked).toBe(true);
      expect(checkedState(checkbox("ruler"))).toBe(true);
      expect(openMenus()).toEqual([]);
      expect(document.activeElement).toBe(trigger("View"));
      expect(events).toEqual([
        ["hp-value-change", { value: "view" }],
        ["hp-change", { checked: true }],
        ["hp-select", { value: "ruler", label: "Ruler", item: checkbox("ruler") }],
        ["hp-value-change", { value: "" }],
      ]);

      trigger("View").click();
      checkbox("ruler").click();
      expect(checkedState(checkbox("ruler"))).toBe(false);
      expect(events[5]).toEqual(["hp-change", { checked: false }]);
    });

    it("has its new state by the time hp-change fires", () => {
      mount(VIEW_CHECKS);
      const seen: boolean[] = [];
      checkbox("ruler").addEventListener("hp-change", () => {
        seen.push(checkbox("ruler").checked, checkedState(checkbox("ruler")));
      });
      trigger("View").click();
      checkbox("ruler").click();
      expect(seen).toEqual([true, true]);
    });

    it("toggles with Enter and closes the menu", () => {
      mount(VIEW_CHECKS);
      trigger("View").focus();
      press("ArrowDown");
      press("Enter");
      expect(checkedState(checkbox("ruler"))).toBe(true);
      expect(openMenus()).toEqual([]);
    });

    it("toggles with Space and keeps the menu open and focus on the item", () => {
      mount(VIEW_CHECKS);
      const changes = record("hp-change");
      const selections = record("hp-select");
      trigger("View").focus();
      press("ArrowDown");
      press(" ");
      expect(checkedState(checkbox("ruler"))).toBe(true);
      expect(openMenus()).toEqual(["View"]);
      expect(document.activeElement).toBe(checkbox("ruler"));
      press(" ");
      expect(checkedState(checkbox("ruler"))).toBe(false);
      expect(changes).toEqual([{ checked: true }, { checked: false }]);
      expect(selections).toHaveLength(2);
    });

    it("keeps the change when hp-select is prevented, and the menu open", () => {
      const menubar = mount(VIEW_CHECKS);
      menubar.addEventListener("hp-select", (event) => event.preventDefault());
      trigger("View").click();
      checkbox("ruler").click();
      expect(checkedState(checkbox("ruler"))).toBe(true);
      expect(openMenus()).toEqual(["View"]);
    });

    it("closes the menu even if the hp-change handler removes the item", () => {
      const menubar = mount(VIEW_CHECKS);
      menubar.addEventListener("hp-change", () => checkbox("ruler").remove());
      trigger("View").click();
      checkbox("ruler").click();
      expect(openMenus()).toEqual([]);
    });

    it("follows `checked` and `disabled` from JavaScript without events", async () => {
      mount(VIEW_CHECKS);
      const events = recordOrder("hp-change", "hp-select");
      checkbox("ruler").checked = true;
      checkbox("grid").checked = false;
      checkbox("grid").disabled = true;
      expect(checkedState(checkbox("ruler"))).toBe(true);
      expect(checkedState(checkbox("grid"))).toBe(false);
      expect(checkbox("grid").getAttribute("aria-disabled")).toBe("true");
      await settle();
      expect(checkedState(checkbox("ruler"))).toBe(true);
      expect(events).toEqual([]);
    });

    it("keeps `checked` set before it connects", () => {
      mount(FILE);
      const late = document.createElement("hp-menubar-checkbox-item");
      (late as HeadlessMenubarCheckboxItem).checked = true;
      panel("File").append(late);
      expect(checkedState(late)).toBe(true);
    });

    it("does nothing while disabled", () => {
      mount(VIEW_CHECKS);
      const events = recordOrder("hp-change", "hp-select");
      trigger("View").click();
      checkbox("off").click();
      focusOn(checkbox("off"));
      press("Enter");
      press(" ");
      expect(checkedState(checkbox("off"))).toBe(false);
      expect(openMenus()).toEqual(["View"]);
      expect(events).toEqual([]);
    });
  });

  describe("radio items", () => {
    const radio = (value: string, attributes = "") =>
      `<hp-menubar-radio-item value="${value}" ${attributes}>${value}</hp-menubar-radio-item>`;
    const THEME = menu(
      "theme",
      "Theme",
      `<hp-menubar-radio-group value="light">
        ${radio("light")}${radio("dark")}${radio("off", "disabled")}
      </hp-menubar-radio-group>${item("reset", "Reset")}`,
    );
    const group = () =>
      document.querySelector<HeadlessMenubarRadioGroup>("hp-menubar-radio-group")!;
    const selected = () =>
      labels(
        [...document.querySelectorAll("hp-menubar-radio-item")].filter((element) =>
          checkedState(element),
        ),
      );

    it("exposes roles and exactly one checked item", () => {
      mount(THEME);
      expect(group().getAttribute("role")).toBe("group");
      expect(byValue("dark").getAttribute("role")).toBe("menuitemradio");
      expect(byValue("dark").getAttribute("tabindex")).toBe("-1");
      expect(selected()).toEqual(["light"]);
    });

    it("selects with a click, reports it from the group and closes the menu", () => {
      mount(THEME);
      const events = recordOrder("hp-change", "hp-select");
      const fromGroup: (EventTarget | null)[] = [];
      group().addEventListener("hp-change", (event) => fromGroup.push(event.target));
      trigger("Theme").click();
      byValue("dark").click();
      expect(group().value).toBe("dark");
      expect(selected()).toEqual(["dark"]);
      expect(openMenus()).toEqual([]);
      expect(fromGroup).toEqual([group()]);
      expect(events).toEqual([
        ["hp-change", { value: "dark" }],
        ["hp-select", { value: "dark", label: "dark", item: byValue("dark") }],
      ]);
    });

    it("emits no hp-change when the selected item is chosen again", () => {
      mount(THEME);
      const events = recordOrder("hp-change", "hp-select");
      trigger("Theme").click();
      byValue("light").click();
      expect(events.map(([type]) => type)).toEqual(["hp-select"]);
      expect(selected()).toEqual(["light"]);
      expect(openMenus()).toEqual([]);
    });

    it("moves with arrows without selecting, and leaves the group", () => {
      mount(THEME);
      const changes = record("hp-change");
      trigger("Theme").focus();
      press("ArrowDown");
      press("ArrowDown");
      expect(focused()).toBe("dark");
      press("ArrowDown");
      expect(focused()).toBe("Reset");
      expect(selected()).toEqual(["light"]);
      expect(changes).toEqual([]);
    });

    it("selects with Space and keeps the menu open and focus on the item", () => {
      mount(THEME);
      const changes = record("hp-change");
      trigger("Theme").focus();
      press("ArrowDown");
      press("ArrowDown");
      press(" ");
      expect(selected()).toEqual(["dark"]);
      expect(openMenus()).toEqual(["Theme"]);
      expect(document.activeElement).toBe(byValue("dark"));
      expect(changes).toEqual([{ value: "dark" }]);
    });

    it("reflects the value of the group on items added later", () => {
      mount(THEME);
      group().value = "sepia";
      expect(selected()).toEqual([]);
      group().append(create(radio("sepia")), create(radio("mono")));
      expect(selected()).toEqual(["sepia"]);
    });

    it("follows values from JavaScript without events", () => {
      mount(THEME);
      const changes = record("hp-change");
      group().value = "dark";
      expect(selected()).toEqual(["dark"]);
      const dark = byValue<HeadlessMenubarRadioItem>("dark");
      dark.value = "night";
      expect(selected()).toEqual([]);
      group().value = "night";
      expect(checkedState(dark)).toBe(true);
      group().value = null as unknown as string;
      expect(group().value).toBe("");
      expect(selected()).toEqual([]);
      expect(changes).toEqual([]);
    });

    it("checks nothing without a value, not even an item without one", () => {
      mount(menu("a", "A", `<hp-menubar-radio-group>${radio("")}</hp-menubar-radio-group>`));
      expect(selected()).toEqual([]);
    });

    it("keeps nested groups apart", () => {
      mount(
        menu(
          "a",
          "A",
          `<hp-menubar-radio-group value="x">${radio("x")}${sub(
            "More",
            `<hp-menubar-radio-group value="y">${radio("y")}${radio("z")}</hp-menubar-radio-group>`,
          )}</hp-menubar-radio-group>`,
        ),
      );
      const changes = record("hp-change");
      trigger("A").click();
      subOf("More").open = true;
      byValue("z").click();
      expect(selected()).toEqual(["x", "z"]);
      expect(group().value).toBe("x");
      expect(changes).toEqual([{ value: "z" }]);
    });

    it("does nothing while disabled", () => {
      mount(THEME);
      const events = recordOrder("hp-change", "hp-select");
      trigger("Theme").click();
      byValue("off").click();
      focusOn(byValue("off"));
      press(" ");
      press("Enter");
      expect(selected()).toEqual(["light"]);
      expect(openMenus()).toEqual(["Theme"]);
      expect(events).toEqual([]);
    });
  });

  describe("submenus", () => {
    const NESTED = menu(
      "file",
      "File",
      item("new", "New") +
        sub("Share", item("email", "Email") + sub("Social", item("post", "Post"))) +
        sub("Export", item("pdf", "PDF")),
    );

    /** Opens File > Share > Social with the keyboard. */
    function enterThirdPanel() {
      trigger("File").focus();
      press("ArrowDown");
      press("ArrowDown");
      press("ArrowRight");
      press("ArrowDown");
      press("ArrowRight");
    }

    it("links each sub-trigger with its panel", () => {
      mount(NESTED);
      for (const label of ["Share", "Social", "Export"]) {
        const opener = subTrigger(label);
        const content = subPanel(label);
        expect(subOf(label).getAttribute("role")).toBe("none");
        expect(opener.getAttribute("role")).toBe("menuitem");
        expect(opener.getAttribute("tabindex")).toBe("-1");
        expect(opener.getAttribute("aria-haspopup")).toBe("menu");
        expect(opener.id).not.toBe("");
        expect(content.id).not.toBe("");
        expect(opener.getAttribute("aria-controls")).toBe(content.id);
        expect(content.getAttribute("role")).toBe("menu");
        expect(content.getAttribute("tabindex")).toBe("-1");
        expect(content.getAttribute("aria-labelledby")).toBe(opener.id);
      }
      expect(openSubs()).toEqual([]);
    });

    it("keeps the ids of the consumer", async () => {
      mount(
        menu("file", "File", sub("Share", ""))
          .replace("<hp-menubar-sub-trigger", "$& id='t'")
          .replace("<hp-menubar-sub-content", "$& id='c'"),
      );
      await settle();
      expect(subTrigger("Share").getAttribute("aria-controls")).toBe("c");
      expect(subPanel("Share").getAttribute("aria-labelledby")).toBe("t");
    });

    it("reaches the third panel by keyboard, and Escape closes one level at a time", () => {
      mount(NESTED);
      const changes = record("hp-value-change");
      enterThirdPanel();
      expect(focused()).toBe("Post");
      expect(openSubs()).toEqual(["Share", "Social"]);
      press("Escape");
      expect(document.activeElement).toBe(subTrigger("Social"));
      expect(openSubs()).toEqual(["Share"]);
      press("Escape");
      expect(document.activeElement).toBe(subTrigger("Share"));
      expect(openSubs()).toEqual([]);
      expect(openMenus()).toEqual(["File"]);
      press("Escape");
      expect(document.activeElement).toBe(trigger("File"));
      expect(changes).toEqual([{ value: "file" }, { value: "" }]);
    });

    it.each(["Enter", " ", "ArrowRight"])("opens with %j and focuses its first item", (key) => {
      mount(NESTED);
      const selections = record("hp-select");
      trigger("File").focus();
      press("ArrowDown");
      press("ArrowDown");
      press(key);
      expect(openSubs()).toEqual(["Share"]);
      expect(focused()).toBe("Email");
      expect(selections).toEqual([]);
    });

    it("ArrowLeft closes only the submenu", () => {
      mount(NESTED + EDIT);
      enterThirdPanel();
      press("ArrowLeft");
      expect(document.activeElement).toBe(subTrigger("Social"));
      expect(openSubs()).toEqual(["Share"]);
      expect(openMenus()).toEqual(["File"]);
    });

    it("ArrowRight on a submenu item opens the next top-level menu", () => {
      mount(NESTED + EDIT);
      enterThirdPanel();
      const changes = record("hp-value-change");
      press("ArrowRight");
      expect(openMenus()).toEqual(["Edit"]);
      expect(openSubs()).toEqual([]);
      expect(focused()).toBe("Undo");
      expect(changes).toEqual([{ value: "edit" }]);
    });

    it("a click opens it, leaves focus on the sub-trigger and selects nothing", () => {
      mount(NESTED);
      const selections = record("hp-select");
      trigger("File").click();
      realClick(subTrigger("Share"));
      expect(openSubs()).toEqual(["Share"]);
      expect(document.activeElement).toBe(subTrigger("Share"));
      expect(selections).toEqual([]);
    });

    it("opens after a hover, and closes after leaving for another item", () => {
      mount(NESTED);
      trigger("File").click();
      pointer("pointermove", subTrigger("Share"));
      expect(openSubs()).toEqual([]);
      vi.advanceTimersByTime(100);
      expect(openSubs()).toEqual(["Share"]);
      pointer("pointermove", itemOf("new"));
      vi.advanceTimersByTime(299);
      expect(openSubs()).toEqual(["Share"]);
      vi.advanceTimersByTime(1);
      expect(openSubs()).toEqual([]);
    });

    it("selecting fires once, closes everything and focuses the top-level trigger", () => {
      mount(NESTED);
      const selections = record("hp-select");
      const changes = record("hp-value-change");
      enterThirdPanel();
      press("Enter");
      expect(selections).toEqual([{ value: "post", label: "Post", item: itemOf("post") }]);
      expect(openMenus()).toEqual([]);
      expect(openSubs()).toEqual([]);
      expect(document.activeElement).toBe(trigger("File"));
      expect(changes).toEqual([{ value: "file" }, { value: "" }]);
    });

    describe.each(["hp-menubar-sub", "hp-menubar-sub-content"])(
      "a handler that removes the %s of the item",
      (tag) => {
        const CHECK = `<hp-menubar-checkbox-item value="copy">Copy</hp-menubar-checkbox-item>`;

        it.each(["hp-select", "hp-change"])("on %s does not keep the menu open", (type) => {
          const menubar = mount(menu("file", "File", sub("Share", CHECK)));
          menubar.addEventListener(type, () => menubar.querySelector(tag)!.remove());
          trigger("File").focus();
          press("ArrowDown");
          press("ArrowRight");
          press("Enter");
          expect(menubar.value).toBe("");
          expect(openMenus()).toEqual([]);
          expect(document.activeElement).toBe(trigger("File"));
        });

        it("can still prevent closing", () => {
          const menubar = mount(menu("file", "File", sub("Share", CHECK)));
          menubar.addEventListener("hp-select", (event) => {
            event.preventDefault();
            menubar.querySelector(tag)!.remove();
          });
          trigger("File").click();
          subOf("Share").open = true;
          byValue("copy").click();
          expect(openMenus()).toEqual(["File"]);
        });
      },
    );

    it("is closed when its menu opens again", () => {
      mount(NESTED);
      enterThirdPanel();
      pointer("pointerdown", document.body);
      expect(openSubs()).toEqual([]);
      trigger("File").click();
      expect(openMenus()).toEqual(["File"]);
      expect(openSubs()).toEqual([]);
    });

    it("does not open while its trigger is disabled, except from code", () => {
      mount(NESTED);
      subTrigger("Share").disabled = true;
      expect(subTrigger("Share").getAttribute("aria-disabled")).toBe("true");
      trigger("File").focus();
      press("ArrowDown");
      press("ArrowDown");
      expect(document.activeElement).toBe(subTrigger("Export"));
      realClick(subTrigger("Share"));
      press("ArrowRight");
      vi.advanceTimersByTime(500);
      expect(openSubs()).toEqual([]);
      subOf("Share").open = true;
      expect(openSubs()).toEqual(["Share"]);
      subTrigger("Share").disabled = false;
      expect(subTrigger("Share").hasAttribute("aria-disabled")).toBe(false);
    });

    describe("open", () => {
      it("follows the user", () => {
        mount(NESTED);
        enterThirdPanel();
        expect(subOf("Share").open).toBe(true);
        expect(subOf("Social").open).toBe(true);
        press("Escape");
        expect(subOf("Social").open).toBe(false);
        press("Tab");
        expect(subOf("Share").open).toBe(false);
      });

      it("opens and closes from JavaScript without moving focus or emitting", () => {
        mount(NESTED);
        trigger("File").click();
        const events = recordOrder("hp-change", "hp-select", "hp-value-change");
        subOf("Share").open = true;
        expect(openSubs()).toEqual(["Share"]);
        subOf("Export").open = true;
        expect(openSubs()).toEqual(["Export"]);
        expect(subOf("Share").open).toBe(false);
        subOf("Export").open = false;
        expect(openSubs()).toEqual([]);
        expect(document.activeElement).toBe(trigger("File"));
        expect(events).toEqual([]);
      });

      it("does not leave focus in a panel that it closes", () => {
        mount(NESTED);
        enterThirdPanel();
        subOf("Social").open = false;
        expect(document.activeElement).toBe(subTrigger("Social"));
        subOf("Export").open = true;
        expect(document.activeElement).toBe(subTrigger("Export"));
      });

      it("waits for its menu when set while that is closed", async () => {
        mount(NESTED);
        subOf("Social").open = true;
        subOf("Share").open = true;
        await settle();
        expect(openSubs()).toEqual([]);
        trigger("File").click();
        expect(openSubs()).toEqual(["Share", "Social"]);
        trigger("File").click();
        trigger("File").click();
        expect(openSubs()).toEqual([]);
      });

      it("works as an attribute", async () => {
        mount(menu("file", "File", sub("Share", item("email", "Email"), "open")), 'value="file"');
        expect(openSubs()).toEqual(["Share"]);
        await settle();
        expect(openSubs()).toEqual(["Share"]);
      });

      it("works on a tree built before it is connected", async () => {
        const menubar = create<HeadlessMenubar>(`<hp-menubar>${NESTED}</hp-menubar>`);
        const [share, social] = menubar.querySelectorAll<HeadlessMenubarSub>("hp-menubar-sub");
        social.open = true;
        share.open = true;
        menubar.value = "file";
        document.body.replaceChildren(menubar);
        expect(openSubs()).toEqual(["Share", "Social"]);
        await settle();
        expect(openSubs()).toEqual(["Share", "Social"]);
      });
    });

    describe("changes in the DOM", () => {
      // Browsers mark a whole tree as connected first, so the menubar opens the panels before
      // their own connectedCallback runs.
      it("keeps its state when the parts connect after it opened", () => {
        mount(NESTED);
        enterThirdPanel();
        for (const element of bar().querySelectorAll<HeadlessMenubarSub>("*")) {
          element.connectedCallback?.();
        }
        expect(openSubs()).toEqual(["Share", "Social"]);
        press("Escape");
        expect(openSubs()).toEqual(["Share"]);
      });

      // innerHTML connects the parents while their children still wait for their upgrade.
      it.each(["hp-menubar-sub", "hp-menubar-sub-trigger", "hp-menubar-sub-content"])(
        "ignores a %s that is not upgraded yet",
        async (tag) => {
          const menubar = mount(NESTED);
          menubar.value = "file";
          const element = menubar.querySelector<HeadlessMenubarSub>(tag)!;
          const upgraded = Object.getPrototypeOf(element) as object;
          Object.setPrototypeOf(element, HTMLElement.prototype);
          expect(() => menubar.refresh()).not.toThrow();
          Object.setPrototypeOf(element, upgraded);
          element.connectedCallback();
          await settle();
          subOf("Share").open = true;
          subOf("Social").open = true;
          expect(openSubs()).toEqual(["Share", "Social"]);
        },
      );

      it("stays open when the menubar moves, and still works", async () => {
        const menubar = mount(NESTED);
        enterThirdPanel();
        const destination = document.createElement("section");
        document.body.append(destination);
        destination.append(menubar);
        await settle();
        expect(openMenus()).toEqual(["File"]);
        expect(openSubs()).toEqual(["Share", "Social"]);

        const selections = record("hp-select");
        itemOf("post").click();
        expect(selections).toHaveLength(1);
        expect(openMenus()).toEqual([]);
        expect(openSubs()).toEqual([]);
      });

      it("shows as closed while it is removed", async () => {
        const menubar = mount(NESTED);
        enterThirdPanel();
        const share = subOf("Share");
        const content = subPanel("Share");
        const opener = subTrigger("Share");
        menubar.remove();
        await settle();
        expect(content.controller).toBeNull();
        expect(content.getAttribute("data-state")).toBe("closed");
        expect(opener.getAttribute("aria-expanded")).toBe("false");
        document.body.append(menubar);
        expect(share.open).toBe(true);
        expect(openSubs()).toEqual(["Share", "Social"]);
      });

      it("is closed after its menu closed while the menubar was removed", async () => {
        const menubar = mount(NESTED);
        enterThirdPanel();
        menubar.remove();
        menubar.value = "";
        document.body.append(menubar);
        await settle();
        expect(subOf("Share").open).toBe(false);
        trigger("File").click();
        expect(openMenus()).toEqual(["File"]);
        expect(openSubs()).toEqual([]);
      });

      it("is closed after its menu closed while its panel was removed", async () => {
        mount(NESTED);
        trigger("File").click();
        const share = subOf("Share");
        const content = subPanel("Share");
        share.open = true;
        share.open = true; // setting it again leaves no request behind
        content.remove();
        await settle();
        pointer("pointerdown", document.body);
        expect(share.open).toBe(false);
        share.append(content);
        await settle();
        trigger("File").click();
        expect(openSubs()).toEqual([]);
      });

      it("is closed after the submenu around it closed while its panel was removed", async () => {
        mount(NESTED);
        enterThirdPanel();
        const social = subOf("Social");
        const content = subPanel("Social");
        content.remove();
        await settle();
        subOf("Share").open = false;
        social.append(content);
        await settle();
        subOf("Share").open = true;
        expect(openSubs()).toEqual(["Share"]);
      });

      it("is closed when it returns to a menu that closed meanwhile", async () => {
        const menubar = mount(NESTED);
        trigger("File").click();
        const share = subOf("Share");
        share.open = true;
        share.remove();
        await settle();
        menubar.value = "";
        panel("File").append(share);
        menubar.value = "file";
        expect(openSubs()).toEqual([]);
      });

      it("opens with its menu when code asked for it while it was removed", async () => {
        const menubar = mount(NESTED);
        const share = subOf("Share");
        menubar.remove();
        share.open = true;
        document.body.append(menubar);
        await settle();
        expect(openSubs()).toEqual([]);
        trigger("File").click();
        expect(openSubs()).toEqual(["Share"]);
      });

      it("works after the panel of its menu is replaced", async () => {
        mount(NESTED);
        const share = subOf("Share");
        const replacement = create<HTMLElement>("<hp-menubar-content></hp-menubar-content>");
        panel("File").replaceWith(replacement);
        replacement.append(share);
        await settle();
        trigger("File").focus();
        press("ArrowDown");
        press("ArrowRight");
        press("ArrowDown");
        press("ArrowRight");
        expect(focused()).toBe("Post");
        press("Enter");
        expect(document.activeElement).toBe(trigger("File"));
        expect(openSubs()).toEqual([]);
      });

      it("works after the trigger of its menu is replaced", async () => {
        mount(NESTED);
        trigger("File").replaceWith(create("<hp-menubar-trigger>Archive</hp-menubar-trigger>"));
        await settle();
        trigger("Archive").click();
        subOf("Share").open = true;
        itemOf("email").click();
        expect(document.activeElement).toBe(trigger("Archive"));
        expect(openSubs()).toEqual([]);
      });

      it("works after its own trigger and panel are replaced", async () => {
        mount(NESTED);
        const old = subPanel("Share");
        const oldTrigger = subTrigger("Share");
        subPanel("Share").replaceWith(
          create(
            `<hp-menubar-sub-content>${sub("Late", item("late", "Late item"))}</hp-menubar-sub-content>`,
          ),
        );
        subTrigger("Share").replaceWith(
          create("<hp-menubar-sub-trigger>Send</hp-menubar-sub-trigger>"),
        );
        await settle();
        expect(old.controller).toBeNull();
        expect(oldTrigger.hasAttribute("aria-controls")).toBe(false);
        expect(subTrigger("Send").getAttribute("aria-controls")).toBe(subPanel("Send").id);
        trigger("File").focus();
        press("ArrowDown");
        press("ArrowDown");
        press("ArrowRight");
        press("ArrowRight");
        expect(focused()).toBe("Late item");
      });

      it("wires nested submenus added later", () => {
        mount(FILE);
        trigger("File").click();
        panel("File").append(create(sub("Share", item("email", "Email"))));
        subPanel("Share").append(create(sub("Social", item("post", "Post"))));
        subOf("Share").open = true;
        subOf("Social").open = true;
        expect(openSubs()).toEqual(["Share", "Social"]);
        itemOf("post").click();
        expect(openMenus()).toEqual([]);
        expect(openSubs()).toEqual([]);
      });

      it("shows as closed a panel that is marked as open after it connects", async () => {
        mount(NESTED, 'value="file"');
        subPanel("Share").setAttribute("data-state", "open");
        await settle();
        expect(openSubs()).toEqual([]);
      });

      it("resets its trigger when its panel is removed", async () => {
        mount(NESTED);
        trigger("File").click();
        subOf("Export").open = true;
        subPanel("Export").remove();
        await settle();
        expect(subTrigger("Export").getAttribute("aria-expanded")).toBe("false");
        expect(subTrigger("Export").hasAttribute("aria-controls")).toBe(false);
      });
    });
  });

  // Structural guard: happy-dom has no layout, so the overflow itself is only visible in a browser.
  it("has base.css remove closed panels from layout", () => {
    const style = document.createElement("style");
    style.textContent = baseCss;
    document.head.append(style);
    mount(menu("file", "File", sub("Share", item("email", "Email"))));
    const display = (element: Element) => getComputedStyle(element).display;

    expect(display(panel("File"))).toBe("none");
    expect(display(subPanel("Share"))).toBe("none");
    trigger("File").click();
    expect(display(panel("File"))).toBe("block");
    expect(display(subPanel("Share"))).toBe("none");
    style.remove();
  });
});
