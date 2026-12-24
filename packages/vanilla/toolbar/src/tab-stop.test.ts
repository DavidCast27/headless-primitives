import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import "./index.js";
import type { HeadlessToolbar } from "./toolbar.js";

// happy-dom only keeps a WeakRef to the listener of a MutationObserver, so any
// garbage collection silently stops it. Hold it for the duration of the test.
class StrongRef<T> {
  constructor(private _value: T) {}
  deref() {
    return this._value;
  }
}

// Browsers keep reporting changes of a removed element until the observer runs.
// happy-dom does not, so its observers watch the whole document instead.
class BrowserLikeObserver extends MutationObserver {
  observe(_target: Node, options: MutationObserverInit) {
    super.observe(document, options);
  }
}

let container: HTMLDivElement;

beforeEach(() => {
  vi.stubGlobal("WeakRef", StrongRef);
  vi.stubGlobal("MutationObserver", BrowserLikeObserver);
  container = document.createElement("div");
  document.body.appendChild(container);
});

afterEach(() => {
  vi.unstubAllGlobals();
  container.remove();
});

// Longer than a frame, so observers and requestAnimationFrame have run
const settle = () => new Promise((resolve) => setTimeout(resolve, 40));
const get = <T extends HTMLElement = HTMLButtonElement>(id: string) =>
  document.getElementById(id) as T;
const button = (id: string) => Object.assign(document.createElement("button"), { id });
const buttons = (...ids: string[]) => ids.map((id) => `<button id="${id}"></button>`).join("");

/** Appends a toolbar with the given content and waits for it to settle. */
async function mount(html: string): Promise<HeadlessToolbar> {
  const toolbar = document.createElement("hp-toolbar") as HeadlessToolbar;
  toolbar.innerHTML = html;
  container.appendChild(toolbar);
  await settle();
  return toolbar;
}

const stops = (root: ParentNode = container) =>
  Array.from(root.querySelectorAll("[tabindex='0']"), (el) => el.id);

/** Runs `action` and returns how many tabindex writes happened until it settled. */
async function countWrites(action: () => void): Promise<number> {
  let writes = 0;
  const observer = new MutationObserver((records) => (writes += records.length));
  observer.observe(container, { subtree: true, attributeFilter: ["tabindex"] });
  action();
  await settle();
  observer.disconnect();
  return writes;
}

describe("hp-toolbar tab stop — items disabled or enabled at runtime", () => {
  it("moves the stop when its item is disabled, and keeps one after enabling it again", async () => {
    await mount(buttons("a", "b", "c"));
    get("a").disabled = true;
    await settle();
    expect(stops()).toEqual(["b"]);

    get("a").disabled = false;
    await settle();
    expect(stops()).toHaveLength(1);
  });

  it("keeps the stop on the item in use when the previous one is enabled again", async () => {
    await mount(buttons("a", "b", "c"));
    get("a").disabled = true;
    await settle();
    get("c").focus();
    get("a").disabled = false;
    await settle();
    expect(stops()).toEqual(["c"]);
  });

  it("restores the stop when the only item is enabled again", async () => {
    await mount('<div role="button" id="a"></div>');
    get("a").setAttribute("aria-disabled", "true");
    await settle();
    expect(stops()).toEqual([]);

    get("a").removeAttribute("aria-disabled");
    await settle();
    expect(stops()).toEqual(["a"]);
  });
});

describe("hp-toolbar tab stop — items added, removed or moved", () => {
  it("picks a stop and navigates when items reach an empty toolbar", async () => {
    const toolbar = await mount("");
    toolbar.append(button("a"), button("b"));
    await settle();
    expect(stops()).toEqual(["a"]);

    get("a").focus();
    get("a").dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    expect(document.activeElement?.id).toBe("b");
    expect(stops()).toEqual(["b"]);
  });

  it("gives tabindex='-1' to items appended later", async () => {
    const toolbar = await mount(buttons("a"));
    toolbar.append(button("b"));
    await settle();
    expect(get("b").getAttribute("tabindex")).toBe("-1");
    expect(stops()).toEqual(["a"]);
  });

  it("moves the stop when its item is removed, without moving focus", async () => {
    await mount(buttons("a", "b", "c"));
    get("b").focus();
    get("b").remove();
    await settle();
    expect(stops()).toEqual(["a"]);
    expect(["a", "c"]).not.toContain(document.activeElement?.id);
  });

  it("gives an item that leaves the toolbar its own tabindex back", async () => {
    await mount(buttons("a", "b") + '<button id="c" tabindex="3"></button>');
    expect(get("c").getAttribute("tabindex")).toBe("-1");
    container.append(get("b"), get("c"));
    await settle();
    expect(get("b").hasAttribute("tabindex")).toBe(false);
    expect(get("c").getAttribute("tabindex")).toBe("3");
  });

  it.each([
    ["first", "second"],
    ["second", "first"],
  ])("keeps the original tabindex of an item moved from the %s to the %s", async (from, to) => {
    (await mount(buttons("a"))).id = "first";
    (await mount(buttons("c"))).id = "second";
    get(from).insertAdjacentHTML("beforeend", '<button id="b" tabindex="3"></button>');
    await settle();
    get(to).append(get("b"));
    await settle();
    expect(stops()).toEqual(["a", "c"]);
    expect(get("b").getAttribute("tabindex")).toBe("-1");
    container.append(get("b"));
    await settle();
    expect(get("b").getAttribute("tabindex")).toBe("3");
  });

  it("does not take the stop of the toolbar it moves to", async () => {
    await mount(buttons("a"));
    await mount(buttons("c") + '<button id="b" tabindex="0"></button>');
    get("c").focus();
    await settle();
    get("a").after(get("b"));
    // The new toolbar handles the item before the old one notices that it left
    get("a").focus();
    get("a").blur();
    await settle();
    expect(stops()).toEqual(["a", "c"]);
  });

  it("does not make a disabled hp-* item tabbable when it leaves", async () => {
    await mount(buttons("a") + '<hp-late-trigger role="combobox" id="t"></hp-late-trigger>');
    get("t").setAttribute("disabled", "");
    container.append(get("t"));
    await settle();
    expect(get("t").hasAttribute("tabindex")).toBe(false);
  });

  it("keeps a tabindex that the consumer sets on an item right after moving it out", async () => {
    await mount(buttons("a", "b"));
    container.append(get("b"));
    get("b").setAttribute("tabindex", "-1");
    await settle();
    expect(get("b").getAttribute("tabindex")).toBe("-1");
  });

  it("still restores a disabled item that lost the stop", async () => {
    await mount(buttons("a", "b"));
    get("a").disabled = true;
    await settle();
    get("b").setAttribute("role", "button");
    await settle();
    container.append(get("a"));
    await settle();
    expect(get("a").hasAttribute("tabindex")).toBe(false);
  });

  it("leaves reachable an hp-* item that writes its tabindex only when it has none", async () => {
    // Like hp-select-trigger, upgraded after the toolbar
    await mount(buttons("a") + '<hp-late-trigger role="combobox" id="t"></hp-late-trigger>');
    expect(get("t").getAttribute("tabindex")).toBe("-1");
    container.append(get("t"));
    await settle();
    expect(get("t").getAttribute("tabindex")).toBe("0");
  });
});

describe("hp-toolbar tab stop — choosing the item", () => {
  it("prefers a native item authored with tabindex='0' that is parsed later", async () => {
    const toolbar = await mount(buttons("a"));
    toolbar.insertAdjacentHTML("beforeend", '<button id="b" tabindex="0"></button>');
    await settle();
    expect(stops()).toEqual(["b"]);
  });

  it("follows a consumer that moves the stop, except while an item has focus", async () => {
    await mount(buttons("a", "b", "c"));
    get("c").setAttribute("tabindex", "0");
    await settle();
    expect(stops()).toEqual(["c"]);

    get("b").focus();
    get("a").setAttribute("tabindex", "0");
    await settle();
    expect(stops()).toEqual(["b"]);
    expect(document.activeElement?.id).toBe("b");
  });

  it("does not hand the stop to a native item appended after the toolbar was used", async () => {
    const toolbar = await mount(buttons("a", "b"));
    get("b").focus();
    get("b").blur();
    toolbar.insertAdjacentHTML("beforeend", '<button id="c" tabindex="0"></button>');
    await settle();
    expect(stops()).toEqual(["b"]);
  });

  it("enters a leading radiogroup through its checked radio", async () => {
    await mount(`<div role="radiogroup">
      <span role="radio" aria-checked="false" id="a"></span>
      <span role="radio" aria-checked="true" id="b"></span></div>${buttons("c")}`);
    expect(stops()).toEqual(["b"]);
  });

  it("skips a disabled native control that also has a role", async () => {
    await mount('<button role="checkbox" id="a" disabled></button>' + buttons("b"));
    expect(stops()).toEqual(["b"]);
  });

  it("follows elements that become items or stop being items", async () => {
    await mount('<a id="link">x</a><span id="late"></span>');
    expect(stops()).toEqual([]);
    get("late").setAttribute("role", "button");
    await settle();
    expect(stops()).toEqual(["late"]);
    get("link").setAttribute("href", "#");
    get("late").removeAttribute("role");
    await settle();
    expect(stops()).toEqual(["link"]);
    get("link").removeAttribute("href");
    await settle();
    expect(stops()).toEqual([]);
  });

  it("leaves an element alone once it is no longer an item", async () => {
    await mount('<a id="link" href="#">x</a>' + buttons("a"));
    get("link").removeAttribute("href");
    await settle();
    get("link").setAttribute("tabindex", "0");
    await settle();
    get("a").focus();
    expect(stops()).toEqual(["link", "a"]);
  });

  it("ignores hidden inputs", async () => {
    await mount('<input type="hidden" id="h" />' + buttons("a"));
    expect(stops()).toEqual(["a"]);
  });
});

describe("hp-toolbar tab stop — fieldset", () => {
  // happy-dom does not apply a disabled fieldset to :disabled; browsers do
  const withFieldset = () => {
    const matches = HTMLElement.prototype.matches;
    vi.spyOn(HTMLElement.prototype, "matches").mockImplementation(function (this: Element, query) {
      if (query.includes(":disabled") && this.closest("fieldset[disabled]")) return true;
      return matches.call(this, query);
    });
  };
  afterEach(() => vi.restoreAllMocks());

  it("keeps the stop when its content changes while an outer fieldset is disabled", async () => {
    withFieldset();
    const toolbar = await mount(buttons("a", "b"));
    const fieldset = document.createElement("fieldset");
    container.append(fieldset);
    fieldset.append(toolbar);
    await settle();

    fieldset.disabled = true;
    toolbar.append(button("c"));
    get("b").setAttribute("role", "button");
    await settle();
    fieldset.disabled = false;
    expect(stops()).toEqual(["a"]);
    expect(get("c").getAttribute("tabindex")).toBe("-1");
  });
});

describe("hp-toolbar tab stop — popups", () => {
  const popup = (content = "") => `<div role="dialog" id="popup">${content}</div>`;

  it("does not touch popup content, present or added later", async () => {
    await mount(buttons("a") + popup(buttons("b")) + buttons("c"));
    get("popup").append(button("d"));
    await settle();
    get("d").focus();
    await settle();
    expect(stops()).toEqual(["a"]);
    expect(get("b").hasAttribute("tabindex")).toBe(false);
    expect(get("d").hasAttribute("tabindex")).toBe(false);
  });

  it("gives a toolbar inside a popup its own stop", async () => {
    await mount(buttons("a") + popup(`<hp-toolbar>${buttons("b", "c")}</hp-toolbar>`));
    expect(stops()).toEqual(["a", "b"]);
  });

  it("works when the toolbar itself is in a popup", async () => {
    container.innerHTML = popup(`<hp-toolbar>${buttons("a", "b")}</hp-toolbar>`);
    await settle();
    expect(stops()).toEqual(["a"]);
  });
});

describe("hp-toolbar tab stop — nested toolbars", () => {
  const nested = `${buttons("a")}<hp-toolbar id="inner">${buttons("b", "c")}</hp-toolbar>`;

  it("settles on a single stop with a bounded number of writes", async () => {
    let toolbar!: HeadlessToolbar;
    const onLoad = await countWrites(() => {
      toolbar = document.createElement("hp-toolbar") as HeadlessToolbar;
      toolbar.innerHTML = nested;
      container.appendChild(toolbar);
    });
    expect(stops()).toEqual(["a"]);
    expect(onLoad).toBeLessThanOrEqual(3);

    // One item loses the stop and another takes it
    expect(await countWrites(() => (get("a").disabled = true))).toBeLessThanOrEqual(2);
    expect(stops()).toEqual(["b"]);
    expect(await countWrites(() => get("c").focus())).toBeLessThanOrEqual(2);
    expect(stops()).toEqual(["c"]);
  });

  it("gives the inner toolbar its own stop once it leaves the outer one", async () => {
    await mount(nested);
    container.append(get("inner"));
    await settle();
    expect(stops()).toEqual(["a", "b"]);
  });
});

describe("hp-toolbar tab stop — lifecycle", () => {
  it("releases its items and stops observing on disconnect, and resumes on reconnect", async () => {
    const toolbar = await mount(buttons("a", "b"));
    get("b").focus();
    toolbar.remove();
    expect(Array.from(toolbar.children, (el) => el.getAttribute("tabindex"))).toEqual([null, null]);

    toolbar.append(button("c"));
    await settle();
    expect(toolbar.querySelector("#c")!.hasAttribute("tabindex")).toBe(false);

    container.append(toolbar);
    await settle();
    expect(stops()).toEqual(["b"]);
    get("b").remove();
    await settle();
    expect(stops()).toEqual(["a"]);
  });

  it("does nothing when it is removed with a pending frame", async () => {
    const toolbar = await mount(buttons("a"));
    toolbar.append(button("b"));
    await Promise.resolve();
    toolbar.remove();
    await settle();
    expect(Array.from(toolbar.children, (el) => el.getAttribute("tabindex"))).toEqual([null, null]);
  });

  it("catches up when more changes arrive in a frame than it handles at once", async () => {
    // Frames are held back, so every change below falls into the same one
    const frames: FrameRequestCallback[] = [];
    const toolbar = await mount(buttons("a"));
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) =>
      frames.push(callback),
    );
    for (let i = 0; i < 20; i++) {
      toolbar.append(button(`n${i}`));
      await new Promise((resolve) => setTimeout(resolve, 2));
    }
    expect(get("n19").hasAttribute("tabindex")).toBe(false);
    frames.splice(0).forEach((callback) => callback(0));
    expect(get("n19").getAttribute("tabindex")).toBe("-1");
  });

  it("does not block the page when another observer keeps rewriting tabindex", async () => {
    const toolbar = await mount(buttons("a", "b"));
    let writes = 0;
    const rival = new MutationObserver(() => {
      // Safety net: without the limit in the toolbar this would never end
      if (++writes > 5000) return rival.disconnect();
      for (const el of toolbar.children) {
        if (el.getAttribute("tabindex") !== "0") el.setAttribute("tabindex", "0");
      }
    });
    rival.observe(toolbar, { subtree: true, attributeFilter: ["tabindex"] });

    const frames = vi.fn();
    get("a").setAttribute("tabindex", "-1");
    requestAnimationFrame(frames);
    await settle();
    rival.disconnect();
    expect(frames).toHaveBeenCalled();
    expect(writes).toBeLessThan(500);
  });
});
