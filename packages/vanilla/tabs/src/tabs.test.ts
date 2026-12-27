import { describe, it, expect, beforeEach, afterEach } from "vitest";
import "./index.js"; // triggers @customElement decorator registration
import type { Tabs } from "./tabs.js";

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
      // Not implemented by happy-dom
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
  const states = (elements: HTMLElement[]) => elements.map((el) => el.getAttribute("data-state"));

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

  it("reflects the value but not the empty default", async () => {
    const { tabs } = mount();
    const empty = create<any>("hp-tab");
    document.body.append(empty);
    await Promise.all([tabs[0].updateComplete, empty.updateComplete]);
    expect(tabs[0].getAttribute("value")).toBe("a");
    expect(empty.hasAttribute("value")).toBe(false);
  });
});
