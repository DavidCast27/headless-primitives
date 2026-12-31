import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "./index.js";
import type { NavigationMenu, NavigationMenuTrigger } from "./navigation-menu.js";

let nav: NavigationMenu;
let events: string[];

const byId = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as unknown as T;
const state = (id: string) => byId(id).getAttribute("data-state");

const item = (value: string, content: string) => `
  <hp-navigation-menu-item value="${value}">
    <hp-navigation-menu-trigger id="${value}"><span id="${value}-label">${value}</span></hp-navigation-menu-trigger>
    <hp-navigation-menu-content id="${value}-content">${content}</hp-navigation-menu-content>
  </hp-navigation-menu-item>`;

function key(target: Element, name: string) {
  const event = new KeyboardEvent("keydown", {
    key: name,
    bubbles: true,
    cancelable: true,
    composed: true,
  });
  target.dispatchEvent(event);
  return event;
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
  vi.useFakeTimers();
  document.body.innerHTML = `
    <hp-navigation-menu>
      <hp-navigation-menu-list>
        ${item("a", `<a href="#one" id="a-link">One</a>`)}
        ${item("b", `<a href="#two" id="b-link">Two</a>`)}
        ${item("c", `<a href="#three" id="c-link">Three</a>`)}
        <hp-navigation-menu-item>
          <hp-navigation-menu-link id="plain">Plain</hp-navigation-menu-link>
        </hp-navigation-menu-item>
      </hp-navigation-menu-list>
      <hp-navigation-menu-indicator id="indicator"></hp-navigation-menu-indicator>
    </hp-navigation-menu>`;
  nav = document.querySelector("hp-navigation-menu")!;
  events = [];
  for (const name of ["hp-open", "hp-close"]) {
    nav.addEventListener(name, (event) => {
      if (event.target === nav) events.push(`${name} ${(event as CustomEvent).detail.value}`);
    });
  }
});

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

describe("the pointer", () => {
  it("opens a panel 50 ms after it enters the trigger", () => {
    enter("a", "a-label");
    vi.advanceTimersByTime(49);
    expect(nav.value).toBe("");
    vi.advanceTimersByTime(1);
    expect(nav.value).toBe("a");
    expect(events).toEqual(["hp-open a"]);
  });

  it("opens after the time of `delay`", () => {
    nav.delay = 200;
    enter("a");
    vi.advanceTimersByTime(199);
    expect(nav.value).toBe("");
    vi.advanceTimersByTime(1);
    expect(nav.value).toBe("a");
  });

  it("opens nothing if it leaves before", () => {
    enter("a");
    vi.advanceTimersByTime(20);
    leave("a");
    vi.advanceTimersByTime(1000);
    expect(events).toEqual([]);
  });

  it("changes the open panel at once", () => {
    nav.open("a");
    enter("b");
    expect(nav.value).toBe("b");
    expect(events).toEqual(["hp-open a", "hp-close a", "hp-open b"]);
  });

  it("closes the panel 300 ms after it leaves", () => {
    nav.open("a");
    leave("a-content");
    vi.advanceTimersByTime(299);
    expect(nav.value).toBe("a");
    vi.advanceTimersByTime(1);
    expect(nav.value).toBe("");
    expect(events).toEqual(["hp-open a", "hp-close a"]);
  });

  it("closes after the time of `close-delay`", () => {
    nav.setAttribute("close-delay", "100");
    nav.open("a");
    leave("a");
    vi.advanceTimersByTime(99);
    expect(nav.value).toBe("a");
    vi.advanceTimersByTime(1);
    expect(nav.value).toBe("");
  });

  it("keeps the panel open when it goes from the trigger to the content", () => {
    nav.open("a");
    movePointer("mouseleave", byId("a-link"), "a");
    movePointer("mouseenter", byId("a"), "a-content", "a-link");
    vi.advanceTimersByTime(1000);
    expect(nav.value).toBe("a");
  });

  it("keeps the panel open when it goes to another part of the bar", () => {
    nav.open("a");
    movePointer("mouseleave", byId("plain"), "a");
    vi.advanceTimersByTime(1000);
    expect(nav.value).toBe("a");
  });

  it("closes nothing after the menu leaves the document", () => {
    nav.open("a");
    leave("a");
    nav.remove();
    vi.advanceTimersByTime(1000);
    expect(events).toEqual(["hp-open a"]);
  });

  it("does nothing on a disabled trigger", () => {
    byId<NavigationMenuTrigger>("a").disabled = true;
    enter("a");
    vi.advanceTimersByTime(1000);
    expect(nav.value).toBe("");
  });
});

describe("the keyboard", () => {
  it.each([
    ["ArrowRight", "a", "b"],
    ["ArrowRight", "c", "a"],
    ["ArrowLeft", "b", "a"],
    ["ArrowLeft", "a", "c"],
  ])("%s goes from the trigger %s to %s", (name, from, to) => {
    byId(from).focus();
    expect(key(byId(from), name).defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(byId(to));
  });

  it("skips a disabled trigger with the arrows", () => {
    byId<NavigationMenuTrigger>("b").disabled = true;
    byId("a").focus();
    key(byId("a"), "ArrowRight");
    expect(document.activeElement).toBe(byId("c"));
  });

  it.each(["Enter", " "])("%o closes the panel of the trigger", (name) => {
    nav.open("a");
    expect(key(byId("a"), name).defaultPrevented).toBe(true);
    expect(nav.value).toBe("");
  });

  it.each(["Enter", " ", "ArrowRight", "ArrowLeft", "ArrowDown", "Tab"])(
    "leaves %o alone inside a panel",
    (name) => {
      nav.open("a");
      byId("a-link").focus();
      expect(key(byId("a-link"), name).defaultPrevented).toBe(false);
      expect(nav.value).toBe("a");
      expect(document.activeElement).toBe(byId("a-link"));
    },
  );

  it("gives the focus back to the trigger after an Escape in the panel", () => {
    nav.open("a");
    byId("a-link").focus();
    expect(key(byId("a-link"), "Escape").defaultPrevented).toBe(true);
    expect(nav.value).toBe("");
    expect(document.activeElement).toBe(byId("a"));
    expect(events).toEqual(["hp-open a", "hp-close a"]);
  });

  it("cancels with Escape the panel that the pointer was going to open", () => {
    byId("a").focus();
    enter("a");
    expect(key(byId("a"), "Escape").defaultPrevented).toBe(false);
    vi.advanceTimersByTime(1000);
    expect(events).toEqual([]);
  });
});

describe("a click", () => {
  it("inside the panel leaves it open", () => {
    nav.open("a");
    byId("a-link").click();
    vi.advanceTimersByTime(1000);
    expect(nav.value).toBe("a");
  });

  it("on a trigger does not get to the page", () => {
    const heard = vi.fn();
    document.addEventListener("click", heard);
    byId("a").click();
    document.removeEventListener("click", heard);
    expect(nav.value).toBe("a");
    expect(heard).not.toHaveBeenCalled();
  });

  it("on a trigger opens at once, and the pointer over it opens nothing later", () => {
    enter("a");
    byId("a").click();
    byId("a").click();
    vi.advanceTimersByTime(1000);
    expect(events).toEqual(["hp-open a", "hp-close a"]);
  });
});

describe("from code", () => {
  it("open() and close() say it once", () => {
    nav.close();
    nav.open("a");
    nav.open("a");
    nav.close();
    nav.close();
    expect(events).toEqual(["hp-open a", "hp-close a"]);
  });

  it("the page finds the new panel in the hp-close of the one before", () => {
    nav.open("a");
    const seen: unknown[] = [];
    nav.addEventListener("hp-close", () =>
      seen.push(nav.value, state("a-content"), state("b-content")),
    );
    nav.open("b");
    expect(seen).toEqual(["b", "closed", "open"]);
  });

  it("`value` changes the panel and emits nothing", () => {
    nav.value = "a";
    expect(state("a-content")).toBe("open");
    nav.value = "b";
    expect([state("a-content"), state("b-content")]).toEqual(["closed", "open"]);
    nav.value = "";
    expect(state("b-content")).toBe("closed");
    expect(events).toEqual([]);
  });

  it("a `value` with no item shows nothing, and the next panel opens", () => {
    nav.value = "other";
    expect(document.querySelector('[data-state="open"]')).toBeNull();
    nav.open("a");
    expect(state("a-content")).toBe("open");
  });

  it("an item with no `value` never opens", () => {
    byId("a").parentElement!.setAttribute("value", "");
    byId("a").click();
    expect(state("a-content")).toBe("closed");
    expect(events).toEqual([]);
  });

  it("links the trigger with its panel and marks the open one", () => {
    nav.open("a");
    expect(byId("a").getAttribute("aria-controls")).toBe("a-content");
    expect(byId("a").getAttribute("data-state")).toBe("open");
    expect(state("indicator")).toBe("visible");
    nav.close();
    expect(byId("a").getAttribute("aria-expanded")).toBe("false");
    expect(state("indicator")).toBe("hidden");
  });
});
