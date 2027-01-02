import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { syncTriggerTabindex } from "@headless-primitives/utils";
import "./index.js";
import type { HeadlessToolbar } from "./toolbar.js";

// Browsers keep reporting changes of a removed element until the observer runs.
// happy-dom does not, so its observers watch the whole document instead.
class BrowserLikeObserver extends MutationObserver {
  observe(_target: Node, options: MutationObserverInit) {
    super.observe(document, options);
  }
}

let container: HTMLDivElement;

beforeEach(() => {
  vi.stubGlobal("MutationObserver", BrowserLikeObserver);
  // The one of happy-dom takes an element with `hidden` to be visible
  Object.assign(HTMLElement.prototype, {
    checkVisibility(this: HTMLElement, options?: CheckVisibilityOptions) {
      if (options?.checkVisibilityCSS && this.style.visibility === "hidden") return false;
      return this.isConnected && !this.closest("[hidden]");
    },
  });
  container = document.createElement("div");
  document.body.appendChild(container);
});

afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(HTMLElement.prototype, "checkVisibility");
  container.remove();
});

// Longer than a frame, so observers and requestAnimationFrame have run
const settle = () => new Promise((resolve) => setTimeout(resolve, 40));
const get = <T extends HTMLElement = HTMLButtonElement>(id: string) =>
  document.getElementById(id) as T;
const buttons = (...ids: string[]) => ids.map((id) => `<button id="${id}"></button>`).join("");
const press = (key: string, target: HTMLElement = document.body) =>
  target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));

/** Appends a toolbar with the given content and waits for it to settle. */
async function mount(html: string): Promise<HeadlessToolbar> {
  const toolbar = document.createElement("hp-toolbar") as HeadlessToolbar;
  toolbar.innerHTML = html;
  container.appendChild(toolbar);
  await settle();
  return toolbar;
}

const stops = () => Array.from(container.querySelectorAll("[tabindex='0']"), (el) => el.id);

describe("hp-toolbar tab stop — recovery", () => {
  it.each([
    ["disabled", () => (get("a").disabled = true)],
    ["removed", () => get("a").remove()],
    [
      "disabled and has a role",
      () => {
        get("a").setAttribute("role", "button");
        get("a").disabled = true;
      },
    ],
  ])("gives it to another item when its item is %s", async (_, change) => {
    await mount(buttons("a", "b", "c"));
    change();
    await settle();
    expect(stops()).toContain("b");
  });

  it("gives it to another item when its item is hidden, or is hidden from the start", async () => {
    await mount(`<button id="a" hidden></button>${buttons("b", "c")}`);
    expect(stops()).toContain("b");
    get("b").hidden = true;
    await settle();
    expect(stops()).toContain("c");
  });

  it("gives it back when its item is given tabindex=-1", async () => {
    await mount(buttons("a", "b"));
    get("a").setAttribute("tabindex", "-1");
    await settle();
    expect(stops()).toEqual(["a"]);
  });

  it("gives it to another item when its item gets visibility: hidden", async () => {
    await mount(buttons("a", "b"));
    get("a").style.visibility = "hidden";
    await settle();
    expect(stops()).toContain("b");
  });

  it("gives it to an item added to an empty toolbar, and the arrow keys work", async () => {
    const toolbar = await mount("");
    toolbar.innerHTML = buttons("a", "b");
    await settle();
    expect(stops()).toEqual(["a"]);
    get("a").focus();
    press("ArrowRight", get("a"));
    expect(document.activeElement).toBe(get("b"));
  });

  it("waits until an item can be used", async () => {
    await mount(`<button id="a" disabled></button><button id="b" disabled></button>`);
    expect(stops()).toEqual([]);
    get("b").disabled = false;
    await settle();
    expect(stops()).toEqual(["b"]);
  });

  it("checks again on Tab, for changes outside the toolbar", async () => {
    container.hidden = true;
    // Hidden in a way that cannot be told while the toolbar is not shown
    await mount(`<button id="a" style="visibility: hidden"></button>${buttons("b")}`);
    expect(stops()).toEqual(["a"]);
    container.hidden = false;
    press("Enter");
    expect(stops()).toEqual(["a"]);
    press("Tab");
    // The toolbar takes back the one that it gave to the first item
    expect(stops()).toEqual(["b"]);
  });

  it("stays on the item that got it when the first one can be used again", async () => {
    await mount(`<button id="a" hidden></button>${buttons("b", "c")}`);
    expect(stops()).toEqual(["b"]);
    get("a").hidden = false;
    await settle();
    expect(stops()).toEqual(["b"]);
  });

  it("does not move focus", async () => {
    await mount(buttons("a", "b"));
    get("a").focus();
    get("a").remove();
    await settle();
    expect(document.activeElement).toBe(document.body);
  });
});

describe("hp-toolbar tab stop — which item gets it", () => {
  it("prefers the last one used", async () => {
    await mount(buttons("a", "b", "c"));
    get("c").focus();
    get("c").disabled = true;
    await settle();
    get("a").setAttribute("tabindex", "-1");
    get("c").disabled = false;
    get("c").setAttribute("tabindex", "-1");
    await settle();
    expect(stops()).toEqual(["c"]);
  });

  it("enters a group through its checked item", async () => {
    await mount(`${buttons("x")}<div role="radiogroup">
      <div id="r1" role="radio"></div>
      <div id="r2" role="radio" aria-checked="true"></div>
    </div>`);
    get("x").disabled = true;
    await settle();
    expect(stops()).toContain("r2");
    expect(stops()).not.toContain("r1");
  });

  const group = `<div role="radiogroup">
    <div id="r1" role="radio"></div>
    <div id="r2" role="radio" aria-checked="true"></div>
  </div>`;

  it("enters a group at its start through the checked item, also while it is hidden", async () => {
    container.hidden = true;
    await mount(group + buttons("x"));
    expect(stops()).toEqual(["r2"]);
  });

  it("enters a group through its checked item when the one before leaves while hidden", async () => {
    await mount(buttons("x") + group);
    expect(stops()).toEqual(["x"]);
    container.hidden = true;
    get("x").remove();
    await settle();
    expect(stops()).toEqual(["r2"]);
  });

  it("enters a group through its first item when the checked one cannot be used", async () => {
    await mount(group.replace('id="r2"', 'id="r2" hidden') + buttons("x"));
    expect(stops()).toEqual(["r1"]);
  });

  it.each([
    `<div role="dialog">${buttons("m")}</div>`,
    `<div role="alertdialog">${buttons("m")}</div>`,
    `<div role="listbox">${buttons("m")}</div>`,
    `<dialog open>${buttons("m")}</dialog>`,
    `<div popover>${buttons("m")}</div>`,
  ])("avoids the content of %s", async (popup) => {
    await mount(popup + buttons("a", "b"));
    get("a").focus();
    get("a").disabled = true;
    await settle();
    expect(stops()).toContain("b");
    expect(stops()).not.toContain("m");
  });

  it("avoids popup content unless there is nothing else", async () => {
    await mount(`<div role="menu">${buttons("m")}</div>${buttons("a", "b")}`);
    get("a").focus();
    get("a").disabled = true;
    await settle();
    expect(stops()).toContain("b");
    expect(stops()).not.toContain("m");
    get("b").remove();
    await settle();
    expect(stops()).toContain("m");
  });

  it("counts a toolbar that is itself inside a dialog as outside its own popups", async () => {
    container.setAttribute("role", "dialog");
    await mount(`<div role="menu">${buttons("m")}</div>${buttons("a", "b")}`);
    get("a").focus();
    get("a").disabled = true;
    await settle();
    expect(stops()).not.toContain("m");
  });
});

describe("hp-toolbar tab stop — what it leaves alone", () => {
  it("changes nothing while an item that can be used has tabindex=0", async () => {
    const toolbar = await mount(buttons("a", "b", "c"));
    get("c").setAttribute("tabindex", "0");
    get("b").removeAttribute("tabindex");
    toolbar.insertAdjacentHTML("beforeend", buttons("d"));
    await settle();
    press("Tab");
    expect(stops()).toEqual(["a", "c"]);
    expect(get("b").hasAttribute("tabindex")).toBe(false);
    expect(get("d").hasAttribute("tabindex")).toBe(false);
  });

  it("adds no second tab stop when the page moves it to another item", async () => {
    await mount(buttons("a", "b", "c"));
    get("c").setAttribute("tabindex", "0");
    get("a").setAttribute("tabindex", "-1");
    await settle();
    expect(stops()).toEqual(["c"]);
  });

  it("writes once per frame when other code undoes every write", async () => {
    await mount(buttons("a", "b"));
    let frames: FrameRequestCallback[] = [];
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) =>
      frames.push(callback),
    );
    let writes = 0;
    const rival = new MutationObserver(() => {
      if (writes >= 1000) return;
      for (const el of container.querySelectorAll("[tabindex='0']")) {
        writes++;
        el.setAttribute("tabindex", "-1");
      }
    });
    rival.observe(container, { subtree: true, attributes: true });
    get("a").setAttribute("tabindex", "-1");
    for (let i = 0; i < 10; i++) {
      await settle();
      const current = frames;
      frames = [];
      for (const callback of current) {
        callback(0);
        await Promise.resolve();
      }
    }
    rival.disconnect();
    expect(writes).toBeGreaterThan(5);
    expect(writes).toBeLessThanOrEqual(10);
  });
});

describe("hp-toolbar tab stop — items that leave", () => {
  it.each([
    ["a native control", `<button id="x"></button>`, null],
    ["an item with an authored value", `<div id="x" role="button" tabindex="3"></div>`, "3"],
    ["another item without a value", `<div id="x" role="button"></div>`, "0"],
    ["a switch without a value", `<div id="x" role="switch"></div>`, "0"],
  ])("makes %s reachable again", async (_, html, expected) => {
    await mount(buttons("a") + html);
    get("a").focus();
    expect(get("x").getAttribute("tabindex")).toBe("-1");
    container.append(get("x"));
    await settle();
    expect(get("x").getAttribute("tabindex")).toBe(expected);
  });

  it.each([
    ["focus", () => get("b").focus()],
    ["an arrow key", () => press("ArrowRight", get("a"))],
  ])("restores an item added later that lost its tabindex to %s", async (_, navigate) => {
    const toolbar = await mount(buttons("a", "b"));
    get("a").focus();
    toolbar.insertAdjacentHTML("beforeend", `<button id="x" tabindex="3"></button>`);
    navigate();
    expect(get("x").getAttribute("tabindex")).toBe("-1");
    container.append(get("x"));
    await settle();
    expect(get("x").getAttribute("tabindex")).toBe("3");
  });

  it("restores the content of a removed wrapper", async () => {
    await mount(`${buttons("a")}<div id="w">${buttons("x")}</div>`);
    container.append(get("w"));
    await settle();
    expect(get("x").hasAttribute("tabindex")).toBe(false);
  });

  it("keeps the tab stop of an item that had it", async () => {
    await mount(`<div id="x" role="button" tabindex="-1"></div>${buttons("a")}`);
    expect(stops()).toEqual(["x"]);
    container.append(get("x"));
    await settle();
    expect(get("x").getAttribute("tabindex")).toBe("0");
  });

  it("leaves a disabled item without a tab stop", async () => {
    await mount(`${buttons("a")}<div id="x" role="button"></div>`);
    get("a").focus();
    const item = get("x");
    item.setAttribute("aria-disabled", "true");
    container.append(item);
    await settle();
    expect(item.getAttribute("tabindex")).toBe("-1");
  });

  it.each(["-1", "5"])("keeps tabindex=%s written after it left", async (value) => {
    await mount(buttons("a", "x"));
    const item = get("x");
    container.append(item);
    item.setAttribute("tabindex", value);
    await settle();
    expect(item.getAttribute("tabindex")).toBe(value);
  });

  it("does not touch an item that is only moved within the toolbar", async () => {
    const toolbar = await mount(buttons("a", "b", "c"));
    toolbar.append(get("b"));
    await settle();
    expect(get("b").getAttribute("tabindex")).toBe("-1");
  });

  it("restores an item that leaves right before the toolbar is removed", async () => {
    const toolbar = await mount(buttons("a", "x"));
    container.append(get("x"));
    toolbar.remove();
    await settle();
    expect(get("x").hasAttribute("tabindex")).toBe(false);
  });
});

describe("hp-toolbar tab stop — triggers enabled inside the toolbar", () => {
  const disabled = `<div id="x" role="button" aria-disabled="true"></div>`;
  // What a trigger does when it is enabled
  function enable() {
    get("x").removeAttribute("aria-disabled");
    syncTriggerTabindex(get("x"), false);
    expect(get("x").getAttribute("tabindex")).toBe("-1");
  }
  async function leave() {
    container.append(get("x"));
    await settle();
    return get("x").getAttribute("tabindex");
  }

  it.each([
    ["right away", () => {}],
    ["after another item had focus", () => get("a").focus()],
    [
      "after an arrow key reached it and focus moved on",
      () => {
        press("ArrowRight", get("a"));
        get("a").focus();
      },
    ],
  ])("gives 0 to one that leaves %s", async (_, act) => {
    await mount(buttons("a") + disabled);
    enable();
    act();
    expect(await leave()).toBe("0");
  });

  it("gives back the tabindex that it had when it was disabled outside", async () => {
    const toolbar = await mount(buttons("a"));
    container.insertAdjacentHTML("beforeend", `<div id="x" role="button" tabindex="3"></div>`);
    syncTriggerTabindex(get("x"), true);
    toolbar.append(get("x"));
    enable();
    get("a").focus();
    expect(await leave()).toBe("3");
  });

  it("keeps the first value when it is disabled and enabled again", async () => {
    const toolbar = await mount(buttons("a"));
    container.insertAdjacentHTML("beforeend", `<div id="x" role="button" tabindex="3"></div>`);
    syncTriggerTabindex(get("x"), true);
    toolbar.append(get("x"));
    enable();
    syncTriggerTabindex(get("x"), true);
    enable();
    expect(await leave()).toBe("3");
  });

  it("prefers the value that the toolbar already remembered", async () => {
    await mount(`${buttons("a")}<div id="x" role="button" tabindex="3"></div>`);
    get("a").focus();
    syncTriggerTabindex(get("x"), true);
    enable();
    expect(await leave()).toBe("3");
  });

  it("keeps the tab stop of one that had it", async () => {
    await mount(disabled);
    enable();
    await settle();
    expect(stops()).toEqual(["x"]);
    expect(await leave()).toBe("0");
  });

  it.each([
    ["while it is enabled", () => get("x").setAttribute("tabindex", "5")],
    [
      "while it is disabled",
      () => {
        syncTriggerTabindex(get("x"), true);
        get("x").setAttribute("tabindex", "5");
        syncTriggerTabindex(get("x"), false);
      },
    ],
  ])("keeps a tabindex that the page writes later, %s", async (_, write) => {
    await mount(buttons("a") + disabled);
    enable();
    write();
    get("a").focus();
    expect(await leave()).toBe("5");
  });

  it("keeps a tabindex that the page writes after its toolbar was removed", async () => {
    const first = await mount(buttons("a") + disabled);
    enable();
    const trigger = get("x");
    first.remove();
    trigger.setAttribute("tabindex", "5");
    const second = await mount(buttons("b"));
    second.append(trigger);
    await settle();
    get("b").focus();
    expect(await leave()).toBe("5");
  });

  it("gives back the value of one that became the tab stop first", async () => {
    const toolbar = await mount(`<button id="a" disabled></button>`);
    container.insertAdjacentHTML("beforeend", `<div id="x" role="button" tabindex="3"></div>`);
    syncTriggerTabindex(get("x"), true);
    toolbar.append(get("x"));
    enable();
    await settle();
    expect(stops()).toEqual(["x"]);
    get("a").disabled = false;
    get("a").focus();
    expect(await leave()).toBe("3");
  });

  it("does not hand the value over twice", async () => {
    const toolbar = await mount(buttons("a") + disabled);
    enable();
    await leave();
    get("x").setAttribute("tabindex", "-1");
    toolbar.append(get("x"));
    get("a").focus();
    expect(await leave()).toBe("-1");
  });

  it("still keeps the -1 that the page wrote on an item added later", async () => {
    const toolbar = await mount(buttons("a"));
    toolbar.insertAdjacentHTML("beforeend", `<div id="x" role="button" tabindex="-1"></div>`);
    get("a").focus();
    expect(await leave()).toBe("-1");
  });
});

// The trigger of an open accordion panel that cannot be collapsed: aria-disabled, but focusable
describe("hp-toolbar tab stop — a locked accordion trigger", () => {
  const lock = (id: string) => {
    get(id).setAttribute("data-hp-locked", "");
    get(id).setAttribute("aria-disabled", "true");
  };

  it("keeps the tab stop and the arrow keys", async () => {
    await mount(`<div id="x" role="button" tabindex="0"></div>${buttons("b")}`);
    get("x").focus();
    lock("x");
    await settle();
    expect(stops()).toEqual(["x"]);
    press("ArrowRight", get("x"));
    expect(document.activeElement).toBe(get("b"));
    press("ArrowLeft", get("b"));
    expect(document.activeElement).toBe(get("x"));
  });

  it("gets 0 back when it leaves", async () => {
    await mount(`${buttons("a")}<div id="x" role="button"></div>`);
    expect(get("x").getAttribute("tabindex")).toBe("-1");
    lock("x");
    container.append(get("x"));
    await settle();
    expect(get("x").getAttribute("tabindex")).toBe("0");
  });
});

describe("hp-toolbar tab stop — nested toolbars", () => {
  const nested = (html: string) => `<hp-toolbar id="inner">${html}</hp-toolbar>`;

  it("leaves the tab stop to the outer toolbar", async () => {
    await mount(buttons("a", "b") + nested(buttons("m", "n")));
    get("a").focus();
    press("ArrowRight", get("a"));
    await settle();
    press("Tab");
    expect(stops()).toEqual(["b"]);
  });

  it("leaves it to the outer toolbar when both are inside a dialog", async () => {
    container.setAttribute("role", "dialog");
    await mount(buttons("a") + nested(buttons("m", "n")));
    get("a").focus();
    await settle();
    expect(stops()).toEqual(["a"]);
  });

  it("gets one from the outer toolbar when no outer item is usable", async () => {
    await mount(buttons("a") + nested(buttons("m", "n")));
    get("a").focus();
    get("a").disabled = true;
    await settle();
    expect(stops()).toContain("m");
  });

  it("recovers its own in popup content of the outer toolbar", async () => {
    await mount(`${buttons("a")}<div role="dialog">${nested(buttons("m", "n"))}</div>`);
    get("a").focus();
    await settle();
    expect(stops()).toEqual(["a", "m"]);
  });

  it("recovers its own after leaving the outer toolbar", async () => {
    await mount(buttons("a") + nested(buttons("m", "n")));
    get("a").focus();
    container.append(get("inner"));
    get("m").disabled = true;
    await settle();
    expect(stops()).toContain("n");
  });
});

describe("hp-toolbar tab stop — connection", () => {
  it("does nothing while disconnected", async () => {
    // Without it, as in Safari before 17.4, detached items count as visible
    Object.assign(HTMLElement.prototype, { checkVisibility: undefined });
    const toolbar = await mount(buttons("a"));
    toolbar.remove();
    const item = toolbar.querySelector("button") as HTMLButtonElement;
    item.setAttribute("tabindex", "-1");
    // Any observed change, as the observers of the tests watch the document
    container.setAttribute("title", "x");
    await settle();
    expect(item.getAttribute("tabindex")).toBe("-1");
    press("Tab");
    expect(item.getAttribute("tabindex")).toBe("-1");
  });

  it("stops while disconnected and works again when reconnected", async () => {
    const toolbar = await mount(buttons("a", "b"));
    toolbar.remove();
    get("a")?.remove();
    const [a, b] = toolbar.querySelectorAll("button");
    a.setAttribute("tabindex", "-1");
    await settle();
    press("Tab");
    expect(b.getAttribute("tabindex")).toBe("-1");

    container.append(toolbar);
    await settle();
    a.disabled = true;
    await settle();
    expect(stops()).toContain("b");

    // Not observed, so only the listener for Tab can notice it
    container.hidden = true;
    b.setAttribute("tabindex", "-1");
    await settle();
    container.hidden = false;
    press("Tab");
    expect(stops()).toContain("b");
  });
});

describe("hp-toolbar arrow keys — items that cannot take focus", () => {
  const hidden = (...ids: string[]) =>
    ids.map((id) => `<button id="${id}" hidden></button>`).join("");

  /** Presses `key` on item `from`; returns the focused item and the hp-focus-change details. */
  async function navigate(html: string, from: string, key: string) {
    const toolbar = await mount(html);
    get(from).focus();
    // happy-dom focuses hidden elements, browsers do not
    for (const el of toolbar.querySelectorAll<HTMLElement>("[hidden]")) el.focus = () => {};
    const events: [string, number][] = [];
    toolbar.addEventListener("hp-focus-change", (e) => {
      const { item, index } = (e as CustomEvent).detail;
      events.push([item.id, index]);
    });
    press(key, get(from));
    return { focused: document.activeElement?.id, events };
  }

  it.each([
    ["in the middle", buttons("a") + hidden("h") + buttons("b"), "a", "ArrowRight", "b", 2],
    ["in the middle", buttons("a") + hidden("h") + buttons("b"), "b", "ArrowLeft", "a", 0],
    ["several in a row", buttons("a") + hidden("h", "i") + buttons("b"), "a", "ArrowRight", "b", 3],
    ["at the start, Home", hidden("h") + buttons("a", "b"), "b", "Home", "a", 1],
    ["at the end, End", buttons("a", "b") + hidden("h"), "a", "End", "b", 1],
    ["at the end, wrapping", buttons("a", "b") + hidden("h"), "b", "ArrowRight", "a", 0],
    ["at the start, wrapping", hidden("h") + buttons("a", "b"), "a", "ArrowLeft", "b", 2],
  ])("skips hidden items %s (%s, %s, %s)", async (_, html, from, key, expected, index) => {
    const { focused, events } = await navigate(html, from, key);
    expect(focused).toBe(expected);
    expect(events).toEqual([[expected, index]]);
  });

  it("skips items disabled by a fieldset", async () => {
    // happy-dom does not apply fieldset[disabled] to :disabled
    const matches = HTMLElement.prototype.matches;
    const spy = vi.spyOn(HTMLElement.prototype, "matches").mockImplementation(function (
      this: HTMLElement,
      selector: string,
    ) {
      if (selector === ":disabled") return this.closest("fieldset[disabled]") !== null;
      return matches.call(this, selector);
    });
    const { focused, events } = await navigate(
      `${buttons("a")}<fieldset disabled>${buttons("f")}</fieldset>${buttons("b")}`,
      "a",
      "ArrowRight",
    );
    spy.mockRestore();
    expect(focused).toBe("b");
    expect(events).toEqual([["b", 2]]);
  });

  it("keeps focus in place when no other item can take it", async () => {
    const { focused } = await navigate(buttons("a") + hidden("h"), "a", "ArrowRight");
    expect(focused).toBe("a");
    expect(stops()).toEqual(["a"]);
  });

  it("continues from the focused item when it was just hidden", async () => {
    await mount(buttons("a", "b", "c"));
    get("b").focus();
    get("b").style.visibility = "hidden";
    press("ArrowRight", get("b"));
    expect(document.activeElement).toBe(get("c"));
  });

  it.each([`aria-haspopup="menu" role="button"`, `role="combobox"`])(
    "does not move past the popup that a trigger with %s opens",
    async (attributes) => {
      await mount(
        `${buttons("a")}<div id="t" tabindex="0" ${attributes}></div>${hidden("h")}${buttons("b")}`,
      );
      get("h").focus = () => {};
      const trigger = get("t");
      const open = (e: Event) => e.preventDefault();
      const key = () =>
        trigger.dispatchEvent(
          new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }),
        );
      trigger.addEventListener("keydown", open);
      trigger.focus();
      key();
      expect(document.activeElement).toBe(trigger);

      trigger.removeEventListener("keydown", open);
      key();
      expect(document.activeElement).toBe(get("b"));
    },
  );

  it("still skips hidden items when a control without a popup handled the key", async () => {
    await mount(buttons("a") + hidden("h") + buttons("b"));
    get("h").focus = () => {};
    get("a").addEventListener("keydown", (e) => e.preventDefault());
    get("a").focus();
    get("a").dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }),
    );
    expect(document.activeElement).toBe(get("b"));
  });

  it.each([
    ["does not move past the popup when the focused button is inside its trigger", true, "t"],
    ["skips hidden items when only an ancestor of the toolbar has a popup", false, "b"],
  ])("%s", async (_, inside, expected) => {
    const popup = `role="button" aria-haspopup="menu"`;
    if (!inside) container.setAttribute("aria-haspopup", "menu");
    await mount(
      `${buttons("a")}<div ${inside ? popup : ""}>${buttons("t")}</div>${hidden("h")}${buttons("b")}`,
    );
    get("h").focus = () => {};
    get("t").parentElement?.addEventListener("keydown", (e) => e.preventDefault());
    get("t").focus();
    get("t").dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }),
    );
    expect(document.activeElement).toBe(get(expected));
  });
});
