import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import "./index.js"; // triggers @customElement decorator registration
import type { Tabs, TabTrigger } from "./tabs.js";

async function waitForUpdate(element?: HTMLElement) {
  if (element && "updateComplete" in element) {
    await (element as any).updateComplete;
  }
  await new Promise((resolve) => requestAnimationFrame(resolve));
  await new Promise((resolve) => setTimeout(resolve, 0));
}

function createTabs(defaultValue?: string) {
  const root = document.createElement("hp-tabs") as Tabs;
  if (defaultValue) root.setAttribute("value", defaultValue);
  root.innerHTML = `
    <hp-tab-list>
      <hp-tab value="tab1">Tab 1</hp-tab>
      <hp-tab value="tab2">Tab 2</hp-tab>
      <hp-tab value="tab3">Tab 3</hp-tab>
    </hp-tab-list>
    <hp-tab-panel value="tab1">Panel 1</hp-tab-panel>
    <hp-tab-panel value="tab2">Panel 2</hp-tab-panel>
    <hp-tab-panel value="tab3">Panel 3</hp-tab-panel>
  `;
  document.body.appendChild(root);
  return root;
}

describe("Tab Components", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("should register all custom elements", () => {
    expect(customElements.get("hp-tabs")).toBeDefined();
    expect(customElements.get("hp-tab-list")).toBeDefined();
    expect(customElements.get("hp-tab")).toBeDefined();
    expect(customElements.get("hp-tab-panel")).toBeDefined();
  });

  it("should set role=tablist on hp-tab-list", async () => {
    const root = createTabs("tab1");
    await waitForUpdate(root);
    expect(root.querySelector("hp-tab-list")!.getAttribute("role")).toBe("tablist");
  });

  it("should have data-hp attributes for base.css", async () => {
    const root = createTabs("tab1");
    await waitForUpdate(root);
    expect(root.hasAttribute("data-hp-component")).toBe(true);
    expect(root.querySelector("hp-tab-list")!.hasAttribute("data-hp-tabs-list")).toBe(true);
    expect(root.querySelector("hp-tab")!.hasAttribute("data-hp-tabs-trigger")).toBe(true);
    expect(root.querySelector("hp-tab-panel")!.hasAttribute("data-hp-panel")).toBe(true);
  });

  it("should activate the default-value tab on init", async () => {
    const root = createTabs("tab2");
    await waitForUpdate(root);

    const tabs = root.querySelectorAll("hp-tab");
    const panels = root.querySelectorAll("hp-tab-panel");

    expect(tabs[1].getAttribute("aria-selected")).toBe("true");
    expect(tabs[1].getAttribute("data-state")).toBe("selected");

    expect(panels[1].getAttribute("data-state")).toBe("selected");
    expect(panels[1].getAttribute("aria-hidden")).toBe("false");

    expect(panels[0].getAttribute("data-state")).toBe("unselected");
    expect(panels[0].getAttribute("aria-hidden")).toBe("true");
  });

  it("should activate tab on click", async () => {
    const root = createTabs("tab1");
    await waitForUpdate(root);

    const tabs = root.querySelectorAll<HTMLElement>("hp-tab");
    const panels = root.querySelectorAll("hp-tab-panel");

    tabs[1].click();
    await waitForUpdate(root);

    expect(tabs[0].getAttribute("aria-selected")).toBe("false");
    expect(tabs[1].getAttribute("aria-selected")).toBe("true");

    expect(panels[0].getAttribute("data-state")).toBe("unselected");
    expect(panels[1].getAttribute("data-state")).toBe("selected");
  });

  it("should navigate with keyboard", async () => {
    const root = createTabs("tab1");
    await waitForUpdate(root);

    const tabList = root.querySelector("hp-tab-list")!;
    const tabs = root.querySelectorAll("hp-tab");

    tabList.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    await waitForUpdate(root);
    expect(tabs[1].getAttribute("aria-selected")).toBe("true");

    tabList.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
    await waitForUpdate(root);
    expect(tabs[0].getAttribute("aria-selected")).toBe("true");
  });

  describe("keyboard navigation with tabs that cannot be focused", () => {
    beforeEach(() => {
      // The one of happy-dom takes an element with `hidden` to be visible
      Object.assign(HTMLElement.prototype, {
        checkVisibility(this: HTMLElement, options?: CheckVisibilityOptions) {
          if (this.closest("[hidden]") || this.style.display === "none") return false;
          return !(options?.checkVisibilityCSS && this.style.visibility === "hidden");
        },
      });
    });
    afterEach(() => {
      Reflect.deleteProperty(HTMLElement.prototype, "checkVisibility");
    });

    /** Mounts tabs a, b and c, each with the given attributes, and focuses the selected one. */
    function mount(selected: string, attrs: { a?: string; b?: string; c?: string }) {
      const root = document.createElement("hp-tabs") as Tabs;
      root.setAttribute("value", selected);
      root.innerHTML = `
        <hp-tab-list>
          <hp-tab value="a" ${attrs.a ?? ""}>A</hp-tab>
          <hp-tab value="b" ${attrs.b ?? ""}>B</hp-tab>
          <hp-tab value="c" ${attrs.c ?? ""}>C</hp-tab>
        </hp-tab-list>
        <hp-tab-panel value="a">Panel A</hp-tab-panel>
        <hp-tab-panel value="b">Panel B</hp-tab-panel>
        <hp-tab-panel value="c">Panel C</hp-tab-panel>
      `;
      document.body.appendChild(root);
      const changes: string[] = [];
      root.addEventListener("hp-change", (e) => changes.push((e as CustomEvent).detail.value));
      const tab = (value: string) => root.querySelector<HTMLElement>(`hp-tab[value="${value}"]`)!;
      tab(selected).focus();
      const press = (key: string) =>
        document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
      return { root, changes, tab, press };
    }

    /** The selected tab, the focused tab and the only tab stop are the same tab. */
    function expectActive(root: Tabs, value: string) {
      const tab = root.querySelector<HTMLElement>(`hp-tab[value="${value}"]`)!;
      const panel = root.querySelector<HTMLElement>(`hp-tab-panel[value="${value}"]`)!;
      expect(root.value).toBe(value);
      expect(document.activeElement).toBe(tab);
      expect(tab.getAttribute("aria-selected")).toBe("true");
      expect(panel.getAttribute("data-state")).toBe("selected");
      expect(Array.from(root.querySelectorAll('hp-tab[tabindex="0"]'))).toEqual([tab]);
    }

    it.each([
      ["the hidden attribute", "hidden"],
      ["display: none", 'style="display: none"'],
      ["visibility: hidden", 'style="visibility: hidden"'],
    ])("ArrowRight skips a tab hidden with %s", (_name, attr) => {
      const { root, changes, press } = mount("a", { b: attr });
      press("ArrowRight");
      expectActive(root, "c");
      expect(changes).toEqual(["c"]);
    });

    it("ArrowLeft skips a hidden tab", () => {
      const { root, changes, press } = mount("c", { b: "hidden" });
      press("ArrowLeft");
      expectActive(root, "a");
      expect(changes).toEqual(["a"]);
    });

    it("ArrowLeft wraps to the last visible tab", () => {
      const { root, changes, press } = mount("a", { c: "hidden" });
      press("ArrowLeft");
      expectActive(root, "b");
      expect(changes).toEqual(["b"]);
    });

    it("ArrowRight wraps to the first visible tab", () => {
      const { root, changes, press } = mount("c", { a: "hidden" });
      press("ArrowRight");
      expectActive(root, "b");
      expect(changes).toEqual(["b"]);
    });

    it("End selects the last visible tab", () => {
      const { root, changes, press } = mount("a", { c: "hidden" });
      press("End");
      expectActive(root, "b");
      expect(changes).toEqual(["b"]);
    });

    it("Home selects the first visible tab", () => {
      const { root, changes, press } = mount("c", { a: "hidden" });
      press("Home");
      expectActive(root, "b");
      expect(changes).toEqual(["b"]);
    });

    it("keeps the selection when every other tab is hidden", () => {
      const { root, changes, press } = mount("a", { b: "hidden", c: "hidden" });
      for (const key of ["ArrowRight", "ArrowLeft", "Home", "End"]) press(key);
      expectActive(root, "a");
      expect(changes).toEqual([]);
    });

    it("selects a tab again once it is shown", () => {
      const { root, changes, tab, press } = mount("a", { b: "hidden" });
      tab("b").removeAttribute("hidden");
      press("ArrowRight");
      expectActive(root, "b");
      expect(changes).toEqual(["b"]);
    });

    it("still skips a disabled tab", () => {
      const { root, changes, press } = mount("a", { b: "disabled" });
      press("ArrowRight");
      expectActive(root, "c");
      expect(changes).toEqual(["c"]);
    });

    it("skips hidden and disabled tabs together", () => {
      const { root, changes, press } = mount("a", { b: "disabled", c: "hidden" });
      press("End");
      expectActive(root, "a");
      expect(changes).toEqual([]);
    });
  });

  it("should dispatch hp-change event", async () => {
    const root = createTabs("tab1");
    await waitForUpdate(root);

    let detail: any = null;
    root.addEventListener("hp-change", (e: any) => {
      detail = e.detail;
    });

    root.activateByValue("tab2");
    await waitForUpdate(root);
    expect(detail).toEqual({ value: "tab2" });
  });

  it("should not activate disabled tab on click and reflect aria-disabled", async () => {
    const root = createTabs("tab1");
    await waitForUpdate(root);

    const tabs = root.querySelectorAll<HTMLElement>("hp-tab");

    // Disable second tab
    tabs[1].setAttribute("disabled", "");
    await waitForUpdate(root);

    expect(tabs[1].getAttribute("aria-disabled")).toBe("true");

    // Try clicking disabled tab — should not change selection
    tabs[1].click();
    await waitForUpdate(root);
    expect(tabs[0].getAttribute("aria-selected")).toBe("true");
    expect(tabs[1].getAttribute("aria-selected")).toBe("false");
  });

  it("should react to root attribute changes (value)", async () => {
    const root = createTabs("tab1");
    await waitForUpdate(root);

    const tabs = root.querySelectorAll<HTMLElement>("hp-tab");
    const panels = root.querySelectorAll("hp-tab-panel");

    // Change via attribute only
    root.setAttribute("value", "tab3");
    await waitForUpdate(root);

    expect(tabs[2].getAttribute("aria-selected")).toBe("true");
    expect(panels[2].getAttribute("data-state")).toBe("selected");
    expect(panels[0].getAttribute("data-state")).toBe("unselected");
  });

  it("should link tab and panel via aria-controls and aria-labelledby", async () => {
    const root = createTabs("tab1");
    await waitForUpdate(root);

    const tab = root.querySelector('hp-tab[value="tab1"]') as HTMLElement | null;
    const panel = root.querySelector('hp-tab-panel[value="tab1"]') as HTMLElement | null;

    expect(tab?.id).toBeTruthy();
    expect(panel?.id).toBeTruthy();
    expect(tab?.getAttribute("aria-controls")).toBe(panel?.id);
    expect(panel?.getAttribute("aria-labelledby")).toBe(tab?.id);
  });

  it("should keep aria-controls/labelledby in sync when value changes", async () => {
    const root = createTabs("tab1");
    await waitForUpdate(root);

    root.setAttribute("value", "tab2");
    await waitForUpdate(root);

    const tab2 = root.querySelector('hp-tab[value="tab2"]') as HTMLElement | null;
    const panel2 = root.querySelector('hp-tab-panel[value="tab2"]') as HTMLElement | null;
    const tab1 = root.querySelector('hp-tab[value="tab1"]') as HTMLElement | null;
    const panel1 = root.querySelector('hp-tab-panel[value="tab1"]') as HTMLElement | null;

    // Active pair stays linked
    expect(tab2?.getAttribute("aria-controls")).toBe(panel2?.id);
    expect(panel2?.getAttribute("aria-labelledby")).toBe(tab2?.id);

    // Inactive pair also remains linked (relationship is independent of selection)
    expect(tab1?.getAttribute("aria-controls")).toBe(panel1?.id);
    expect(panel1?.getAttribute("aria-labelledby")).toBe(tab1?.id);
  });
});

describe("values assigned as properties", () => {
  function create<T extends HTMLElement>(tag: string, props: object = {}, ...children: Node[]) {
    const element = document.createElement(tag) as T;
    element.append(...children);
    return Object.assign(element, props);
  }

  function mount() {
    const tabs = ["a", "b"].map((value) => create<any>("hp-tab", { value }));
    const panels = ["a", "b"].map((value) => create<any>("hp-tab-panel", { value }));
    const list = create("hp-tab-list", {}, ...tabs);
    const root = create<any>("hp-tabs", { value: "a" }, list, ...panels);
    document.body.replaceChildren(root);
    return { root, tabs, panels };
  }
  const states = (elements: Iterable<HTMLElement>) =>
    Array.from(elements, (el) => el.getAttribute("data-state"));

  it("selects the matching tab and panel on connection", () => {
    const { tabs, panels } = mount();
    expect(states(tabs)).toEqual(["selected", "unselected"]);
    expect(states(panels)).toEqual(["selected", "unselected"]);
  });

  it("switches panels on click", () => {
    const { root, tabs, panels } = mount();
    tabs[1].click();
    expect(root.value).toBe("b");
    expect(states(panels)).toEqual(["unselected", "selected"]);
  });

  it("follows a tab and a panel that change their value", async () => {
    const { root, tabs, panels } = mount();
    await Promise.all([...tabs, ...panels].map((el) => el.updateComplete));
    tabs[1].value = "c";
    panels[1].value = "c";
    root.value = "c";
    expect(states(tabs)).toEqual(["unselected", "selected"]);
    expect(states(panels)).toEqual(["unselected", "selected"]);
    expect(tabs[1].getAttribute("aria-controls")).toBe(panels[1].id);
  });

  // Lit reflects the number as text, and the attribute then assigns that text.
  it.each([
    [0, 1],
    ["0", 1],
    [0, "1"],
  ])("selects with %j as the value of a tab and %j as the one of the other", async (a, b) => {
    const tabs = [a, b].map((value) => create<any>("hp-tab", { value }));
    const panels = [0, 1].map((value) => create<any>("hp-tab-panel", { value }));
    const root = create<any>(
      "hp-tabs",
      { value: 0 },
      create("hp-tab-list", {}, ...tabs),
      ...panels,
    );
    const values: unknown[] = [];
    root.addEventListener("hp-change", (e: CustomEvent) => values.push(e.detail.value));
    document.body.replaceChildren(root);
    const expectSelected = async (index: number) => {
      const expected = [0, 1].map((i) => (i === index ? "selected" : "unselected"));
      for (const moment of ["at once", "after the reflection"]) {
        expect([states(tabs), states(panels)], moment).toEqual([expected, expected]);
        await waitForUpdate(root);
      }
      expect(root.value).toBe(String(index));
    };
    await expectSelected(0);
    tabs[1].click();
    await expectSelected(1);
    root.value = 0;
    await expectSelected(0);
    root.activateByValue(1);
    await expectSelected(1);
    expect(values).toEqual(["1", "1"]);

    root.value = 0;
    document.body.append(root);
    await expectSelected(0);
    const copy = root.cloneNode(true);
    document.body.append(copy);
    await waitForUpdate(copy);
    expect(copy.value).toBe("0");
    expect(states(copy.querySelectorAll("hp-tab"))).toEqual(["selected", "unselected"]);
  });

  it("reflects the value but not the empty default", async () => {
    const { tabs } = mount();
    const empty = create<any>("hp-tab");
    document.body.append(empty);
    await Promise.all([tabs[0].updateComplete, empty.updateComplete]);
    expect(tabs[0].getAttribute("value")).toBe("a");
    expect(empty.hasAttribute("value")).toBe(false);
  });
});

describe("references between a tab and its panel", () => {
  const TABS3 = `
    <hp-tab-list>
      <hp-tab value="a">A</hp-tab>
      <hp-tab value="b">B</hp-tab>
      <hp-tab value="c">C</hp-tab>
    </hp-tab-list>
    <hp-tab-panel value="a">Panel A</hp-tab-panel>
    <hp-tab-panel value="b">Panel B</hp-tab-panel>
    <hp-tab-panel value="c">Panel C</hp-tab-panel>
  `;

  function mount(html = TABS3, selected = "a") {
    const root = document.createElement("hp-tabs") as Tabs;
    root.setAttribute("value", selected);
    root.innerHTML = html;
    document.body.append(root);
    return root;
  }

  function create(tag: "hp-tab" | "hp-tab-panel", value: string, id?: string) {
    const element = document.createElement(tag);
    element.setAttribute("value", value);
    if (id) element.id = id;
    return element;
  }

  const own = (root: HTMLElement, selector: string) =>
    Array.from(root.querySelectorAll<HTMLElement>(selector)).filter(
      (el) => el.closest("hp-tabs") === root,
    );
  const tab = (root: HTMLElement, value: string) =>
    own(root, "hp-tab").find((el) => el.getAttribute("value") === value)!;
  const panel = (root: HTMLElement, value: string) =>
    own(root, "hp-tab-panel").find((el) => el.getAttribute("value") === value)!;

  /**
   * The reference names that element and no other. It is read like a browser does, as a
   * list of ids, and the element is compared by identity: `toEqual` accepts a look-alike.
   */
  function expectTarget(
    el: HTMLElement,
    attr: "aria-controls" | "aria-labelledby",
    expected: HTMLElement,
  ) {
    const ids = el.getAttribute(attr)?.split(/\s+/).filter(Boolean) ?? [];
    expect(ids).toHaveLength(1);
    expect(document.getElementById(ids[0])).toBe(expected);
    expect(document.querySelectorAll(`[id="${ids[0]}"]`)).toHaveLength(1);
  }

  /** The tab and the panel name each other, with ids that only they have. */
  function expectPair(tabEl: HTMLElement, panelEl: HTMLElement) {
    expectTarget(tabEl, "aria-controls", panelEl);
    expectTarget(panelEl, "aria-labelledby", tabEl);
  }

  function expectAllPairs(root: HTMLElement, values: string[]) {
    for (const value of values) expectPair(tab(root, value), panel(root, value));
  }

  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("links every tab and panel that have no id", () => {
    const root = mount();
    expectAllPairs(root, ["a", "b", "c"]);
  });

  it("names the id that the author gave to the panel", () => {
    const root = mount(`
      <hp-tab-list><hp-tab value="a">A</hp-tab></hp-tab-list>
      <hp-tab-panel value="a" id="mine">Content</hp-tab-panel>
    `);
    expect(panel(root, "a").id).toBe("mine");
    expect(tab(root, "a").getAttribute("aria-controls")).toBe("mine");
    expectPair(tab(root, "a"), panel(root, "a"));
  });

  it("names the id that the author gave to the tab", () => {
    const root = mount(`
      <hp-tab-list><hp-tab value="a" id="my-tab">A</hp-tab></hp-tab-list>
      <hp-tab-panel value="a">Content</hp-tab-panel>
    `);
    expect(tab(root, "a").id).toBe("my-tab");
    expect(panel(root, "a").getAttribute("aria-labelledby")).toBe("my-tab");
    expectPair(tab(root, "a"), panel(root, "a"));
  });

  it("keeps the ids of the author when tabs are activated", async () => {
    const root = mount(`
      <hp-tab-list>
        <hp-tab value="a" id="tab-a">A</hp-tab>
        <hp-tab value="b">B</hp-tab>
      </hp-tab-list>
      <hp-tab-panel value="a">Panel A</hp-tab-panel>
      <hp-tab-panel value="b" id="panel-b">Panel B</hp-tab-panel>
    `);
    await waitForUpdate(root);
    tab(root, "b").click();
    root.value = "a";
    root.setAttribute("value", "b");
    await waitForUpdate(root);

    expect(tab(root, "a").id).toBe("tab-a");
    expect(panel(root, "b").id).toBe("panel-b");
    expectAllPairs(root, ["a", "b"]);
  });

  it("keeps a generated id for as long as the element has no other", () => {
    const root = mount();
    const before = [tab(root, "b").id, panel(root, "b").id];
    tab(root, "b").click();
    root.value = "c";
    expect([tab(root, "b").id, panel(root, "b").id]).toEqual(before);
  });

  it("leaves a tab without a panel with no aria-controls", () => {
    const root = mount(`
      <hp-tab-list><hp-tab value="a">A</hp-tab><hp-tab value="lonely">Lonely</hp-tab></hp-tab-list>
      <hp-tab-panel value="a">Panel A</hp-tab-panel>
    `);
    expect(tab(root, "lonely").hasAttribute("aria-controls")).toBe(false);
    expectPair(tab(root, "a"), panel(root, "a"));
  });

  it("leaves a panel without a tab with no aria-labelledby", () => {
    const root = mount(`
      <hp-tab-list><hp-tab value="a">A</hp-tab></hp-tab-list>
      <hp-tab-panel value="a">Panel A</hp-tab-panel>
      <hp-tab-panel value="orphan">Orphan</hp-tab-panel>
    `);
    expect(panel(root, "orphan").hasAttribute("aria-labelledby")).toBe(false);
    expectPair(tab(root, "a"), panel(root, "a"));
  });

  it("does not link a tab and a panel that have no value", () => {
    const root = mount(`
      <hp-tab-list><hp-tab>A</hp-tab></hp-tab-list>
      <hp-tab-panel>Panel</hp-tab-panel>
    `);
    expect(root.querySelector("hp-tab")!.hasAttribute("aria-controls")).toBe(false);
    expect(root.querySelector("hp-tab-panel")!.hasAttribute("aria-labelledby")).toBe(false);
  });

  it("keeps a reference of the author on a part that has no partner", () => {
    const root = mount(`
      <hp-tab-list><hp-tab value="a" aria-controls="region">A</hp-tab></hp-tab-list>
      <hp-tab-panel value="b" aria-labelledby="heading">Panel</hp-tab-panel>
    `);
    root.value = "b";
    expect(tab(root, "a").getAttribute("aria-controls")).toBe("region");
    expect(panel(root, "b").getAttribute("aria-labelledby")).toBe("heading");
  });

  it("gives an id to a tab and a panel that have no partner", () => {
    const root = mount(`
      <hp-tab-list><hp-tab value="lonely">Lonely</hp-tab><hp-tab value="own" id="mine">Own</hp-tab></hp-tab-list>
      <hp-tab-panel value="orphan">Orphan</hp-tab-panel>
    `);
    expect(tab(root, "lonely").id).toBeTruthy();
    expect(panel(root, "orphan").id).toBeTruthy();
    expect(panel(root, "orphan").id).not.toBe(tab(root, "lonely").id);
    expect(tab(root, "own").id).toBe("mine");
  });

  describe("with a reference that the author wrote", () => {
    it("replaces it while the part has a partner", () => {
      const root = mount(`
        <hp-tab-list><hp-tab value="a" aria-controls="region">A</hp-tab></hp-tab-list>
        <hp-tab-panel value="a" aria-labelledby="heading">Panel</hp-tab-panel>
      `);
      expectPair(tab(root, "a"), panel(root, "a"));
    });

    it("replaces it when a partner arrives, and does not restore it when the partner leaves", () => {
      const root = mount(
        `<hp-tab-list><hp-tab value="a" aria-controls="region">A</hp-tab></hp-tab-list>`,
      );
      expect(tab(root, "a").getAttribute("aria-controls")).toBe("region");

      root.append(create("hp-tab-panel", "a"));
      expectPair(tab(root, "a"), panel(root, "a"));

      panel(root, "a").remove();
      expect(tab(root, "a").hasAttribute("aria-controls")).toBe(false);
    });

    it("keeps one written after connection on a part that has no partner", () => {
      const root = mount(`
        <hp-tab-list><hp-tab value="a">A</hp-tab><hp-tab value="b">B</hp-tab></hp-tab-list>
        <hp-tab-panel value="c">Panel C</hp-tab-panel>
      `);
      tab(root, "a").setAttribute("aria-controls", "region");
      panel(root, "c").setAttribute("aria-labelledby", "heading");

      tab(root, "b").click();
      root.querySelector("hp-tab-list")!.append(create("hp-tab", "d"));
      expect(tab(root, "a").getAttribute("aria-controls")).toBe("region");
      expect(panel(root, "c").getAttribute("aria-labelledby")).toBe("heading");
    });

    it("replaces one written after connection on a part that has a partner", () => {
      const root = mount();
      tab(root, "a").setAttribute("aria-controls", "region");
      panel(root, "a").setAttribute("aria-labelledby", "heading");

      tab(root, "b").click();
      expectAllPairs(root, ["a", "b", "c"]);
    });
  });

  describe("with ids that were copied from another element", () => {
    const AB = `
      <hp-tab-list><hp-tab value="a">A</hp-tab><hp-tab value="b">B</hp-tab></hp-tab-list>
      <hp-tab-panel value="a">Panel A</hp-tab-panel>
      <hp-tab-panel value="b">Panel B</hp-tab-panel>
    `;
    const ids = (root: HTMLElement) =>
      [...own(root, "hp-tab"), ...own(root, "hp-tab-panel")].map((el) => el.id);

    it("gives its own id to each part of a pair cloned in the same root", () => {
      const root = mount(AB);
      const original = ids(root);
      const clonedTab = tab(root, "b").cloneNode(true) as HTMLElement;
      const clonedPanel = panel(root, "b").cloneNode(true) as HTMLElement;
      clonedTab.setAttribute("value", "c");
      clonedPanel.setAttribute("value", "c");
      root.querySelector("hp-tab-list")!.append(clonedTab);
      root.append(clonedPanel);

      expectAllPairs(root, ["a", "b", "c"]);
      expectPair(clonedTab, clonedPanel);
      expect(new Set(ids(root)).size).toBe(6);
      expect([
        tab(root, "a").id,
        tab(root, "b").id,
        panel(root, "a").id,
        panel(root, "b").id,
      ]).toEqual(original);

      clonedTab.click();
      expectAllPairs(root, ["a", "b", "c"]);
      expect(clonedPanel.getAttribute("data-state")).toBe("selected");
    });

    it("links a cloned root to its own panels", async () => {
      const root = mount(AB);
      const original = ids(root);
      const clone = root.cloneNode(true) as Tabs;
      document.body.append(clone);
      await waitForUpdate(clone);

      expectAllPairs(root, ["a", "b"]);
      expectAllPairs(clone, ["a", "b"]);
      expect(ids(root)).toEqual(original);
      expect(new Set([...ids(root), ...ids(clone)]).size).toBe(8);
    });

    it("links a root copied with outerHTML to its own panels", async () => {
      const root = mount(AB);
      const original = ids(root);
      document.body.insertAdjacentHTML("beforeend", root.outerHTML);
      const copy = document.body.lastElementChild as Tabs;
      await waitForUpdate(copy);

      expectAllPairs(root, ["a", "b"]);
      expectAllPairs(copy, ["a", "b"]);
      expect(ids(root)).toEqual(original);
      expect(new Set([...ids(root), ...ids(copy)]).size).toBe(8);
    });

    it("removes the copied reference of a cloned part that has no partner", () => {
      const root = mount(AB);
      const clonedTab = tab(root, "b").cloneNode(true) as HTMLElement;
      const clonedPanel = panel(root, "b").cloneNode(true) as HTMLElement;
      clonedTab.setAttribute("value", "lonely");
      clonedPanel.setAttribute("value", "orphan");
      root.querySelector("hp-tab-list")!.append(clonedTab);
      root.append(clonedPanel);

      expect(clonedTab.hasAttribute("aria-controls")).toBe(false);
      expect(clonedPanel.hasAttribute("aria-labelledby")).toBe(false);
      expect(new Set(ids(root)).size).toBe(6);
      expectAllPairs(root, ["a", "b"]);

      tab(root, "a").click();
      expect(clonedTab.hasAttribute("aria-controls")).toBe(false);
    });

    it("keeps an id of the author that only starts like a generated one", () => {
      const root = mount(`
        <hp-tab-list><hp-tab value="a" id="hp-settings">A</hp-tab></hp-tab-list>
        <hp-tab-panel value="a" id="hp-12345678-panel">Panel</hp-tab-panel>
      `);
      expect(tab(root, "a").id).toBe("hp-settings");
      expect(panel(root, "a").id).toBe("hp-12345678-panel");
      expectPair(tab(root, "a"), panel(root, "a"));
    });
  });

  describe("when an id changes after connection", () => {
    it("follows an id set on the panel", () => {
      const root = mount();
      panel(root, "a").id = "later";
      expect(tab(root, "a").getAttribute("aria-controls")).toBe("later");
      expectAllPairs(root, ["a", "b", "c"]);
    });

    it("follows an id set on the tab", () => {
      const root = mount();
      tab(root, "a").setAttribute("id", "later");
      expect(panel(root, "a").getAttribute("aria-labelledby")).toBe("later");
      expectAllPairs(root, ["a", "b", "c"]);
    });

    it("follows an id of the author that changes", () => {
      const root = mount(`
        <hp-tab-list><hp-tab value="a" id="tab-1">A</hp-tab></hp-tab-list>
        <hp-tab-panel value="a" id="panel-1">Content</hp-tab-panel>
      `);
      tab(root, "a").id = "tab-2";
      panel(root, "a").id = "panel-2";
      expect(tab(root, "a").getAttribute("aria-controls")).toBe("panel-2");
      expect(panel(root, "a").getAttribute("aria-labelledby")).toBe("tab-2");
    });

    it("gives an id back to a part that loses the one of the author", () => {
      const root = mount(`
        <hp-tab-list><hp-tab value="a" id="tab-1">A</hp-tab></hp-tab-list>
        <hp-tab-panel value="a" id="panel-1">Content</hp-tab-panel>
      `);
      tab(root, "a").removeAttribute("id");
      panel(root, "a").removeAttribute("id");
      expect(tab(root, "a").id).toBeTruthy();
      expect(panel(root, "a").id).toBeTruthy();
      expectPair(tab(root, "a"), panel(root, "a"));
    });
  });

  describe("when tabs and panels change after connection", () => {
    it("links a panel that is added later", () => {
      const root = mount(`<hp-tab-list><hp-tab value="a">A</hp-tab></hp-tab-list>`);
      expect(tab(root, "a").hasAttribute("aria-controls")).toBe(false);

      root.append(create("hp-tab-panel", "a", "added"));
      expect(tab(root, "a").getAttribute("aria-controls")).toBe("added");
      expectPair(tab(root, "a"), panel(root, "a"));
      expect(panel(root, "a").getAttribute("data-state")).toBe("selected");
    });

    it("links a tab that is added later", () => {
      const root = mount();
      root.querySelector("hp-tab-list")!.append(create("hp-tab", "d"));
      expect(tab(root, "d").hasAttribute("aria-controls")).toBe(false);
      expect(tab(root, "d").getAttribute("aria-selected")).toBe("false");

      root.append(create("hp-tab-panel", "d"));
      expectAllPairs(root, ["a", "b", "c", "d"]);
      expect(panel(root, "d").getAttribute("data-state")).toBe("unselected");
    });

    it("removes aria-controls when the panel is removed", () => {
      const root = mount();
      panel(root, "b").remove();
      expect(tab(root, "b").hasAttribute("aria-controls")).toBe(false);
      expectAllPairs(root, ["a", "c"]);
    });

    it("removes aria-labelledby when the tab is removed", () => {
      const root = mount();
      tab(root, "b").remove();
      expect(panel(root, "b").hasAttribute("aria-labelledby")).toBe(false);
      expectAllPairs(root, ["a", "c"]);
    });

    it("links again a panel that comes back", () => {
      const root = mount();
      const removed = panel(root, "b");
      removed.remove();
      root.append(removed);
      expectAllPairs(root, ["a", "b", "c"]);
    });

    it("keeps the pairs when tabs and panels are reordered", () => {
      const root = mount();
      const list = root.querySelector("hp-tab-list")!;
      list.prepend(tab(root, "c"));
      root.append(panel(root, "a"));
      list.append(tab(root, "a"));
      expectAllPairs(root, ["a", "b", "c"]);
    });

    it("follows a tab and a panel that change their value", async () => {
      const root = mount();
      await waitForUpdate(root);
      const tabC = tab(root, "c") as HTMLElement & { value: string };
      const panelC = panel(root, "c") as HTMLElement & { value: string };

      tabC.value = "z";
      expect(tabC.hasAttribute("aria-controls")).toBe(false);
      expect(panelC.hasAttribute("aria-labelledby")).toBe(false);

      panelC.value = "z";
      expectPair(tabC, panelC);
      expectAllPairs(root, ["a", "b"]);
    });

    it("links a tab and a panel that get their value right after they are added", () => {
      const root = mount(
        `
        <hp-tab-list><hp-tab value="a">A</hp-tab></hp-tab-list>
        <hp-tab-panel value="a">Panel A</hp-tab-panel>
      `,
        "c",
      );
      const newTab = document.createElement("hp-tab") as HTMLElement & { value: string };
      const newPanel = document.createElement("hp-tab-panel") as HTMLElement & { value: string };
      root.querySelector("hp-tab-list")!.append(newTab);
      root.append(newPanel);
      newTab.value = "c";
      newPanel.value = "c";

      expectPair(newTab, newPanel);
      expect(newTab.getAttribute("aria-selected")).toBe("true");
      expect(newTab.getAttribute("tabindex")).toBe("0");
      expect(newPanel.getAttribute("data-state")).toBe("selected");
      expect(newPanel.getAttribute("aria-hidden")).toBe("false");
    });

    it("links a part to the root it is moved to", () => {
      const first = mount();
      const second = mount(`<hp-tab-list><hp-tab value="b">Other B</hp-tab></hp-tab-list>`, "b");
      const moved = panel(first, "b");

      second.append(moved);
      expect(tab(first, "b").hasAttribute("aria-controls")).toBe(false);
      expectPair(tab(second, "b"), moved);
      expect(moved.getAttribute("data-state")).toBe("selected");

      second.append(panel(first, "c"));
      expect(panel(second, "c").hasAttribute("aria-labelledby")).toBe(false);
      expect(tab(first, "c").hasAttribute("aria-controls")).toBe(false);
    });
  });

  describe("how often the root syncs", () => {
    // Every sync writes on every tab and panel, so one for each part that connects makes
    // the cost of building a root grow with the square of its size.
    function spyOnSync(root: Tabs) {
      return vi.spyOn(root as unknown as { _sync(): void }, "_sync");
    }

    it("does not sync for each tab and panel that it connects with", () => {
      const values = Array.from({ length: 20 }, (_, i) => `v${i}`);
      const root = document.createElement("hp-tabs") as Tabs;
      root.setAttribute("value", "v7");
      root.innerHTML = `
        <hp-tab-list>${values.map((v) => `<hp-tab value="${v}">${v}</hp-tab>`).join("")}</hp-tab-list>
        ${values.map((v) => `<hp-tab-panel value="${v}">${v}</hp-tab-panel>`).join("")}
      `;
      const sync = spyOnSync(root);
      document.body.append(root);

      // A browser connects the root first, and it syncs once. happy-dom connects the parts
      // first, so the first of them makes the root sync before it does so itself.
      expect(sync.mock.calls.length).toBeLessThanOrEqual(2);
      expectAllPairs(root, values);
      expect(panel(root, "v7").getAttribute("data-state")).toBe("selected");
    });

    // happy-dom does not upgrade an element that is already on the page as a browser does.
    // So these helpers take a connected part back to where its upgrade starts: on the page
    // with its attributes, with no reaction run yet and its value still the default. Then
    // they run the reactions as a browser does: the attributes in the order of the markup,
    // and the connection last.
    type Part = HTMLElement & {
      value: string;
      connectedCallback(): void;
      disconnectedCallback(): void;
      attributeChangedCallback(name: string, old: string | null, value: string | null): void;
    };

    function beforeUpgrade(parts: Part[]) {
      for (const part of parts) part.disconnectedCallback();
      for (const part of parts) part.value = "";
    }

    function upgrade(el: Part, order: string[]) {
      for (const name of order) el.attributeChangedCallback(name, null, el.getAttribute(name));
      el.connectedCallback();
    }

    it.each([
      ["before", ["id", "value"]],
      ["after", ["value", "id"]],
    ])(
      "does not sync or unlink for a part that is upgraded with its id %s its value",
      async (_position, order) => {
        const root = mount(
          `
          <hp-tab-list>
            <hp-tab id="t0" value="v0">V0</hp-tab>
            <hp-tab id="t1" value="v1">V1</hp-tab>
          </hp-tab-list>
          <hp-tab-panel id="p0" value="v0">Panel 0</hp-tab-panel>
          <hp-tab-panel id="p1" value="v1">Panel 1</hp-tab-panel>
        `,
          "v1",
        );
        await waitForUpdate(root);
        const tabs = own(root, "hp-tab") as Part[];
        const panels = own(root, "hp-tab-panel") as Part[];
        beforeUpgrade([...tabs, ...panels]);

        // The root is upgraded first, and has linked the parts from their attributes.
        expectPair(tabs[0], panels[0]);
        expectPair(tabs[1], panels[1]);

        const sync = spyOnSync(root);
        const references = new MutationObserver(() => {});
        references.observe(root, {
          subtree: true,
          attributeFilter: ["aria-controls", "aria-labelledby"],
        });
        for (const part of [...tabs, ...panels]) upgrade(part, order);

        expect(sync).not.toHaveBeenCalled();
        expect(references.takeRecords()).toHaveLength(0);
        references.disconnect();
        expect(tabs.map((el) => el.id)).toEqual(["t0", "t1"]);
        expect(tabs.map((el) => el.value)).toEqual(["v0", "v1"]);
        expect(tabs.map((el) => el.getAttribute("aria-selected"))).toEqual(["false", "true"]);
        expect(panels.map((el) => el.getAttribute("data-state"))).toEqual([
          "unselected",
          "selected",
        ]);
        expectPair(tabs[0], panels[0]);
        expectPair(tabs[1], panels[1]);

        // Once it is connected, a part reports again.
        tabs[0].value = "v9";
        expect(sync).toHaveBeenCalledTimes(1);
        expect(tabs[0].hasAttribute("aria-controls")).toBe(false);
        expect(panels[0].hasAttribute("aria-labelledby")).toBe(false);
      },
    );

    it("does not sync when a part reports what the root already has", async () => {
      const root = mount();
      await waitForUpdate(root);
      const sync = spyOnSync(root);

      (tab(root, "a") as HTMLElement & { value: string }).value = "a";
      tab(root, "a").id = tab(root, "a").id;
      expect(sync).not.toHaveBeenCalled();

      (tab(root, "a") as HTMLElement & { value: string }).value = "z";
      expect(sync).toHaveBeenCalledTimes(1);
      expect(tab(root, "a").hasAttribute("aria-controls")).toBe(false);
    });
  });

  it("gives different ids to two tabs with the same value", () => {
    const root = mount(`
      <hp-tab-list><hp-tab value="a">A</hp-tab><hp-tab value="a">A again</hp-tab></hp-tab-list>
      <hp-tab-panel value="a">Panel A</hp-tab-panel>
    `);
    const [first, second] = own(root, "hp-tab");
    expectTarget(first, "aria-controls", panel(root, "a"));
    expectTarget(second, "aria-controls", panel(root, "a"));
    expectTarget(panel(root, "a"), "aria-labelledby", first);
    expect(second.id).toBeTruthy();
    expect(second.id).not.toBe(first.id);
  });

  it("links a tab and a panel whose value has a space", () => {
    const root = mount(
      `
      <hp-tab-list><hp-tab value="my account">Account</hp-tab></hp-tab-list>
      <hp-tab-panel value="my account">Panel</hp-tab-panel>
    `,
      "my account",
    );
    expectPair(tab(root, "my account"), panel(root, "my account"));
  });

  it("keeps two roots with the same values apart", () => {
    const first = mount();
    const second = mount(TABS3, "b");
    expectAllPairs(first, ["a", "b", "c"]);
    expectAllPairs(second, ["a", "b", "c"]);

    tab(second, "c").click();
    expectAllPairs(first, ["a", "b", "c"]);
    expectAllPairs(second, ["a", "b", "c"]);
    expect(first.value).toBe("a");
  });

  describe("with tabs nested in a panel", () => {
    function mountNested() {
      const outer = mount(`
        <hp-tab-list><hp-tab value="a">Outer A</hp-tab><hp-tab value="b">Outer B</hp-tab></hp-tab-list>
        <hp-tab-panel value="a">
          <hp-tabs value="b">
            <hp-tab-list>
              <hp-tab value="a">Inner A</hp-tab>
              <hp-tab value="b">Inner B</hp-tab>
              <hp-tab value="inner-only">Inner only</hp-tab>
            </hp-tab-list>
            <hp-tab-panel value="a">Inner panel A</hp-tab-panel>
            <hp-tab-panel value="b">Inner panel B</hp-tab-panel>
            <hp-tab-panel value="inner-only">Inner only panel</hp-tab-panel>
          </hp-tabs>
        </hp-tab-panel>
        <hp-tab-panel value="b">Outer panel B</hp-tab-panel>
        <hp-tab-panel value="inner-only">Outer panel with no tab</hp-tab-panel>
      `);
      const inner = outer.querySelector<Tabs>("hp-tabs")!;
      return { outer, inner };
    }
    const states = (root: HTMLElement, selector: string) =>
      own(root, selector).map((el) => el.getAttribute("data-state"));

    it("links each tab to the panel of its own root", async () => {
      const { outer, inner } = mountNested();
      await waitForUpdate(outer);
      expectAllPairs(outer, ["a", "b"]);
      expectAllPairs(inner, ["a", "b", "inner-only"]);
      expect(panel(outer, "inner-only").hasAttribute("aria-labelledby")).toBe(false);
    });

    it("keeps the pairs and the selection of each root when the other changes", async () => {
      const { outer, inner } = mountNested();
      await waitForUpdate(outer);

      tab(outer, "b").click();
      await waitForUpdate(outer);
      expect(inner.value).toBe("b");
      expect(states(outer, "hp-tab")).toEqual(["unselected", "selected"]);

      tab(inner, "inner-only").click();
      await waitForUpdate(outer);
      expect(outer.value).toBe("b");
      expect(states(outer, "hp-tab-panel")).toEqual(["unselected", "selected", "unselected"]);
      expect(states(inner, "hp-tab")).toEqual(["unselected", "unselected", "selected"]);

      outer.value = "a";
      await waitForUpdate(outer);
      expect(states(outer, "hp-tab")).toEqual(["selected", "unselected"]);
      expect(states(inner, "hp-tab")).toEqual(["unselected", "unselected", "selected"]);
      expect(states(inner, "hp-tab-panel")).toEqual(["unselected", "unselected", "selected"]);
      expect(own(inner, "hp-tab").map((el) => el.getAttribute("tabindex"))).toEqual([
        "-1",
        "-1",
        "0",
      ]);

      expectAllPairs(outer, ["a", "b"]);
      expectAllPairs(inner, ["a", "b", "inner-only"]);
    });

    it("selects its own first tab when it has no value", () => {
      const outer = document.createElement("hp-tabs") as Tabs;
      outer.innerHTML = `
        <hp-tab-panel value="x">
          <hp-tabs value="inner"><hp-tab-list><hp-tab value="inner">Inner</hp-tab></hp-tab-list></hp-tabs>
        </hp-tab-panel>
        <hp-tab-list><hp-tab value="x">X</hp-tab></hp-tab-list>
      `;
      document.body.append(outer);
      expect(outer.value).toBe("x");
    });
  });
});

describe("with no value", () => {
  type Assigned = Tabs & Record<string, unknown>;

  function mount(attributes: string, a = "", b = "") {
    document.body.innerHTML = `
      <hp-tabs ${attributes}>
        <hp-tab-list><hp-tab value="a" ${a}>A</hp-tab><hp-tab value="b" ${b}>B</hp-tab></hp-tab-list>
        <hp-tab-panel value="a">Panel A</hp-tab-panel><hp-tab-panel value="b">Panel B</hp-tab-panel>
      </hp-tabs>`;
    const root = document.querySelector("hp-tabs") as Assigned;
    const changes = vi.fn();
    root.addEventListener("hp-change", changes);
    return { root, changes };
  }
  const tab = (value: string) => document.querySelector(`hp-tab[value="${value}"]`) as TabTrigger;
  const values = (selector: string) =>
    Array.from(document.querySelectorAll(selector)).map((el) => el.getAttribute("value"));

  /** The value, the tab, the tab stop and the panel agree. */
  function expectSelected(root: Tabs, value: string | null) {
    const expected = value === null ? [] : [value];
    expect(root.value).toBe(value ?? "");
    expect(values('hp-tab[aria-selected="true"]')).toEqual(expected);
    expect(values('hp-tab[tabindex="0"]')).toEqual(expected);
    expect(values('hp-tab-panel[data-state="selected"]')).toEqual(expected);
  }

  beforeEach(() => document.body.replaceChildren());
  afterEach(() => document.body.replaceChildren());

  it.each<[string, (root: Assigned) => void]>([
    ["null", (root) => Object.assign(root, { value: null })],
    ["undefined", (root) => Object.assign(root, { value: undefined })],
    ["an empty text", (root) => Object.assign(root, { value: "" })],
    ["the removal of the attribute", (root) => root.removeAttribute("value")],
    [
      "what Vue does",
      (root) => {
        root.value = "";
        root.removeAttribute("value");
      },
    ],
  ])("selects the first enabled tab after %s, with no event", async (_, clear) => {
    for (const disabled of ["", "disabled"]) {
      const { root, changes } = mount('value="c"', disabled);
      document
        .querySelector("hp-tab-list")!
        .insertAdjacentHTML("beforeend", '<hp-tab value="c">C</hp-tab>');
      await waitForUpdate(root);
      expect(root.value).toBe("c");
      clear(root);
      expectSelected(root, disabled ? "b" : "a");
      await waitForUpdate(root);
      expectSelected(root, disabled ? "b" : "a");
      expect(changes).not.toHaveBeenCalled();
    }
  });

  it.each(["", 'value=""'])(
    "selects the first enabled tab on connection with <hp-tabs %s>",
    (at) => {
      expectSelected(mount(at).root, "a");
      expectSelected(mount(at, "disabled").root, "b");
    },
  );

  it("sees a tab that is disabled by its property", () => {
    const tabs = ["a", "b"].map((value) =>
      Object.assign(document.createElement("hp-tab"), { value, disabled: value === "a" }),
    );
    const root = document.createElement("hp-tabs") as Tabs;
    root.append(...tabs);
    document.body.append(root);
    expect(root.value).toBe("b");
  });

  it("selects nothing while every tab is disabled, and then the first one that is not", async () => {
    const { root, changes } = mount("", "disabled", "disabled");
    expectSelected(root, null);
    await waitForUpdate(root);
    tab("b").disabled = false;
    expectSelected(root, "b");
    await waitForUpdate(root);
    tab("a").disabled = false;
    expectSelected(root, "b");
    expect(changes).not.toHaveBeenCalled();
  });

  it("selects the first enabled tab of the ones that arrive after the root", async () => {
    document.body.innerHTML =
      '<hp-tabs><hp-tab-list></hp-tab-list><hp-tab-panel value="b">B</hp-tab-panel></hp-tabs>';
    const root = document.querySelector("hp-tabs") as Tabs;
    await waitForUpdate(root);
    document.querySelector("hp-tab-list")!.innerHTML =
      '<hp-tab value="a" disabled>A</hp-tab><hp-tab value="b">B</hp-tab><hp-tab value="c">C</hp-tab>';
    expectSelected(root, "b");
    await waitForUpdate(root);
    expect(root.getAttribute("value")).toBe("b");
  });

  describe("while the task that chose the tab has not ended", () => {
    /** Two empty tabs on a connected root: the first one is chosen with no value. */
    function build() {
      document.body.innerHTML = `
        <hp-tabs>
          <hp-tab-list></hp-tab-list>
          <hp-tab-panel value="a">A</hp-tab-panel><hp-tab-panel value="b">B</hp-tab-panel>
        </hp-tabs>`;
      const root = document.querySelector("hp-tabs") as Tabs;
      const changes = vi.fn();
      root.addEventListener("hp-change", changes);
      const tabs = ["a", "b"].map(() => document.createElement("hp-tab") as TabTrigger);
      root.querySelector("hp-tab-list")!.append(...tabs);
      return { root, tabs, changes };
    }

    it("follows the tabs that the page is still filling in", async () => {
      const { root, tabs, changes } = build();
      tabs[0].value = "a";
      tabs[0].disabled = true;
      tabs[1].value = "b";
      for (const wait of [true, false]) {
        expect(root.value).toBe("b");
        expect(tabs.map((each) => each.getAttribute("aria-selected"))).toEqual(["false", "true"]);
        expect(values('hp-tab-panel[data-state="selected"]')).toEqual(["b"]);
        if (wait) await waitForUpdate(root);
      }
      expect(root.getAttribute("value")).toBe("b");
      expect(changes).not.toHaveBeenCalled();
    });

    it.each<[string, (root: Tabs, tab: TabTrigger) => void]>([
      ["the page", (root) => (root.value = "a")],
      ["an attribute", (root) => root.setAttribute("value", "a")],
      ["the user", (_, first) => first.click()],
    ])("does not replace a value of %s", (_, select) => {
      const { root, tabs } = build();
      tabs[0].value = "a";
      tabs[1].value = "b";
      select(root, tabs[0]);
      tabs[0].disabled = true;
      expect(root.value).toBe("a");
    });

    it("ends with the task", async () => {
      const { root, tabs } = build();
      tabs[0].value = "a";
      tabs[1].value = "b";
      await waitForUpdate(root);
      tabs[0].disabled = true;
      expect(root.value).toBe("a");
    });
  });

  it("does not sync for a change of disabled when it has a value", async () => {
    const { root } = mount("");
    await waitForUpdate(root);
    const sync = vi.spyOn(root as unknown as { _sync(): void }, "_sync");
    tab("a").disabled = true;
    tab("b").disabled = true;
    tab("b").disabled = false;
    expect(sync).not.toHaveBeenCalled();
    expect(tab("a").getAttribute("aria-disabled")).toBe("true");
  });

  it("keeps a value that matches no tab, and selects its tab when it arrives", () => {
    const { root } = mount('value="late"');
    expect(root.value).toBe("late");
    expect(values('[aria-selected="true"], [data-state="selected"]')).toEqual([]);
    document
      .querySelector("hp-tab-list")!
      .insertAdjacentHTML("beforeend", '<hp-tab value="late">Late</hp-tab>');
    expect(values('hp-tab[aria-selected="true"]')).toEqual(["late"]);
  });

  it("keeps the selected tab when another one before it arrives or is enabled", async () => {
    const { root } = mount("", "disabled");
    await waitForUpdate(root);
    tab("a").disabled = false;
    document
      .querySelector("hp-tab-list")!
      .insertAdjacentHTML("afterbegin", '<hp-tab value="z">Z</hp-tab>');
    expectSelected(root, "b");
  });
});
