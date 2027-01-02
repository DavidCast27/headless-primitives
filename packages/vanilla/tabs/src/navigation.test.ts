import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "./index.js";
import type { TabTrigger, Tabs } from "./tabs.js";

const settle = async () => {
  for (let frame = 0; frame < 3; frame++) await new Promise(requestAnimationFrame);
};
const tabOf = (id: string) => document.getElementById(id) as TabTrigger;
const markup = (id: string, attrs = "") =>
  `<hp-tab id="${id}" value="${id}" ${attrs}>${id}</hp-tab>`;
const ABC = markup("a") + markup("b") + markup("c");
const stops = () => Array.from(document.querySelectorAll("hp-tab[tabindex='0']"), (el) => el.id);
const focused = () => document.activeElement?.id;
const selected = () =>
  Array.from(document.querySelectorAll("hp-tab[aria-selected='true']"), (el) => el.id);

let changes: string[];

async function mount(attrs = "", content = ABC, listAttrs = "") {
  document.body.innerHTML = `
    <button id="outside">Outside</button>
    <hp-tabs ${attrs}><hp-tab-list ${listAttrs}>${content}</hp-tab-list></hp-tabs>`;
  const root = document.querySelector<Tabs>("hp-tabs")!;
  root.addEventListener("hp-change", (event) => changes.push((event as CustomEvent).detail.value));
  await settle();
  return root;
}

/** Sends the key to what has the focus, or to `target`. Returns whether nothing canceled it. */
const press = (key: string, init: KeyboardEventInit = {}, target = document.activeElement!) =>
  target.dispatchEvent(
    new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init }),
  );

beforeEach(() => {
  changes = [];
  // The one of happy-dom takes an element with `hidden` to be visible
  Object.assign(HTMLElement.prototype, {
    checkVisibility(this: HTMLElement) {
      return !this.closest("[hidden]");
    },
  });
});
afterEach(() => {
  document.body.replaceChildren();
  Reflect.deleteProperty(HTMLElement.prototype, "checkVisibility");
});

describe("the tab stop", () => {
  it.each([
    ["the selected tab", `value="b"`, ABC, "b"],
    ["the first one, if no tab has the value", `value="none"`, ABC, "a"],
    [
      "the first one that is enabled, if no tab has the value",
      `value="none"`,
      markup("a", "disabled") + markup("b"),
      "b",
    ],
    [
      "another one, if the selected one is disabled",
      `value="b"`,
      markup("a") + markup("b", "disabled"),
      "a",
    ],
  ])("is %s", async (_, attrs, content, stop) => {
    await mount(attrs, content);
    expect(stops()).toEqual([stop]);
  });

  it("is gone while every tab is disabled, and the keys do nothing", async () => {
    await mount(`value="a"`, markup("a", "disabled") + markup("b", "disabled"));
    expect(stops()).toEqual([]);
    // A click can focus a disabled tab in a browser. happy-dom does not let it take the focus.
    for (const key of ["ArrowRight", "Home", "End", "Enter", " "]) press(key, {}, tabOf("b"));
    expect(changes).toEqual([]);
  });

  it.each([
    ["from the start", "disabled"],
    ["later", ""],
  ])("leaves -1 on a tab that is disabled %s", async (_, attrs) => {
    await mount(`value="a"`, markup("a", attrs) + markup("b"));
    tabOf("a").disabled = true;
    await settle();
    expect(tabOf("a").getAttribute("tabindex")).toBe("-1");
    expect(stops()).toEqual(["b"]);
  });

  it("goes to a tab that arrives with the value, which is selected", async () => {
    const root = await mount(`value="late"`);
    document.querySelector("hp-tab-list")!.insertAdjacentHTML("beforeend", markup("late"));
    await settle();
    expect(root.value).toBe("late");
    expect(selected()).toEqual(["late"]);
    expect(stops()).toEqual(["late"]);
  });

  it("stays on one of the tabs when the selected one is removed", async () => {
    const root = await mount(`value="b"`);
    tabOf("b").remove();
    await settle();
    expect(stops()).toEqual(["a"]);
    expect(root.value).toBe("b");
    expect(changes).toEqual([]);
  });

  it("is where the user is, and then on the selected tab", async () => {
    const root = await mount(`value="b"`);
    tabOf("b").focus();
    root.value = "c";
    expect(stops()).toEqual(["b"]);
    tabOf("outside").focus();
    expect(stops()).toEqual(["c"]);
  });

  // A browser connects the tabs after the list, and a dialog can look for the tab stop right then.
  // happy-dom connects them before it, so this runs the callback again.
  it("is on the selected tab as soon as the tabs connect", async () => {
    await mount(`value="b"`);
    for (const id of ["a", "b"]) {
      tabOf(id).removeAttribute("tabindex");
      tabOf(id).connectedCallback();
    }
    expect(stops()).toEqual(["b"]);
  });

  it("is on the selected tab when the tabs are in no list", () => {
    document.body.innerHTML = `<hp-tabs value="a">${ABC}</hp-tabs>`;
    tabOf("b").click();
    expect(stops()).toEqual(["b"]);
  });

  it("is one in each tab list of the same tabs", async () => {
    document.body.innerHTML = `
      <hp-tabs value="b">
        <hp-tab-list>${ABC}</hp-tab-list>
        <hp-tab-list>${ABC.replaceAll('id="', 'id="end-')}</hp-tab-list>
      </hp-tabs>`;
    await settle();
    expect(stops()).toEqual(["b", "end-b"]);
    tabOf("end-b").focus();
    press("ArrowRight");
    expect(focused()).toBe("end-c");
    expect(selected()).toEqual(["c", "end-c"]);
  });
});

describe("the keys", () => {
  it("go on from the focused tab, not from the selected one", async () => {
    const root = await mount(`value="a"`);
    tabOf("a").focus();
    root.value = "c";
    press("ArrowRight");
    expect(focused()).toBe("b");
    expect(changes).toEqual(["b"]);
  });

  it.each(["ArrowRight", "ArrowLeft", "Home", "End"])(
    "%s selects a tab when no tab has the value",
    async (key) => {
      await mount(`value="none"`);
      tabOf("a").focus();
      press(key);
      expect(changes).toEqual([focused()]);
      expect(selected()).toEqual([focused()]);
    },
  );

  it.each([
    [`style="direction: rtl"`, "ArrowLeft", "ArrowRight"],
    [`style="direction: ltr"`, "ArrowRight", "ArrowLeft"],
  ])("%s: %s goes to the next tab, and %s to the one before", async (dir, next, previous) => {
    await mount(`value="a"`, ABC, dir);
    tabOf("a").focus();
    const walk = [next, next, next, previous, "ArrowDown", "ArrowUp", "Home", "End"].map((key) => {
      expect(press(key)).toBe(false);
      return focused();
    });
    expect(walk).toEqual(["b", "c", "a", "c", "a", "c", "a", "c"]);
  });

  it.each(["altKey", "ctrlKey", "metaKey"])("an arrow with %s is for the browser", async (key) => {
    await mount(`value="a"`);
    tabOf("a").focus();
    expect(press("ArrowRight", { [key]: true })).toBe(true);
    expect(focused()).toBe("a");
  });

  it("go past a tab with no value, which they do not select", async () => {
    await mount(`value="a"`, markup("a") + `<hp-tab id="none">None</hp-tab>` + markup("c"));
    tabOf("a").focus();
    press("ArrowRight");
    expect(focused()).toBe("none");
    press("Enter");
    expect(changes).toEqual([]);
    press("ArrowRight");
    expect(focused()).toBe("c");
    expect(changes).toEqual(["c"]);
  });

  // From the first tab nobody sees it: a cleared value selects the first tab again
  it("do not clear the value at a tab with no value", async () => {
    const root = await mount(
      `value="c"`,
      markup("a") + `<hp-tab id="none">None</hp-tab>` + markup("c"),
    );
    tabOf("c").focus();
    press("ArrowLeft");
    expect(focused()).toBe("none");
    expect(root.value).toBe("c");
    expect(selected()).toEqual(["c"]);
    expect(changes).toEqual([]);
  });

  it.each(["Enter", " "])("%j selects the focused tab", async (key) => {
    const root = await mount(`value="a"`);
    tabOf("a").focus();
    root.value = "c";
    expect(press(key)).toBe(false);
    expect(focused()).toBe("a");
    expect(root.value).toBe("a");
    expect(changes).toEqual(["a"]);
    press(key);
    expect(changes).toEqual(["a"]);
  });

  it.each([
    ["with Ctrl", { ctrlKey: true }],
    ["that the page has cancelled", {}],
  ])("Enter %s is not for the tabs", async (_, init) => {
    const root = await mount(`value="a"`);
    tabOf("a").focus();
    root.value = "c";
    if (!("ctrlKey" in init)) tabOf("a").addEventListener("keydown", (e) => e.preventDefault());
    press("Enter", init);
    expect(changes).toEqual([]);
  });

  it("of a button in a tab are its own, except the ones that move", async () => {
    await mount(
      `value="a"`,
      markup("a") + `<hp-tab id="b" value="b"><button id="x"></button></hp-tab>` + markup("c"),
    );
    tabOf("x").focus();
    for (const key of ["Enter", " "]) expect(press(key)).toBe(true);
    expect(changes).toEqual([]);
    press("ArrowRight");
    expect(focused()).toBe("c");
  });

  it("of a field in a tab are its own", async () => {
    await mount(`value="a"`, `<hp-tab id="a" value="a"><input id="name" /></hp-tab>` + markup("b"));
    tabOf("name").focus();
    for (const key of ["ArrowRight", "Home", "End", " ", "Enter"]) expect(press(key)).toBe(true);
    expect(focused()).toBe("name");
    expect(changes).toEqual([]);
  });

  it.each([
    ["a button", `<button id="other">+</button>`],
    ["a text field", `<input id="other" />`],
  ])("of %s that is in the list and not in a tab are its own", async (_, other) => {
    await mount(`value="b"`, ABC + other);
    tabOf("other").focus();
    for (const key of ["ArrowRight", "ArrowLeft", "Home", "End"]) expect(press(key)).toBe(true);
    expect(focused()).toBe("other");
    expect(selected()).toEqual(["b"]);
    expect(changes).toEqual([]);
  });
});

describe("when the focused tab leaves", () => {
  it.each([
    ["removed", () => tabOf("b").remove()],
    ["hidden", () => (tabOf("b").hidden = true)],
    ["disabled", () => (tabOf("b").disabled = true)],
  ])("the focus goes to the next one if it is %s, and selects nothing", async (_, change) => {
    const root = await mount(`value="b"`);
    tabOf("b").focus();
    change();
    await settle();
    expect(focused()).toBe("c");
    expect(stops()).toEqual(["c"]);
    expect(root.value).toBe("b");
    expect(changes).toEqual([]);

    press("Enter");
    expect(root.value).toBe("c");
    expect(changes).toEqual(["c"]);
  });

  it("the focus goes to the new tab with its value if the page renders them again", async () => {
    await mount(`value="b"`);
    tabOf("b").focus();
    document.querySelector("hp-tab-list")!.innerHTML = markup("z") + ABC;
    await settle();
    expect(focused()).toBe("b");
    expect(stops()).toEqual(["b"]);
  });

  it("the focus goes to the tab that the key selects if hp-change renders them again", async () => {
    const root = await mount(`value="a"`);
    root.addEventListener("hp-change", () => {
      document.querySelector("hp-tab-list")!.innerHTML = ABC;
    });
    tabOf("a").focus();
    press("ArrowRight");
    await settle();
    expect(focused()).toBe("b");
    expect(selected()).toEqual(["b"]);
    expect(stops()).toEqual(["b"]);
  });
});

it("a list that left the page does not follow its tabs any more", async () => {
  const root = await mount(`value="a"`);
  const tab = tabOf("b");
  root.remove();
  await settle();
  const frame = vi.spyOn(window, "requestAnimationFrame");
  tab.setAttribute("data-change", "");
  await new Promise((resolve) => setTimeout(resolve));
  expect(frame).not.toHaveBeenCalled();
  frame.mockRestore();
});
