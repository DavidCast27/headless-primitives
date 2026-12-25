import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "./index.js";
import type {
  HeadlessMenubar,
  HeadlessMenubarContent,
  HeadlessMenubarItem,
  HeadlessMenubarMenu,
} from "./index.js";

const menu = (value: string, label: string, items: string, triggerAttributes = "") => `
  <hp-menubar-menu value="${value}">
    <hp-menubar-trigger ${triggerAttributes}>${label}</hp-menubar-trigger>
    <hp-menubar-content>${items}</hp-menubar-content>
  </hp-menubar-menu>`;
const item = (value: string, label: string, attributes = "") =>
  `<hp-menubar-item value="${value}" ${attributes}>${label}</hp-menubar-item>`;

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

function press(key: string, init: KeyboardEventInit = {}): KeyboardEvent {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init });
  document.activeElement!.dispatchEvent(event);
  return event;
}

function pointer(type: string, target: Element, pointerType = "mouse") {
  target.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType }));
}

/** The events of a real press: it focuses the target before the click. */
function realClick(target: HTMLElement, pointerType = "mouse") {
  pointer("pointermove", target, pointerType);
  pointer("pointerdown", target, pointerType);
  pointer("pointerup", target, pointerType);
  target.focus();
  target.click();
}

function record(type: string, target: EventTarget = document.body) {
  const details: unknown[] = [];
  const listener = (event: Event) => details.push((event as CustomEvent).detail);
  target.addEventListener(type, listener);
  cleanups.push(() => target.removeEventListener(type, listener));
  return details;
}

/** Runs the pending mutation callbacks and animation frames. */
const settle = () => vi.advanceTimersByTime(50);

let cleanups: (() => void)[] = [];

beforeEach(() => {
  // Vitest does not fake frames by default. happy-dom also delivers mutations with them.
  vi.useFakeTimers({
    toFake: ["setTimeout", "clearTimeout", "requestAnimationFrame", "cancelAnimationFrame"],
  });
});

afterEach(() => {
  cleanups.forEach((cleanup) => cleanup());
  cleanups = [];
  document.body.replaceChildren();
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

    it("keeps the ids of the consumer", () => {
      mount(FILE.replace("-trigger ", "-trigger id='t' ").replace("-content>", "-content id='c'>"));
      settle();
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

    it("moves on when its trigger is removed", () => {
      mount();
      trigger("Edit").focus();
      trigger("Edit").parentElement!.remove();
      settle();
      expect(tabStops()).toEqual(["File"]);
    });

    it("moves on when its trigger is disabled, and skips disabled ones", () => {
      mount();
      trigger("File").disabled = true;
      expect(tabStops()).toEqual(["Edit"]);
      trigger("Edit").setAttribute("disabled", "");
      expect(tabStops()).toEqual(["View"]);
      trigger("Edit").focus();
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
        trigger("Edit").focus();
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

    it("Escape closes the open menu and goes no further", () => {
      mount();
      trigger("File").focus();
      trigger("File").click();
      const changes = record("hp-value-change");
      const outer = record("keydown");
      expect(press("Escape").defaultPrevented).toBe(true);
      expect(outer).toEqual([]);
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
      panel("File").style.direction = "rtl"; // happy-dom does not inherit it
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

  describe("changes in the DOM", () => {
    it("wires a menu added later", () => {
      const menubar = mount(FILE);
      menubar.append(create(EDIT));
      settle();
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

    it("wires a panel that replaces another", () => {
      mount();
      const old = panel("File");
      old.replaceWith(create(`<hp-menubar-content>${item("late", "Late")}</hp-menubar-content>`));
      settle();
      expect(old.controller).toBeNull();
      expect(trigger("File").getAttribute("aria-controls")).toBe(panel("File").id);
      trigger("File").focus();
      press("ArrowDown");
      expect(focused()).toBe("Late");
    });

    it("wires a trigger that replaces another", () => {
      mount();
      trigger("File").replaceWith(create("<hp-menubar-trigger>Archive</hp-menubar-trigger>"));
      settle();
      expect(panel("Archive").getAttribute("aria-labelledby")).toBe(trigger("Archive").id);
      trigger("Archive").focus();
      press("ArrowDown");
      press("Escape");
      expect(focused()).toBe("Archive");
    });

    it("resets the trigger when its open panel is removed", () => {
      mount();
      trigger("File").click();
      panel("File").remove();
      settle();
      expect(trigger("File").getAttribute("aria-expanded")).toBe("false");
      expect(trigger("File").hasAttribute("aria-controls")).toBe(false);
    });

    it("keeps working after it moves, with each action firing once", () => {
      const menubar = mount();
      const destination = document.createElement("section");
      document.body.append(destination);
      destination.append(menubar);
      settle();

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
    // panel itself connects. happy-dom goes one by one.
    it("shows a panel that opened before its own connectedCallback", () => {
      const menubar = mount();
      menubar.value = "file";
      panel("File").connectedCallback();
      expect(openMenus()).toEqual(["File"]);
    });

    it("shows as closed a panel whose markup says open", () => {
      mount(FILE.replace("-content>", "-content data-state='open'>"));
      settle();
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

    it("stops listening once removed", () => {
      const menubar = mount();
      trigger("File").click();
      const changes = record("hp-value-change", menubar);
      const content = panel("File");
      menubar.remove();
      settle();
      pointer("pointerdown", document.body);
      expect(content.controller).toBeNull();
      expect(changes).toEqual([]);
    });
  });
});
