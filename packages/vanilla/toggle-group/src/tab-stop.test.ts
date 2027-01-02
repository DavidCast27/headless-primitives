import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import "./index.js";
import "../../toolbar/src/index.js";
import type { HeadlessToggleGroup, HeadlessToggle } from "./toggle-group.js";

beforeEach(() => {
  // The one of happy-dom takes an element with `hidden` to be visible
  Object.assign(HTMLElement.prototype, {
    checkVisibility(this: HTMLElement) {
      // `data-hide` on the body stands for a stylesheet that hides one element
      return !this.closest("[hidden]") && document.body.dataset.hide !== this.id;
    },
  });
});

afterEach(() => {
  document.body.innerHTML = "";
  delete document.body.dataset.hide;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(HTMLElement.prototype, "checkVisibility");
});

// The group looks at its toggles two frames after it connects, and corrects the tab stop one later
const settle = async () => {
  for (let frame = 0; frame < 4; frame++) await new Promise(requestAnimationFrame);
};
const get = <T extends HTMLElement = HeadlessToggle>(id: string) =>
  document.getElementById(id) as T;
const toggle = (id: string, attrs = "") =>
  `<hp-toggle id="${id}" value="${id}" ${attrs}></hp-toggle>`;
const ABC = toggle("a") + toggle("b") + toggle("c");
const stops = () => Array.from(document.querySelectorAll("[tabindex='0']"), (el) => el.id);
/** Returns whether nothing canceled the key. */
const press = (key: string, target: HTMLElement = document.body, init: KeyboardEventInit = {}) =>
  target.dispatchEvent(
    new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init }),
  );

/** Mounts a group with the given attributes and content, next to a button. */
async function mount(attrs = "", content = ABC): Promise<HeadlessToggleGroup> {
  document.body.innerHTML = `<hp-toggle-group id="group" ${attrs}>${content}</hp-toggle-group>
    <button id="outside"></button>`;
  await settle();
  return get<HeadlessToggleGroup>("group");
}

describe("hp-toggle-group tab stop: entry point", () => {
  it.each(["single", "multiple"])("is the first toggle when none is pressed (%s)", async (type) => {
    await mount(`type="${type}"`);
    expect(stops()).toEqual(["a"]);
  });

  it("is the pressed toggle", async () => {
    await mount(`value="b"`);
    expect(stops()).toEqual(["b"]);
  });

  it("is only one of several pressed toggles", async () => {
    await mount(`type="multiple" value="b,c"`);
    expect(stops()).toEqual(["b"]);
  });

  it.each([
    ["disabled", toggle("a", "disabled")],
    ["hidden", toggle("a", "hidden")],
    ["inert", toggle("a", "inert")],
  ])("skips a pressed toggle that is %s", async (_, first) => {
    await mount(`value="a"`, first + toggle("b"));
    expect(stops()).toEqual(["b"]);
  });

  it("skips a pressed toggle in a disabled fieldset", async () => {
    await mount(`value="b"`, `${toggle("a")}<fieldset disabled>${toggle("b")}</fieldset>`);
    expect(stops()).toEqual(["a"]);
  });

  // These still react to the mouse, so they have to work with the keyboard too
  it("keeps toggles that have only aria-disabled", async () => {
    await mount(`value="b"`);
    get("b").setAttribute("aria-disabled", "true");
    get("c").setAttribute("aria-disabled", "true");
    await settle();
    expect(stops()).toEqual(["b"]);
    get("b").focus();
    press("ArrowRight", get("b"));
    expect(document.activeElement).toBe(get("c"));
  });

  it("does not exist when every toggle is disabled", async () => {
    await mount("", toggle("a", "disabled") + toggle("b", "disabled"));
    expect(stops()).toEqual([]);
  });

  it("does not exist in a disabled group, even for a toggle added later", async () => {
    const group = await mount(`disabled value="a"`);
    expect(stops()).toEqual([]);
    group.insertAdjacentHTML("beforeend", toggle("d"));
    await settle();
    expect(stops()).toEqual([]);
  });

  it("is kept while the whole group is hidden", async () => {
    await mount("hidden");
    expect(stops()).toEqual(["a"]);
  });

  it("is the pressed toggle while each toggle is hidden", async () => {
    await mount(`value="b"`, toggle("a", "hidden") + toggle("b", "hidden"));
    expect(stops()).toEqual(["b"]);
  });
});

describe("hp-toggle-group tab stop: changes", () => {
  it.each(["single", "multiple"])("survives unpressing the last toggle (%s)", async (type) => {
    await mount(`type="${type}" value="b"`);
    get("b").focus();
    get("b").click();
    expect(stops()).toEqual(["b"]);
    get("outside").focus();
    expect(stops()).toEqual(["b"]);
  });

  it("follows a value set from code", async () => {
    const group = await mount();
    group.value = ["c"];
    expect(stops()).toEqual(["c"]);
    group.value = [];
    expect(stops()).toEqual(["a"]);
  });

  it("follows a click that does not move focus", async () => {
    await mount(`type="multiple" value="a"`);
    get("c").click();
    expect(stops()).toEqual(["c"]);
  });

  // As an assistive technology does
  it.each([
    ["multiple", 1],
    ["single", 2],
  ])("follows a click that leaves the focus on another toggle (%s)", async (type, clicks) => {
    await mount(`type="${type}"`);
    get("b").focus();
    for (let click = 0; click < clicks; click++) get("c").click();
    await settle();
    expect(stops()).toEqual(["b"]);
    get("outside").focus();
    expect(stops()).toEqual(["c"]);
  });

  it("is gone as soon as the group is disabled from code", async () => {
    const group = await mount();
    group.disabled = true;
    press("Tab");
    expect(stops()).toEqual([]);
  });

  // With it, a click would focus the toggle
  it("does not stay on a disabled toggle where the page writes it", async () => {
    await mount("", toggle("a", "disabled") + toggle("b"));
    get("a").setAttribute("tabindex", "0");
    await settle();
    expect(stops()).toEqual(["b"]);
    expect(get("a").hasAttribute("tabindex")).toBe(false);
  });

  it.each([
    ["disabled", () => get("a").setAttribute("disabled", "")],
    ["hidden", () => (get("a").hidden = true)],
    ["removed", () => get("a").remove()],
  ])("moves when its toggle is %s", async (_, change) => {
    await mount();
    change();
    await settle();
    expect(stops()).toEqual(["b"]);
  });

  it("goes to a toggle added to an empty group, or enabled later", async () => {
    const group = await mount("", "");
    group.innerHTML = toggle("a", "disabled") + toggle("b", "disabled");
    await settle();
    expect(stops()).toEqual([]);
    get("b").removeAttribute("disabled");
    await settle();
    expect(stops()).toEqual(["b"]);
  });

  it("is checked again on Tab, for changes outside the group", async () => {
    await mount();
    document.body.dataset.hide = "a";
    press("Enter");
    expect(stops()).toEqual(["a"]);
    press("Tab");
    expect(stops()).toEqual(["b"]);
  });

  it("stays single when the type changes", async () => {
    const group = await mount(`type="multiple" value="b,c"`);
    group.setAttribute("type", "single");
    expect(stops()).toEqual(["b"]);
    group.setAttribute("type", "multiple");
    expect(stops()).toEqual(["b"]);
  });

  it("settles instead of answering its own writes", async () => {
    const group = await mount(`type="multiple" value="b,c"`);
    let writes = 0;
    const observer = new MutationObserver((records) => (writes += records.length));
    observer.observe(group, { subtree: true, attributes: true });
    get("a").setAttribute("tabindex", "0");
    await settle();
    expect(stops()).toEqual(["b"]);
    const settled = writes;
    await settle();
    observer.disconnect();
    expect(writes).toBe(settled);
  });
});

describe("hp-toggle-group tab stop: focus", () => {
  it("multiple: stays on the last focused toggle", async () => {
    await mount(`type="multiple" value="a"`);
    get("a").focus();
    press("ArrowRight", get("a"));
    expect(document.activeElement).toBe(get("b"));
    expect(stops()).toEqual(["b"]);
    get("outside").focus();
    expect(stops()).toEqual(["b"]);
  });

  it("single: follows focus, and returns to the pressed toggle afterwards", async () => {
    await mount(`value="a"`);
    get("a").focus();
    press("ArrowRight", get("a"));
    expect(stops()).toEqual(["b"]);
    get("outside").focus();
    expect(stops()).toEqual(["a"]);
  });

  it("single: stays on the last focused toggle when none is pressed", async () => {
    await mount();
    get("c").focus();
    get("outside").focus();
    expect(stops()).toEqual(["c"]);
  });

  it.each([
    ["horizontal", "ArrowRight", "ArrowLeft"],
    ["vertical", "ArrowDown", "ArrowUp"],
  ])("%s: the keys skip toggles that cannot be used", async (orientation, next, previous) => {
    await mount(
      `orientation="${orientation}"`,
      toggle("w", "hidden") +
        toggle("a") +
        toggle("x", "hidden") +
        toggle("y", "inert") +
        toggle("b") +
        toggle("z", "hidden"),
    );
    const steps = [
      [next, "b"],
      [next, "a"],
      [previous, "b"],
      ["Home", "a"],
      ["End", "b"],
    ];
    get("a").focus();
    for (const [key, id] of steps) {
      press(key, document.activeElement as HTMLElement);
      expect(document.activeElement?.id).toBe(id);
      expect(stops()).toEqual([id]);
    }
  });
});

describe("hp-toggle-group keys", () => {
  it("right to left, left is the next one", async () => {
    await mount(`style="direction: rtl"`);
    get("a").focus();
    press("ArrowLeft", get("a"));
    expect(document.activeElement?.id).toBe("b");
    press("ArrowRight", get("b"));
    expect(document.activeElement?.id).toBe("a");
  });

  it.each(["altKey", "ctrlKey", "metaKey"])("an arrow with %s is for the browser", async (key) => {
    await mount();
    get("a").focus();
    expect(press("ArrowRight", get("a"), { [key]: true })).toBe(true);
    expect(document.activeElement?.id).toBe("a");
  });

  it.each([
    ["horizontal", "ArrowRight", "ArrowDown"],
    ["vertical", "ArrowDown", "ArrowRight"],
  ])(
    "%s: cancels its arrows, and leaves the others to the page",
    async (orientation, own, other) => {
      await mount(`orientation="${orientation}"`);
      get("a").focus();
      expect(press(other, get("a"))).toBe(true);
      expect(document.activeElement?.id).toBe("a");
      expect(press(own, get("a"))).toBe(false);
      expect(document.activeElement?.id).toBe("b");
    },
  );

  it("leaves the keys of a control inside a toggle to it", async () => {
    const inner = `<hp-toggle id="a" value="a"><button id="inner"></button></hp-toggle>`;
    const group = await mount("", inner + toggle("b"));
    get("inner").focus();
    for (const key of ["ArrowRight", "End", " ", "Enter"]) {
      expect(press(key, get("inner"))).toBe(true);
    }
    expect(document.activeElement?.id).toBe("inner");
    expect(group.value).toEqual([]);
  });
});

describe("hp-toggle-group when the focused toggle leaves", () => {
  const IN_A_TOOLBAR = `<hp-toolbar><hp-toggle-group id="group">${ABC}</hp-toggle-group></hp-toolbar>`;

  it.each([
    ["removed", () => get("b").remove()],
    ["disabled", () => get("b").setAttribute("disabled", "")],
    ["hidden", () => (get("b").hidden = true)],
  ])("the focus goes to the next one if it is %s, also in a toolbar", async (_, change) => {
    for (const isInToolbar of [false, true]) {
      await mount();
      if (isInToolbar) document.body.innerHTML = IN_A_TOOLBAR;
      await settle();
      get("b").focus();
      change();
      await settle();
      expect(document.activeElement?.id).toBe("c");
      expect(stops()).toEqual(["c"]);
    }
  });

  it("the focus goes to the new toggle with its value", async () => {
    const group = await mount();
    get("b").focus();
    group.innerHTML = toggle("z") + ABC;
    await settle();
    expect(document.activeElement).toBe(get("b"));
    expect(stops()).toEqual(["b"]);
  });
});

describe("hp-toggle-group tab stop: other content in the group", () => {
  it("remembers the last toggle when another control takes focus", async () => {
    await mount(`type="multiple"`, toggle("a") + toggle("b") + `<input id="input" />`);
    get("b").focus();
    get("input").focus();
    get("outside").focus();
    expect(stops()).toEqual(["b"]);
  });

  describe("nested group", () => {
    const INNER = `<hp-toggle-group id="inner" type="multiple">${toggle("n1")}${toggle("n2")}</hp-toggle-group>`;
    let outer: HeadlessToggleGroup;
    let inner: HeadlessToggleGroup;

    beforeEach(async () => {
      outer = await mount(`type="multiple"`, toggle("a") + toggle("b") + INNER);
      inner = get<HeadlessToggleGroup>("inner");
    });

    it("has its own tab stop", () => {
      expect(stops()).toEqual(["a", "n1"]);
    });

    it("does not make the outer group forget its last toggle", async () => {
      get("b").focus();
      get("n2").focus();
      get("outside").focus();
      expect(stops()).toEqual(["b", "n2"]);
      get("n1").click();
      await settle();
      expect(stops()).toEqual(["b", "n1"]);
    });

    it.each([
      ["b", "ArrowRight", "a"],
      ["a", "ArrowLeft", "b"],
      ["a", "End", "b"],
      ["n2", "ArrowRight", "n1"],
      ["n2", "Home", "n1"],
    ])("from %s, %s goes to %s", (from, key, to) => {
      get(from).focus();
      press(key, get(from));
      expect(document.activeElement?.id).toBe(to);
    });

    it.each([" ", "Enter"])("%j changes only the value of its own group", (key) => {
      get("n1").focus();
      press(key, get("n1"));
      expect(inner.value).toEqual(["n1"]);
      expect(outer.value).toEqual([]);
      get("a").focus();
      press(key, get("a"));
      expect(inner.value).toEqual(["n1"]);
      expect(outer.value).toEqual(["a"]);
    });
  });
});

describe("hp-toggle-group tab stop: resources", () => {
  it("stops observing when disconnected", async () => {
    const active = new Set<MutationObserver>();
    class TrackedObserver extends MutationObserver {
      observe(target: Node, options: MutationObserverInit) {
        active.add(this);
        super.observe(target, options);
      }
      disconnect() {
        active.delete(this);
        super.disconnect();
      }
    }
    vi.stubGlobal("MutationObserver", TrackedObserver);
    const group = await mount();
    expect(active.size).toBe(1);
    group.remove();
    expect(active.size).toBe(0);
    document.body.append(group);
    expect(active.size).toBe(1);
  });

  it("stops listening to the document when disconnected", async () => {
    const group = await mount();
    const isConnected = vi.fn(() => false);
    Object.defineProperty(group, "isConnected", { get: isConnected, configurable: true });
    press("Tab");
    expect(isConnected).toHaveBeenCalled();
    Reflect.deleteProperty(group, "isConnected");

    group.remove();
    isConnected.mockClear();
    Object.defineProperty(group, "isConnected", { get: isConnected, configurable: true });
    press("Tab");
    expect(isConnected).not.toHaveBeenCalled();
  });

  it("checks once per frame, however many changes there are", async () => {
    await mount();
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) =>
      frames.push(callback),
    );
    for (let round = 0; round < 2; round++) {
      for (let change = 0; change < 3; change++) {
        get("a").setAttribute("data-change", `${round}-${change}`);
        // Not a frame, which does not come here
        await new Promise((resolve) => setTimeout(resolve));
      }
      expect(frames.length).toBe(1);
      frames.pop()?.(0);
    }
  });
});

describe("hp-toggle-group tab stop: hp-toolbar", () => {
  it("leaves the tab stop to the toolbar", async () => {
    document.body.innerHTML = `<hp-toolbar><button id="first"></button>
      <hp-toggle-group id="group" type="multiple">${ABC}</hp-toggle-group></hp-toolbar>`;
    await settle();
    expect(stops()).toEqual(["first"]);
    get("b").focus();
    get("first").focus();
    press("Tab");
    await settle();
    expect(stops()).toEqual(["first"]);
  });

  it("hands it over when the group moves in, and takes it back when it moves out", async () => {
    document.body.innerHTML = `<hp-toolbar id="bar"><button id="first"></button></hp-toolbar>
      <hp-toggle-group id="group">${ABC}</hp-toggle-group>`;
    await settle();
    expect(stops()).toEqual(["first", "a"]);
    get("bar").append(get("group"));
    await settle();
    expect(stops()).toEqual(["first"]);
    document.body.append(get("group"));
    await settle();
    expect(stops()).toEqual(["first", "a"]);
  });
});
