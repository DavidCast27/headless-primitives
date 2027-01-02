import { afterEach, beforeEach, describe, expect, it } from "vitest";
import "./index.js";
import type {
  HeadlessAccordion,
  HeadlessAccordionItem,
  HeadlessAccordionTrigger,
} from "./accordion.js";

beforeEach(() => {
  // The one of happy-dom takes an element with `hidden` to be visible
  Object.assign(HTMLElement.prototype, {
    checkVisibility(this: HTMLElement) {
      return !this.closest("[hidden]");
    },
  });
});

afterEach(() => {
  document.body.innerHTML = "";
  Reflect.deleteProperty(HTMLElement.prototype, "checkVisibility");
});

// The focus moves in a microtask, and the accordion looks again at its triggers in a frame
const settle = async () => {
  for (let frame = 0; frame < 2; frame++) await new Promise(requestAnimationFrame);
};

const get = <T extends HTMLElement = HeadlessAccordionTrigger>(id: string) =>
  document.getElementById(id) as T;
const focused = () => document.activeElement?.id;

/** An item `<id>-item` with the trigger `<id>`. */
const item = (id: string, { item = "", trigger = "", head = "", panel = "" } = {}) => `
  <hp-accordion-item id="${id}-item" value="${id}" ${item}>
    <hp-accordion-trigger id="${id}" ${trigger}>${head}</hp-accordion-trigger>
    <hp-accordion-content>${panel}</hp-accordion-content>
  </hp-accordion-item>`;

async function mount(items: string, attrs = "") {
  document.body.innerHTML = `
    <hp-accordion id="group" ${attrs}>${items}</hp-accordion><button id="outside"></button>`;
  await settle();
  return get<HeadlessAccordion>("group");
}

/** Presses the key on the focused element. Returns whether the accordion used it. */
function press(key: string, init: KeyboardEventInit = {}) {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init });
  document.activeElement!.dispatchEvent(event);
  return event.defaultPrevented;
}

/** The ids that the keys lead to, one after the other. */
const walk = (...keys: string[]) => keys.map((key) => (press(key), focused()));

describe("the keys of hp-accordion", () => {
  it.each([
    ["a disabled trigger", { trigger: "disabled" }],
    ["the trigger of a disabled item", { item: "disabled" }],
    ["a hidden item", { item: "hidden" }],
    ["an inert item", { item: "inert" }],
  ])("skip %s", async (_, state) => {
    await mount(item("a", state) + item("b") + item("c", state) + item("d") + item("e", state));
    get("b").focus();

    const reached = walk("ArrowDown", "ArrowDown", "ArrowUp", "Home", "End");
    expect(reached).toEqual(["d", "b", "d", "b", "d"]);
  });

  it("stop at a locked trigger, and at one with an aria-disabled of the author", async () => {
    const own = { trigger: `aria-disabled="true"` };
    await mount(item("a") + item("b", { item: "open" }) + item("c", own), "single-panel");
    expect(get("b").hasAttribute("data-hp-locked")).toBe(true);
    get("a").focus();

    expect(walk("ArrowDown", "ArrowDown", "Home", "ArrowUp")).toEqual(["b", "c", "a", "c"]);
  });

  it("do not include the left and right arrows", async () => {
    await mount(item("a") + item("b"));
    get("a").focus();

    expect([press("ArrowRight"), press("ArrowLeft")]).toEqual([false, false]);
    expect(focused()).toBe("a");
  });

  it.each(["altKey", "ctrlKey", "metaKey"])("are for the browser with %s", async (modifier) => {
    await mount(item("a") + item("b") + item("c"));
    get("b").focus();

    for (const key of ["ArrowDown", "ArrowUp", "Home", "End"]) {
      expect(press(key, { [modifier]: true }), key).toBe(false);
    }
    expect(focused()).toBe("b");
  });

  it("do nothing if the page has cancelled them", async () => {
    await mount(item("a") + item("b"));
    get("a").focus();
    const cancel = (event: Event) => event.preventDefault();
    document.addEventListener("keydown", cancel, { capture: true });

    press("ArrowDown");
    document.removeEventListener("keydown", cancel, { capture: true });
    expect(focused()).toBe("a");
  });

  it("are left to a field in a header or in a panel", async () => {
    const field = (id: string) => `<input id="${id}" />`;
    await mount(
      item("a", { item: "open", head: field("head"), panel: field("panel") }) + item("b"),
    );

    for (const id of ["head", "panel"]) {
      get(id).focus();
      for (const key of ["ArrowDown", "ArrowUp", "Home", "End", " ", "Enter"]) {
        expect(press(key), `${key} in ${id}`).toBe(false);
      }
      expect(focused()).toBe(id);
    }
    expect(get<HeadlessAccordionItem>("a-item").open).toBe(true);
  });

  it("are left to a button in a header, apart from Enter and Space", async () => {
    await mount(item("a", { head: `<button id="inner"></button>` }) + item("b"));
    get("inner").focus();

    expect([press("ArrowDown"), press("End")]).toEqual([false, false]);
    expect(focused()).toBe("inner");
    expect(press("Enter")).toBe(true);
    expect(get<HeadlessAccordionItem>("a-item").open).toBe(true);
    expect(press(" ")).toBe(true);
    expect(get<HeadlessAccordionItem>("a-item").open).toBe(false);
  });

  it("open an item that is alone", async () => {
    document.body.innerHTML = item("a");
    get("a").focus();

    expect(press("ArrowDown")).toBe(false);
    expect(press("Enter")).toBe(true);
    expect(get<HeadlessAccordionItem>("a-item").open).toBe(true);
  });
});

describe("when the focused trigger of hp-accordion leaves", () => {
  it.each<[string, (id: string) => void]>([
    ["removed", (id) => get(id).remove()],
    ["removed with its item", (id) => get(`${id}-item`).remove()],
    ["hidden", (id) => (get(id).hidden = true)],
    ["disabled", (id) => (get(id).disabled = true)],
    ["disabled with its item", (id) => (get<HeadlessAccordionItem>(`${id}-item`).disabled = true)],
  ])("the focus goes to a neighbour if it is %s", async (_, change) => {
    for (const [from, to] of [
      ["b", "c"],
      ["c", "b"],
    ]) {
      await mount(item("a") + item("b") + item("c"));
      get(from).focus();
      change(from);
      await settle();
      expect(focused()).toBe(to);
    }
  });

  it("the focus goes to the new trigger with the same value", async () => {
    const group = await mount(item("a") + item("b") + item("c"));
    get("b").focus();
    const old = get("b");
    group.innerHTML = item("c") + item("new") + item("b");
    await settle();

    expect(focused()).toBe("b");
    expect(get("b")).not.toBe(old);
  });

  it("the focus goes to the new trigger with the same value, also if it is 0", async () => {
    const group = await mount("");
    const render = () => {
      group.replaceChildren(
        ...[0, 1, 2].map((value) => {
          const each = document.createElement("hp-accordion-item") as HeadlessAccordionItem;
          // As a framework does with the index of the item
          Object.assign(each, { value });
          each.innerHTML = `<hp-accordion-trigger id="t${value}"></hp-accordion-trigger>`;
          return each;
        }),
      );
    };
    render();
    await settle();
    get("t0").focus();
    render();
    await settle();

    expect(focused()).toBe("t0");
  });

  it("the focus stays on a checkbox of the header that disables its item", async () => {
    await mount(item("a", { head: `<input type="checkbox" id="check" checked />` }) + item("b"));
    get("check").focus();

    for (const disabled of [true, false, true]) {
      get<HeadlessAccordionItem>("a-item").disabled = disabled;
      await settle();
      expect(focused()).toBe("check");
      expect(get("a").getAttribute("tabindex")).toBe(disabled ? null : "0");
    }

    get("a-item").remove();
    await settle();
    expect(focused()).toBe("b");
  });

  it("the focus stays on the trigger of an item that moves", async () => {
    const group = await mount(item("a") + item("b") + item("c"));
    get("b").focus();
    group.append(get("b-item"));
    await settle();

    expect(focused()).toBe("b");
  });

  it("the focus does not come back from another control, or after the accordion leaves", async () => {
    const group = await mount(item("a") + item("b"));
    get("a").focus();
    get("outside").focus();
    get("a-item").remove();
    await settle();
    expect(focused()).toBe("outside");

    get("b").focus();
    group.remove();
    await settle();
    expect(document.activeElement).toBe(document.body);
  });

  it("the focus does not come to an accordion that was out of the page", async () => {
    const group = await mount(item("a") + item("b"));
    get("a").focus();
    group.remove();
    document.body.append(group);
    get("a-item").remove();
    await settle();

    expect(document.activeElement).toBe(document.body);
  });

  it("an accordion in a panel moves the focus alone", async () => {
    const inner = `<hp-accordion>${item("i1") + item("i2")}</hp-accordion>`;
    await mount(item("a", { item: "open", panel: inner }) + item("b"));
    get("i1").focus();
    get("i1-item").remove();
    await settle();
    expect(focused()).toBe("i2");

    get("a").focus();
    get("a").disabled = true;
    await settle();
    expect(focused()).toBe("b");
  });

  it("works for the trigger that had the focus when the accordion connected again", async () => {
    const group = await mount(item("a") + item("b"));
    get("a").focus();
    // As moveBefore(), which keeps the focus
    group.disconnectedCallback();
    group.connectedCallback();
    get("a-item").remove();
    await settle();

    expect(focused()).toBe("b");
  });

  it("writes no tabindex: each trigger keeps its own", async () => {
    await mount(item("a") + item("b", { trigger: `tabindex="-1"` }) + item("c"));
    get("a").focus();
    walk("ArrowDown", "ArrowDown");
    await settle();

    const stops = ["a", "b", "c"].map((id) => get(id).getAttribute("tabindex"));
    expect(stops).toEqual(["0", "-1", "0"]);
  });
});
