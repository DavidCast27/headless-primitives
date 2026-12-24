import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import "./index.js";
import type { HeadlessToolbar } from "./toolbar.js";

let container: HTMLDivElement;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
});

afterEach(() => {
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

  it("keeps the original tabindex of an item that goes through two toolbars", async () => {
    await mount(buttons("a", "b"));
    const second = await mount(buttons("c"));
    second.append(get("b"));
    await settle();
    expect(stops()).toEqual(["a", "c"]);
    container.append(get("b"));
    await settle();
    expect(get("b").hasAttribute("tabindex")).toBe(false);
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

  it("ignores hidden inputs", async () => {
    await mount('<input type="hidden" id="h" />' + buttons("a"));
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
