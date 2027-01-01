import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Layer } from "@headless-primitives/utils";
import "./index.js";
import type { NavigationMenu, NavigationMenuItem } from "./navigation-menu.js";

let nav: NavigationMenu;
let outside: HTMLButtonElement;
let events: string[];

const byId = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as unknown as T;
const state = (id: string) => byId(id).getAttribute("data-state");
/** A click closes a panel one task later, after every handler of it. */
const afterClick = () => new Promise((resolve) => setTimeout(resolve));

const item = (value: string, content: string) => `
  <hp-navigation-menu-item id="${value}-item" value="${value}">
    <hp-navigation-menu-trigger id="${value}"><span id="${value}-label">${value}</span></hp-navigation-menu-trigger>
    <hp-navigation-menu-content id="${value}-content">${content}</hp-navigation-menu-content>
  </hp-navigation-menu-item>`;

const menu = (id: string, items: string) => `
  <hp-navigation-menu id="${id}">
    <hp-navigation-menu-list>${items}</hp-navigation-menu-list>
  </hp-navigation-menu>`;

function press(target: Element | Document, key: string, init: KeyboardEventInit = {}) {
  const event = new KeyboardEvent("keydown", {
    key,
    bubbles: true,
    cancelable: true,
    composed: true,
    ...init,
  });
  target.dispatchEvent(event);
  return event;
}

const POINTER = { bubbles: true, cancelable: true, composed: true };

/** The press of a mouse. A real one also moves the focus, which each test does if it matters. */
function click(target: Element, release: Element = target) {
  target.dispatchEvent(new PointerEvent("pointerdown", POINTER));
  release.dispatchEvent(new PointerEvent("pointerup", POINTER));
  release.dispatchEvent(new MouseEvent("click", { ...POINTER, detail: 1 }));
}

/** What the browser sends to each element that the pointer enters or leaves, one by one. */
function movePointer(type: "mouseenter" | "mouseleave", related: Element, ...targets: string[]) {
  for (const id of targets) {
    byId(id).dispatchEvent(new MouseEvent(type, { relatedTarget: related, composed: true }));
  }
}
const enter = (...targets: string[]) => movePointer("mouseenter", document.body, ...targets);
const leave = (...targets: string[]) => movePointer("mouseleave", document.body, ...targets);

beforeEach(() => {
  document.body.innerHTML = `
    ${menu(
      "nav",
      item(
        "a",
        `<button id="a-hidden" disabled>No</button>
         <button id="a-skipped" tabindex="-1">Skipped</button>
         <a href="#one" id="a-first">One</a>
         <input id="a-field">
         ${menu("inner", item("x", `<a href="#x" id="x-link">X</a>`))}`,
      ) +
        item("b", `<a href="#two" id="b-first">Two</a>`) +
        item("empty", "Only text"),
    )}
    <button id="outside">Outside</button>`;
  nav = byId<NavigationMenu>("nav");
  outside = byId<HTMLButtonElement>("outside");
  events = [];
  for (const name of ["hp-open", "hp-close"]) {
    document.body.addEventListener(name, record);
  }
});

function record(event: Event) {
  events.push(`${event.type} ${(event as CustomEvent).detail.value}`);
}

afterEach(() => {
  vi.useRealTimers();
  for (const name of ["hp-open", "hp-close"]) document.body.removeEventListener(name, record);
  document.body.replaceChildren();
});

describe("ArrowDown on a trigger", () => {
  it("goes to the first tab stop of the open panel", () => {
    byId("a").focus();
    nav.open("a");
    expect(press(byId("a"), "ArrowDown").defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(byId("a-first"));
    expect(nav.value).toBe("a");
  });

  it.each([
    ["the panel is closed", ""],
    ["the panel of another trigger is open", "b"],
  ])("is left to the page when %s", (_, value) => {
    byId("a").focus();
    nav.value = value;
    expect(press(byId("a"), "ArrowDown").defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(byId("a"));
  });

  it.each(["shiftKey", "ctrlKey", "altKey", "metaKey"])("is left to the page with %s", (key) => {
    byId("a").focus();
    nav.open("a");
    expect(press(byId("a"), "ArrowDown", { [key]: true }).defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(byId("a"));
  });

  it("does nothing when the page has cancelled it", () => {
    byId("a").focus();
    nav.open("a");
    byId("a").addEventListener("keydown", (event) => event.preventDefault());
    press(byId("a"), "ArrowDown");
    expect(document.activeElement).toBe(byId("a"));
  });

  it("is left to the page when the panel has no tab stop", () => {
    byId("empty").focus();
    nav.open("empty");
    expect(press(byId("empty"), "ArrowDown").defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(byId("empty"));
  });
});

describe("when the focus leaves", () => {
  it.each(["a", "a-first"])("closes the panel from %s, and the focus stays where it went", (id) => {
    nav.open("a");
    byId(id).focus();
    outside.focus();
    expect(state("a-content")).toBe("closed");
    expect(events).toEqual(["hp-open a", "hp-close a"]);
    expect(document.activeElement).toBe(outside);
  });

  it("stays open while it moves between the trigger and the panel", () => {
    nav.open("a");
    byId("a").focus();
    byId("a-first").focus();
    byId("a-field").focus();
    byId("a").focus();
    expect(nav.value).toBe("a");
  });

  it("closes with an arrow to another trigger, and opens no other one", () => {
    byId("a").focus();
    nav.open("a");
    press(byId("a"), "ArrowRight");
    expect(document.activeElement).toBe(byId("b"));
    expect(events).toEqual(["hp-open a", "hp-close a"]);
  });

  it("stays open if it never had the focus", () => {
    outside.focus();
    nav.open("a");
    byId("b").focus();
    expect(nav.value).toBe("a");
  });
});

describe("a click", () => {
  it.each(["b-item", "outside"])("on %s closes the panel", async (id) => {
    nav.open("a");
    click(byId(id));
    await afterClick();
    expect(events).toEqual(["hp-open a", "hp-close a"]);
  });

  it("outside closes it also when the page stops it", async () => {
    outside.addEventListener("click", (event) => event.stopPropagation());
    nav.open("a");
    click(outside);
    await afterClick();
    expect(nav.value).toBe("");
  });

  it("that starts or ends in the panel leaves it open", async () => {
    nav.open("a");
    click(byId("a-field"), outside);
    click(outside, byId("a-field"));
    await afterClick();
    expect(nav.value).toBe("a");
  });

  it("inside leaves it open in a shadow root", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    const root = host.attachShadow({ mode: "open" });
    root.innerHTML = menu("shadow", item("s", `<p id="s-text">Text</p>`));
    const shadowed = root.querySelector<NavigationMenu>("#shadow")!;
    shadowed.open("s");
    click(root.querySelector("#s-text")!);
    await afterClick();
    expect(shadowed.value).toBe("s");
    click(outside);
    await afterClick();
    expect(shadowed.value).toBe("");
  });

  it.each<[string, () => void]>([
    ["open()", () => nav.open("a")],
    ["toggle()", () => nav.toggle("a")],
    ["`value`", () => (nav.value = "a")],
  ])("on a button outside opens a panel with %s", async (_, open) => {
    outside.addEventListener("click", open);
    click(outside);
    await afterClick();
    expect(nav.value).toBe("a");
  });

  it("on a button outside that calls open() keeps the open panel", async () => {
    nav.open("a");
    outside.addEventListener("click", () => nav.open("a"));
    click(outside);
    await afterClick();
    expect(events).toEqual(["hp-open a"]);
  });

  it("on a button outside that calls toggle() closes the open panel", async () => {
    nav.open("a");
    outside.addEventListener("click", () => nav.toggle("a"));
    click(outside);
    await afterClick();
    expect(events).toEqual(["hp-open a", "hp-close a"]);
  });

  it("does not close a panel because its content arrives during the click", async () => {
    nav.open("a");
    const content = byId("a-content");
    content.remove();
    outside.addEventListener("click", () => byId("a-item").append(content));
    click(outside);
    await afterClick();
    // It arrives open, and that does not take it out of the click.
    expect(state("a-content")).toBe("closed");
    expect(events).toEqual(["hp-open a", "hp-close a"]);
  });
});

describe("the click of the pointer that opened the panel", () => {
  beforeEach(() => vi.useFakeTimers());

  it("leaves it open, and the next one closes it", () => {
    enter("a", "a-label");
    vi.advanceTimersByTime(50);
    click(byId("a-label"));
    vi.advanceTimersByTime(1000);
    expect(events).toEqual(["hp-open a"]);
    click(byId("a-label"));
    expect(events).toEqual(["hp-open a", "hp-close a"]);
  });

  it("changes the panel when another one was open", () => {
    nav.open("a");
    enter("b", "b-label");
    click(byId("b-label"));
    vi.advanceTimersByTime(1000);
    expect(events).toEqual(["hp-open a", "hp-close a", "hp-open b"]);
  });

  it("closes it if the pointer has been out of the trigger", () => {
    enter("a");
    vi.advanceTimersByTime(50);
    movePointer("mouseleave", byId("a-content"), "a");
    enter("a");
    click(byId("a"));
    expect(nav.value).toBe("");
  });

  it("closes it if it was open before the pointer came", () => {
    nav.open("a");
    enter("a");
    vi.advanceTimersByTime(50);
    click(byId("a"));
    expect(nav.value).toBe("");
  });

  it("closes it if the menu has been out of the document", () => {
    enter("a");
    vi.advanceTimersByTime(50);
    nav.remove();
    document.body.append(nav);
    click(byId("a"));
    expect(nav.value).toBe("");
  });

  it("closes the one that the keyboard opened after that", () => {
    enter("a");
    vi.advanceTimersByTime(50);
    press(byId("a"), "Enter");
    press(byId("a"), "Enter");
    expect(nav.value).toBe("a");
    click(byId("a"));
    expect(nav.value).toBe("");
  });
});

describe("when the pointer leaves", () => {
  beforeEach(() => vi.useFakeTimers());

  it.each([["a"], ["a-content"]])("stays open if it comes back to %s in time", (id) => {
    nav.open("a");
    leave("a-label", "a");
    vi.advanceTimersByTime(200);
    enter(id);
    vi.advanceTimersByTime(1000);
    expect(nav.value).toBe("a");
  });

  it("does not close the panel that code opens in the meantime", () => {
    nav.open("a");
    leave("a-label", "a");
    vi.advanceTimersByTime(200);
    nav.open("b");
    vi.advanceTimersByTime(1000);
    expect(nav.value).toBe("b");
  });

  it("closes what is open inside, and gives the focus back", () => {
    nav.open("a");
    byId<NavigationMenu>("inner").open("x");
    byId("x-link").focus();
    leave("a-content");
    vi.advanceTimersByTime(300);
    expect(events).toEqual(["hp-open a", "hp-open x", "hp-close x", "hp-close a"]);
    expect(document.activeElement).toBe(byId("a"));
  });

  it("stays open while a modal is open in it", () => {
    nav.open("a");
    const modal = document.createElement("div");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("data-state", "open");
    byId("a-content").append(modal);
    leave("a-content");
    vi.advanceTimersByTime(1000);
    expect(nav.value).toBe("a");
    modal.setAttribute("data-state", "closed");
    leave("a-content");
    vi.advanceTimersByTime(1000);
    expect(nav.value).toBe("");
  });

  describe("with a modal open", () => {
    let modal: Layer;

    function openModalIn(parent: ParentNode) {
      const root = document.createElement("div");
      root.innerHTML = `<div aria-modal="true" data-state="open"></div>`;
      parent.append(root);
      const content = root.firstElementChild as HTMLElement;
      modal = new Layer({ root, content: () => content, modal: true, onClose() {} });
      modal.open();
    }

    afterEach(() => modal.close());

    it("in a shadow root of the panel, stays open until the modal closes", () => {
      nav.open("a");
      const host = document.createElement("div");
      byId("a-content").append(host);
      openModalIn(host.attachShadow({ mode: "open" }));
      leave("a-content");
      vi.advanceTimersByTime(1000);
      expect(nav.value).toBe("a");
      modal.close();
      leave("a-content");
      vi.advanceTimersByTime(1000);
      expect(nav.value).toBe("");
    });

    it.each([
      ["the bar", () => nav.querySelector("hp-navigation-menu-list")!],
      ["the panel of another item", () => byId("b-content")],
    ])("in %s, closes", (_, parent) => {
      nav.open("a");
      openModalIn(parent());
      leave("a-content");
      vi.advanceTimersByTime(1000);
      expect(nav.value).toBe("");
    });
  });
});

// Vue does it each time that it renders the component around the menu.
describe("`value` set again to what it is", () => {
  it("does not keep the panel open in a click outside", async () => {
    nav.open("a");
    outside.addEventListener("click", () => (nav.value = "a"));
    click(outside);
    await afterClick();
    expect(events).toEqual(["hp-open a", "hp-close a"]);
  });

  it("does not stop the pointer that opens or closes a panel", () => {
    vi.useFakeTimers();
    enter("a");
    nav.value = "";
    vi.advanceTimersByTime(50);
    expect(nav.value).toBe("a");
    leave("a");
    nav.value = "a";
    vi.advanceTimersByTime(300);
    expect(nav.value).toBe("");
  });
});

describe("an open panel whose item changes its `value`", () => {
  beforeEach(async () => {
    // The menu looks at its items again in the frame after it connects.
    await new Promise((resolve) => requestAnimationFrame(resolve));
    nav.open("a");
    byId("a-first").focus();
    byId<NavigationMenuItem>("a-item").value = "z";
  });

  it.each<[string, () => void]>([
    ["Escape", () => press(byId("a-first"), "Escape")],
    ["the focus that leaves", () => outside.focus()],
    ["a click outside", () => click(outside)],
    ["close()", () => nav.close()],
  ])("closes with %s", async (_, close) => {
    close();
    await afterClick();
    expect(state("a-content")).toBe("closed");
    expect(nav.value).toBe("");
    expect(events).toEqual(["hp-open a", "hp-close a"]);
  });
});

describe("a `value` with no item on the page", () => {
  const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
  beforeEach(nextFrame);

  const list = () => nav.querySelector("hp-navigation-menu-list")!;

  it("waits for its item: an Escape and a click outside leave it", async () => {
    nav.open("ghost");
    expect(press(outside, "Escape").defaultPrevented).toBe(false);
    click(outside);
    await afterClick();
    expect(nav.value).toBe("ghost");
    expect(events).toEqual(["hp-open ghost"]);
  });

  it("opens the item that gets it later", () => {
    nav.open("ghost");
    byId<NavigationMenuItem>("b-item").value = "ghost";
    expect(state("b-content")).toBe("open");
    expect(byId("b").getAttribute("aria-expanded")).toBe("true");
    expect(press(outside, "Escape").defaultPrevented).toBe(true);
    expect(events).toEqual(["hp-open ghost", "hp-close ghost"]);
  });

  // A `value` set before the package loads. The browser then upgrades an item before its menu.
  it("opens the item that is upgraded before the menu", () => {
    const upgraded = Object.getPrototypeOf(nav) as object;
    Object.setPrototypeOf(nav, HTMLElement.prototype);
    nav.value = "late";
    byId<NavigationMenuItem>("b-item").value = "late";
    // Lit takes the property that hides its accessor, and sets it again
    Reflect.deleteProperty(nav, "value");
    Object.setPrototypeOf(nav, upgraded);
    nav.value = "late";
    expect(state("b-content")).toBe("open");
  });

  it("closes when the open item is removed", async () => {
    nav.append(document.createElement("hp-navigation-menu-indicator"));
    const indicator = nav.querySelector("hp-navigation-menu-indicator")!;
    await nextFrame();
    nav.open("a");
    expect(indicator.getAttribute("data-state")).toBe("visible");
    byId("a-item").remove();
    await afterClick();
    expect(nav.value).toBe("");
    expect(events).toEqual(["hp-open a", "hp-close a"]);
    expect(indicator.getAttribute("data-state")).toBe("hidden");
    expect(press(outside, "Escape").defaultPrevented).toBe(false);
  });

  it("closes when the open item goes to another menu", async () => {
    document.body.insertAdjacentHTML("beforeend", menu("other", item("o", "Other")));
    nav.open("a");
    byId("other").querySelector("hp-navigation-menu-list")!.append(byId("a-item"));
    await afterClick();
    expect(events).toEqual(["hp-open a", "hp-close a"]);
    expect(state("a-content")).toBe("closed");
    expect(byId<NavigationMenu>("other").value).toBe("");
  });

  it("closes when the open item goes to a menu that shows it", async () => {
    document.body.insertAdjacentHTML("beforeend", menu("other", item("o", "Other")));
    const other = byId<NavigationMenu>("other");
    other.value = "a";
    nav.open("a");
    other.querySelector("hp-navigation-menu-list")!.append(byId("a-item"));
    await afterClick();
    expect(nav.value).toBe("");
    expect(other.value).toBe("a");
    expect(state("a-content")).toBe("open");
  });

  it("stays open when the open item comes back right away", async () => {
    nav.open("a");
    const removed = byId("a-item");
    removed.remove();
    list().append(removed);
    await afterClick();
    expect(state("a-content")).toBe("open");
    expect(events).toEqual(["hp-open a"]);
    press(document.body, "Escape");
    expect(events).toEqual(["hp-open a", "hp-close a"]);
    expect(press(document.body, "Escape").defaultPrevented).toBe(false);
  });

  it("shows closed the open item that comes back after an `await`", async () => {
    nav.open("a");
    const removed = byId("a-item");
    removed.remove();
    await afterClick();
    list().append(removed);
    await afterClick();
    expect(state("a-content")).toBe("closed");
    expect(events).toEqual(["hp-open a", "hp-close a"]);
    expect(press(document.body, "Escape").defaultPrevented).toBe(false);
  });

  it("stays open when another item with the same value replaces the open one", async () => {
    nav.open("a");
    byId("a-item").remove();
    list().insertAdjacentHTML("beforeend", item("a", "New"));
    await afterClick();
    expect(state("a-content")).toBe("open");
    expect(events).toEqual(["hp-open a"]);
  });

  it("keeps what code opens in the task that removes the open item", async () => {
    nav.open("a");
    byId("a-item").remove();
    nav.open("ghost");
    await afterClick();
    expect(nav.value).toBe("ghost");
    expect(events).toEqual(["hp-open a", "hp-close a", "hp-open ghost"]);
  });

  it("stays open when the menu is removed with its items, and comes back later", async () => {
    nav.open("a");
    nav.remove();
    await afterClick();
    expect(nav.value).toBe("a");
    document.body.append(nav);
    await afterClick();
    expect(state("a-content")).toBe("open");
    expect(events).toEqual(["hp-open a"]);
    press(document.body, "Escape");
    expect(events).toEqual(["hp-open a", "hp-close a"]);
  });
});

describe("Escape", () => {
  it("closes only the inner menu, and then the outer one", () => {
    nav.open("a");
    byId<NavigationMenu>("inner").open("x");
    byId("x-link").focus();
    press(byId("x-link"), "Escape");
    expect(events.slice(2)).toEqual(["hp-close x"]);
    expect(document.activeElement).toBe(byId("x"));
    press(byId("x"), "Escape");
    expect(events.slice(3)).toEqual(["hp-close a"]);
    expect(document.activeElement).toBe(byId("a"));
  });

  it("does nothing if an element of the panel used it", () => {
    nav.open("a");
    byId("a-field").focus();
    byId("a-field").addEventListener("keydown", (event) => event.preventDefault());
    press(byId("a-field"), "Escape");
    expect(nav.value).toBe("a");
  });

  it.each([{ isComposing: true }, { keyCode: 229 }])("does nothing with %o", (init) => {
    nav.open("a");
    byId("a-field").focus();
    expect(press(byId("a-field"), "Escape", init).defaultPrevented).toBe(false);
    expect(nav.value).toBe("a");
  });

  it("leaves the focus in a field outside", () => {
    outside.focus();
    nav.open("a");
    press(outside, "Escape");
    expect(nav.value).toBe("");
    expect(document.activeElement).toBe(outside);
  });

  it("gives the focus back before the panel closes, without a scroll", () => {
    nav.open("a");
    byId("a-field").focus();
    const seen: unknown[] = [];
    byId("a").addEventListener("focus", () => seen.push(nav.value, state("a-content")));
    const focus = vi.spyOn(byId("a"), "focus");
    press(byId("a-field"), "Escape");
    expect(seen).toEqual(["a", "open"]);
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
  });

  it("closes a panel that is open with no content", () => {
    byId("a-content").remove();
    nav.open("a");
    expect(press(document.body, "Escape").defaultPrevented).toBe(true);
    expect(events).toEqual(["hp-open a", "hp-close a"]);
  });
});

it.each(["scroll", "resize"])("a %s leaves the panel open", (type) => {
  nav.open("a");
  window.dispatchEvent(new Event(type));
  expect(nav.value).toBe("a");
});

describe("what is open inside", () => {
  beforeEach(() => {
    nav.open("a");
    byId<NavigationMenu>("inner").open("x");
    events = [];
  });

  it.each<[string, () => void, string[]]>([
    ["close()", () => nav.close(), ["hp-close x", "hp-close a"]],
    ["`value`", () => (nav.value = ""), ["hp-close x"]],
    ["another panel", () => nav.open("b"), ["hp-close x", "hp-close a", "hp-open b"]],
  ])("closes first with %s, and is closed the next time", (_, close, expected) => {
    close();
    expect(events).toEqual(expected);
    nav.open("a");
    expect(state("x-content")).toBe("closed");
  });
});

describe("a listener of the page", () => {
  beforeEach(() => {
    nav.open("a");
    byId("a-first").focus();
    events = [];
  });
  const onFocusBack = (action: () => void) =>
    byId("a").addEventListener("focus", action, { once: true });

  it("can close the panel while it closes", () => {
    onFocusBack(() => nav.close());
    nav.close();
    expect(events).toEqual(["hp-close a"]);
  });

  it("can open another panel while one closes", () => {
    onFocusBack(() => nav.open("b"));
    nav.close();
    expect(events).toEqual(["hp-close a", "hp-open b"]);
    expect([state("a-content"), state("b-content")]).toEqual(["closed", "open"]);
  });

  it("does not stop a change to another panel", () => {
    onFocusBack(() => nav.open("empty"));
    nav.open("b");
    expect(events).toEqual(["hp-close a", "hp-open empty", "hp-close empty", "hp-open b"]);
    expect(document.querySelectorAll('hp-navigation-menu-content[data-state="open"]')).toHaveLength(
      1,
    );
    press(byId("a"), "Escape");
    expect(nav.value).toBe("");
  });
});

describe("in and out of the document", () => {
  it("stays open when it is moved, and closes as before", async () => {
    nav.open("a");
    document.body.append(nav);
    expect(state("a-content")).toBe("open");
    click(outside);
    await afterClick();
    expect(events).toEqual(["hp-open a", "hp-close a"]);
  });

  it("leaves the keys and the clicks alone while it is out", async () => {
    nav.open("a");
    nav.remove();
    expect(press(outside, "Escape").defaultPrevented).toBe(false);
    click(outside);
    await afterClick();
    expect(nav.value).toBe("a");
  });

  it("closes with the click whose handler removes it", async () => {
    nav.open("a");
    outside.addEventListener("click", () => nav.remove());
    click(outside);
    await afterClick();
    expect(nav.value).toBe("");
  });

  it("closes with the click whose handler removes the open item", async () => {
    nav.open("a");
    outside.addEventListener("click", () => byId("a-item").remove());
    click(outside);
    await afterClick();
    expect(events).toEqual(["hp-open a", "hp-close a"]);
  });

  it("leaves open the panel that opens in the click that removes the open item", async () => {
    nav.open("a");
    outside.addEventListener("click", () => {
      byId("a-item").remove();
      nav.open("b");
    });
    click(outside);
    await afterClick();
    expect(nav.value).toBe("b");
  });

  it("an item that comes back closed does not use the Escape", () => {
    const removed = byId<NavigationMenuItem>("a-item");
    nav.open("a");
    removed.remove();
    nav.open("b");
    nav.close();
    nav.querySelector("hp-navigation-menu-list")!.append(removed);
    expect(state("a-content")).toBe("closed");
    expect(press(document.body, "Escape").defaultPrevented).toBe(false);
  });

  it("an item that arrives with the value of the menu opens", () => {
    nav.value = "late";
    const list = nav.querySelector("hp-navigation-menu-list")!;
    list.insertAdjacentHTML("beforeend", item("late", "Late"));
    expect(state("late-content")).toBe("open");
    expect(byId("late").getAttribute("aria-expanded")).toBe("true");
    press(document.body, "Escape");
    expect(events).toEqual(["hp-close late"]);
  });

  it("a content that is replaced while open is open", () => {
    nav.open("a");
    const content = document.createElement("hp-navigation-menu-content");
    byId("a-content").remove();
    byId("a-item").append(content);
    expect(content.getAttribute("data-state")).toBe("open");
    press(document.body, "Escape");
    expect(content.getAttribute("data-state")).toBe("closed");
  });

  it("can have a value before it is in the document", () => {
    const detached = document.createElement("div");
    detached.innerHTML = menu("new", item("n", "New"));
    const created = detached.querySelector<NavigationMenu>("#new")!;
    created.value = "n";
    document.body.append(detached);
    expect(state("n-content")).toBe("open");
    press(document.body, "Escape");
    expect(created.value).toBe("");
  });
});
