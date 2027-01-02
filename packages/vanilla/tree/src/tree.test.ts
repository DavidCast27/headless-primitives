/// <reference types="vite/client" />
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import baseCss from "@headless-primitives/utils/base.css?raw";

// Import to register custom elements via @customElement decorator
import "./index.js";
import type { HeadlessTree } from "./tree.js";
import type { HeadlessTreeItem } from "./tree-item.js";
import type { HeadlessTreeGroup } from "./tree-group.js";

describe("Tree View", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  describe("Custom element registration", () => {
    it("registers hp-tree", () => {
      expect(customElements.get("hp-tree")).toBeDefined();
    });

    it("registers hp-tree-item", () => {
      expect(customElements.get("hp-tree-item")).toBeDefined();
    });

    it("registers hp-tree-group", () => {
      expect(customElements.get("hp-tree-group")).toBeDefined();
    });
  });

  describe("HeadlessTree", () => {
    it("sets data-hp-component to tree", () => {
      const tree = document.createElement("hp-tree") as HeadlessTree;
      document.body.appendChild(tree);
      expect(tree.getAttribute("data-hp-component")).toBe("tree");
    });

    it("sets role=tree", () => {
      const tree = document.createElement("hp-tree") as HeadlessTree;
      document.body.appendChild(tree);
      expect(tree.getAttribute("role")).toBe("tree");
    });

    it("initializes selected as empty string", () => {
      const tree = document.createElement("hp-tree") as HeadlessTree;
      document.body.appendChild(tree);
      expect(tree.selected).toBe("");
    });

    it("does not set aria-multiselectable by default", () => {
      const tree = document.createElement("hp-tree") as HeadlessTree;
      document.body.appendChild(tree);
      expect(tree.hasAttribute("aria-multiselectable")).toBe(false);
    });

    it("sets aria-multiselectable=true when multi-select attribute is present", async () => {
      const tree = document.createElement("hp-tree") as HeadlessTree;
      tree.setAttribute("multi-select", "");
      document.body.appendChild(tree);
      await new Promise((r) => requestAnimationFrame(r));
      expect(tree.getAttribute("aria-multiselectable")).toBe("true");
    });

    it("emits hp-select when an item is selected", () => {
      const tree = document.createElement("hp-tree") as HeadlessTree;
      const item = document.createElement("hp-tree-item") as HeadlessTreeItem;
      item.setAttribute("value", "node-1");
      tree.appendChild(item);
      document.body.appendChild(tree);

      let detail: unknown = null;
      tree.addEventListener("hp-select", (e: Event) => {
        detail = (e as CustomEvent).detail;
      });

      item.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      expect(detail).toBeDefined();
      expect((detail as { value: string }).value).toBe("node-1");
    });

    it("updates selected property on item click", () => {
      const tree = document.createElement("hp-tree") as HeadlessTree;
      const item = document.createElement("hp-tree-item") as HeadlessTreeItem;
      item.setAttribute("value", "my-value");
      tree.appendChild(item);
      document.body.appendChild(tree);

      item.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      expect(tree.selected).toBe("my-value");
    });

    it("sets tabindex=0 on first item when no selection", async () => {
      const tree = document.createElement("hp-tree") as HeadlessTree;
      const item1 = document.createElement("hp-tree-item") as HeadlessTreeItem;
      const item2 = document.createElement("hp-tree-item") as HeadlessTreeItem;
      item1.setAttribute("value", "a");
      item2.setAttribute("value", "b");
      tree.appendChild(item1);
      tree.appendChild(item2);
      document.body.appendChild(tree);

      await new Promise((r) => requestAnimationFrame(r));

      expect(item1.getAttribute("tabindex")).toBe("0");
      expect(item2.getAttribute("tabindex")).toBe("-1");
    });
  });

  describe("HeadlessTreeItem", () => {
    it("sets data-hp-component to tree-item", () => {
      const item = document.createElement("hp-tree-item") as HeadlessTreeItem;
      document.body.appendChild(item);
      expect(item.getAttribute("data-hp-component")).toBe("tree-item");
    });

    it("sets role=treeitem", () => {
      const item = document.createElement("hp-tree-item") as HeadlessTreeItem;
      document.body.appendChild(item);
      expect(item.getAttribute("role")).toBe("treeitem");
    });

    it("generates a value if not provided", () => {
      const item = document.createElement("hp-tree-item") as HeadlessTreeItem;
      document.body.appendChild(item);
      expect(item.value).toBeTruthy();
    });

    it("uses provided value attribute", () => {
      const item = document.createElement("hp-tree-item") as HeadlessTreeItem;
      item.setAttribute("value", "test-node");
      document.body.appendChild(item);
      expect(item.value).toBe("test-node");
    });

    it("starts with data-state=leaf for a leaf node", () => {
      const item = document.createElement("hp-tree-item") as HeadlessTreeItem;
      document.body.appendChild(item);
      expect(item.getAttribute("data-state")).toBe("leaf");
    });

    it("starts with data-state=closed for an expandable node", () => {
      const item = document.createElement("hp-tree-item") as HeadlessTreeItem;
      const group = document.createElement("hp-tree-group") as HeadlessTreeGroup;
      item.appendChild(group);
      document.body.appendChild(item);
      expect(item.getAttribute("data-state")).toBe("closed");
    });

    it("sets aria-expanded=false on expandable node initially", () => {
      const item = document.createElement("hp-tree-item") as HeadlessTreeItem;
      const group = document.createElement("hp-tree-group") as HeadlessTreeGroup;
      item.appendChild(group);
      document.body.appendChild(item);
      expect(item.getAttribute("aria-expanded")).toBe("false");
    });

    it("sets aria-selected=false initially", () => {
      const item = document.createElement("hp-tree-item") as HeadlessTreeItem;
      document.body.appendChild(item);
      expect(item.getAttribute("aria-selected")).toBe("false");
    });

    it("sets aria-disabled=false initially", () => {
      const item = document.createElement("hp-tree-item") as HeadlessTreeItem;
      document.body.appendChild(item);
      expect(item.getAttribute("aria-disabled")).toBe("false");
    });

    it("sets aria-disabled=true when disabled", () => {
      const item = document.createElement("hp-tree-item") as HeadlessTreeItem;
      item.setAttribute("disabled", "");
      document.body.appendChild(item);
      expect(item.getAttribute("aria-disabled")).toBe("true");
    });

    it("expanded setter updates data-state synchronously", () => {
      const item = document.createElement("hp-tree-item") as HeadlessTreeItem;
      const group = document.createElement("hp-tree-group") as HeadlessTreeGroup;
      item.appendChild(group);
      document.body.appendChild(item);

      item.expanded = true;
      expect(item.getAttribute("data-state")).toBe("open");
      expect(item.getAttribute("aria-expanded")).toBe("true");

      item.expanded = false;
      expect(item.getAttribute("data-state")).toBe("closed");
      expect(item.getAttribute("aria-expanded")).toBe("false");
    });

    it("SSR fallback: [expanded] attribute set before upgrade initializes data-state=open", () => {
      // Simulates SSR-rendered HTML: <hp-tree-item expanded> already in the DOM.
      // base.css shows the group via hp-tree-item[expanded]:not([data-state="closed"]) > hp-tree-group before JS runs.
      // After hydration, connectedCallback must read the attribute and set data-state="open"
      // so the post-hydration rule hp-tree-item[data-state="open"] > hp-tree-group takes over.
      const item = document.createElement("hp-tree-item") as HeadlessTreeItem;
      const group = document.createElement("hp-tree-group") as HeadlessTreeGroup;
      item.setAttribute("expanded", "");
      item.appendChild(group);
      document.body.appendChild(item);

      expect(item.expanded).toBe(true);
      expect(item.getAttribute("data-state")).toBe("open");
      expect(item.getAttribute("aria-expanded")).toBe("true");
    });

    it("emits hp-expand when clicking a collapsed expandable item", () => {
      const tree = document.createElement("hp-tree") as HeadlessTree;
      const item = document.createElement("hp-tree-item") as HeadlessTreeItem;
      const group = document.createElement("hp-tree-group") as HeadlessTreeGroup;
      item.setAttribute("value", "parent");
      item.appendChild(group);
      tree.appendChild(item);
      document.body.appendChild(tree);

      let expandDetail: unknown = null;
      item.addEventListener("hp-expand", (e: Event) => {
        expandDetail = (e as CustomEvent).detail;
      });

      item.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      expect(expandDetail).toBeDefined();
      expect((expandDetail as { value: string }).value).toBe("parent");
    });

    it("emits hp-collapse when clicking an expanded expandable item", () => {
      const tree = document.createElement("hp-tree") as HeadlessTree;
      const item = document.createElement("hp-tree-item") as HeadlessTreeItem;
      const group = document.createElement("hp-tree-group") as HeadlessTreeGroup;
      item.setAttribute("value", "parent");
      item.expanded = true;
      item.appendChild(group);
      tree.appendChild(item);
      document.body.appendChild(tree);

      let collapseDetail: unknown = null;
      item.addEventListener("hp-collapse", (e: Event) => {
        collapseDetail = (e as CustomEvent).detail;
      });

      item.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      expect(collapseDetail).toBeDefined();
    });

    it("does not fire events when disabled", () => {
      const tree = document.createElement("hp-tree") as HeadlessTree;
      const item = document.createElement("hp-tree-item") as HeadlessTreeItem;
      item.setAttribute("disabled", "");
      item.setAttribute("value", "disabled-node");
      tree.appendChild(item);
      document.body.appendChild(tree);

      const selectSpy = vi.fn();
      tree.addEventListener("hp-select", selectSpy);

      item.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      expect(selectSpy).not.toHaveBeenCalled();
    });

    it("dispatches hp-expand on ArrowRight key when collapsed", () => {
      const tree = document.createElement("hp-tree") as HeadlessTree;
      const item = document.createElement("hp-tree-item") as HeadlessTreeItem;
      const group = document.createElement("hp-tree-group") as HeadlessTreeGroup;
      item.setAttribute("value", "expandable");
      item.appendChild(group);
      tree.appendChild(item);
      document.body.appendChild(tree);

      const expandSpy = vi.fn();
      item.addEventListener("hp-expand", expandSpy);

      item.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
      expect(expandSpy).toHaveBeenCalled();
      expect(item.expanded).toBe(true);
    });

    it("collapses on ArrowLeft key when expanded", () => {
      const tree = document.createElement("hp-tree") as HeadlessTree;
      const item = document.createElement("hp-tree-item") as HeadlessTreeItem;
      const group = document.createElement("hp-tree-group") as HeadlessTreeGroup;
      item.setAttribute("value", "collapsible");
      item.expanded = true;
      item.appendChild(group);
      tree.appendChild(item);
      document.body.appendChild(tree);

      const collapseSpy = vi.fn();
      item.addEventListener("hp-collapse", collapseSpy);

      item.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
      expect(collapseSpy).toHaveBeenCalled();
      expect(item.expanded).toBe(false);
    });

    it("activates on Enter key", () => {
      const tree = document.createElement("hp-tree") as HeadlessTree;
      const item = document.createElement("hp-tree-item") as HeadlessTreeItem;
      item.setAttribute("value", "leaf-node");
      tree.appendChild(item);
      document.body.appendChild(tree);

      const selectSpy = vi.fn();
      tree.addEventListener("hp-select", selectSpy);

      item.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      expect(selectSpy).toHaveBeenCalled();
    });

    it("activates on Space key", () => {
      const tree = document.createElement("hp-tree") as HeadlessTree;
      const item = document.createElement("hp-tree-item") as HeadlessTreeItem;
      item.setAttribute("value", "leaf-node");
      tree.appendChild(item);
      document.body.appendChild(tree);

      const selectSpy = vi.fn();
      tree.addEventListener("hp-select", selectSpy);

      item.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
      expect(selectSpy).toHaveBeenCalled();
    });
  });

  describe("HeadlessTreeGroup", () => {
    it("sets data-hp-component to tree-group", () => {
      const group = document.createElement("hp-tree-group") as HeadlessTreeGroup;
      document.body.appendChild(group);
      expect(group.getAttribute("data-hp-component")).toBe("tree-group");
    });

    it("sets role=group", () => {
      const group = document.createElement("hp-tree-group") as HeadlessTreeGroup;
      document.body.appendChild(group);
      expect(group.getAttribute("role")).toBe("group");
    });
  });

  describe("Tree Integration", () => {
    it("marks clicked item as selected and deselects others", () => {
      const tree = document.createElement("hp-tree") as HeadlessTree;
      const item1 = document.createElement("hp-tree-item") as HeadlessTreeItem;
      const item2 = document.createElement("hp-tree-item") as HeadlessTreeItem;
      item1.setAttribute("value", "a");
      item2.setAttribute("value", "b");
      tree.appendChild(item1);
      tree.appendChild(item2);
      document.body.appendChild(tree);

      item1.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      expect(item1.getAttribute("aria-selected")).toBe("true");
      expect(item2.getAttribute("aria-selected")).toBe("false");

      item2.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      expect(item1.getAttribute("aria-selected")).toBe("false");
      expect(item2.getAttribute("aria-selected")).toBe("true");
    });

    it("expands parent item to show children on click", () => {
      const tree = document.createElement("hp-tree") as HeadlessTree;
      const parent = document.createElement("hp-tree-item") as HeadlessTreeItem;
      const group = document.createElement("hp-tree-group") as HeadlessTreeGroup;
      const child = document.createElement("hp-tree-item") as HeadlessTreeItem;
      parent.setAttribute("value", "parent");
      child.setAttribute("value", "child");
      group.appendChild(child);
      parent.appendChild(group);
      tree.appendChild(parent);
      document.body.appendChild(tree);

      expect(parent.expanded).toBe(false);
      parent.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      expect(parent.expanded).toBe(true);
      expect(parent.getAttribute("data-state")).toBe("open");
    });

    it("ArrowDown moves focus to next visible item", () => {
      const tree = document.createElement("hp-tree") as HeadlessTree;
      const item1 = document.createElement("hp-tree-item") as HeadlessTreeItem;
      const item2 = document.createElement("hp-tree-item") as HeadlessTreeItem;
      item1.setAttribute("value", "a");
      item2.setAttribute("value", "b");
      tree.appendChild(item1);
      tree.appendChild(item2);
      document.body.appendChild(tree);

      const focusSpy = vi.spyOn(item2, "focus");
      item1.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
      expect(focusSpy).toHaveBeenCalled();
    });

    it("ArrowUp moves focus to previous visible item", () => {
      const tree = document.createElement("hp-tree") as HeadlessTree;
      const item1 = document.createElement("hp-tree-item") as HeadlessTreeItem;
      const item2 = document.createElement("hp-tree-item") as HeadlessTreeItem;
      item1.setAttribute("value", "a");
      item2.setAttribute("value", "b");
      tree.appendChild(item1);
      tree.appendChild(item2);
      document.body.appendChild(tree);

      const focusSpy = vi.spyOn(item1, "focus");
      item2.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }));
      expect(focusSpy).toHaveBeenCalled();
    });

    it("Home moves focus to first item", () => {
      const tree = document.createElement("hp-tree") as HeadlessTree;
      const item1 = document.createElement("hp-tree-item") as HeadlessTreeItem;
      const item2 = document.createElement("hp-tree-item") as HeadlessTreeItem;
      const item3 = document.createElement("hp-tree-item") as HeadlessTreeItem;
      item1.setAttribute("value", "a");
      item2.setAttribute("value", "b");
      item3.setAttribute("value", "c");
      tree.appendChild(item1);
      tree.appendChild(item2);
      tree.appendChild(item3);
      document.body.appendChild(tree);

      const focusSpy = vi.spyOn(item1, "focus");
      item3.dispatchEvent(new KeyboardEvent("keydown", { key: "Home", bubbles: true }));
      expect(focusSpy).toHaveBeenCalled();
    });

    it("End moves focus to last visible item", () => {
      const tree = document.createElement("hp-tree") as HeadlessTree;
      const item1 = document.createElement("hp-tree-item") as HeadlessTreeItem;
      const item2 = document.createElement("hp-tree-item") as HeadlessTreeItem;
      const item3 = document.createElement("hp-tree-item") as HeadlessTreeItem;
      item1.setAttribute("value", "a");
      item2.setAttribute("value", "b");
      item3.setAttribute("value", "c");
      tree.appendChild(item1);
      tree.appendChild(item2);
      tree.appendChild(item3);
      document.body.appendChild(tree);

      const focusSpy = vi.spyOn(item3, "focus");
      item1.dispatchEvent(new KeyboardEvent("keydown", { key: "End", bubbles: true }));
      expect(focusSpy).toHaveBeenCalled();
    });

    it("collapsed children are excluded from visible items list", () => {
      const tree = document.createElement("hp-tree") as HeadlessTree;
      const parent = document.createElement("hp-tree-item") as HeadlessTreeItem;
      const group = document.createElement("hp-tree-group") as HeadlessTreeGroup;
      const child = document.createElement("hp-tree-item") as HeadlessTreeItem;
      const sibling = document.createElement("hp-tree-item") as HeadlessTreeItem;
      parent.setAttribute("value", "parent");
      child.setAttribute("value", "child");
      sibling.setAttribute("value", "sibling");
      group.appendChild(child);
      parent.appendChild(group);
      tree.appendChild(parent);
      tree.appendChild(sibling);
      document.body.appendChild(tree);

      const focusSpy = vi.spyOn(sibling, "focus");
      parent.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
      expect(focusSpy).toHaveBeenCalled();
    });

    it("expanded children are included in visible items list", () => {
      const tree = document.createElement("hp-tree") as HeadlessTree;
      const parent = document.createElement("hp-tree-item") as HeadlessTreeItem;
      const group = document.createElement("hp-tree-group") as HeadlessTreeGroup;
      const child = document.createElement("hp-tree-item") as HeadlessTreeItem;
      const sibling = document.createElement("hp-tree-item") as HeadlessTreeItem;
      parent.setAttribute("value", "parent");
      child.setAttribute("value", "child");
      sibling.setAttribute("value", "sibling");
      parent.expanded = true;
      group.appendChild(child);
      parent.appendChild(group);
      tree.appendChild(parent);
      tree.appendChild(sibling);
      document.body.appendChild(tree);

      const focusSpy = vi.spyOn(child, "focus");
      parent.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
      expect(focusSpy).toHaveBeenCalled();
    });

    it("ArrowRight on expanded node moves focus to first child", () => {
      const tree = document.createElement("hp-tree") as HeadlessTree;
      const parent = document.createElement("hp-tree-item") as HeadlessTreeItem;
      const group = document.createElement("hp-tree-group") as HeadlessTreeGroup;
      const child = document.createElement("hp-tree-item") as HeadlessTreeItem;
      parent.setAttribute("value", "parent");
      child.setAttribute("value", "child");
      parent.expanded = true;
      group.appendChild(child);
      parent.appendChild(group);
      tree.appendChild(parent);
      document.body.appendChild(tree);

      const focusSpy = vi.spyOn(child, "focus");
      parent.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
      expect(focusSpy).toHaveBeenCalled();
    });

    it("ArrowLeft on collapsed child moves focus to parent item", () => {
      const tree = document.createElement("hp-tree") as HeadlessTree;
      const parent = document.createElement("hp-tree-item") as HeadlessTreeItem;
      const group = document.createElement("hp-tree-group") as HeadlessTreeGroup;
      const child = document.createElement("hp-tree-item") as HeadlessTreeItem;
      parent.setAttribute("value", "parent");
      child.setAttribute("value", "child");
      parent.expanded = true;
      group.appendChild(child);
      parent.appendChild(group);
      tree.appendChild(parent);
      document.body.appendChild(tree);

      const focusSpy = vi.spyOn(parent, "focus");
      child.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
      expect(focusSpy).toHaveBeenCalled();
    });

    it("multi-select: selecting multiple items sets aria-selected on all", () => {
      const tree = document.createElement("hp-tree") as HeadlessTree;
      tree.setAttribute("multi-select", "");
      const item1 = document.createElement("hp-tree-item") as HeadlessTreeItem;
      const item2 = document.createElement("hp-tree-item") as HeadlessTreeItem;
      item1.setAttribute("value", "a");
      item2.setAttribute("value", "b");
      tree.appendChild(item1);
      tree.appendChild(item2);
      document.body.appendChild(tree);

      item1.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      item2.dispatchEvent(new MouseEvent("click", { bubbles: true }));

      expect(item1.getAttribute("aria-selected")).toBe("true");
      expect(item2.getAttribute("aria-selected")).toBe("true");
    });

    it("multi-select: clicking a selected item deselects it", () => {
      const tree = document.createElement("hp-tree") as HeadlessTree;
      tree.setAttribute("multi-select", "");
      const item1 = document.createElement("hp-tree-item") as HeadlessTreeItem;
      item1.setAttribute("value", "a");
      tree.appendChild(item1);
      document.body.appendChild(tree);

      item1.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      expect(item1.getAttribute("aria-selected")).toBe("true");

      item1.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      expect(item1.getAttribute("aria-selected")).toBe("false");
    });

    it("multi-select: getSelectedValues returns all selected values", () => {
      const tree = document.createElement("hp-tree") as HeadlessTree;
      tree.setAttribute("multi-select", "");
      const item1 = document.createElement("hp-tree-item") as HeadlessTreeItem;
      const item2 = document.createElement("hp-tree-item") as HeadlessTreeItem;
      item1.setAttribute("value", "a");
      item2.setAttribute("value", "b");
      tree.appendChild(item1);
      tree.appendChild(item2);
      document.body.appendChild(tree);

      item1.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      item2.dispatchEvent(new MouseEvent("click", { bubbles: true }));

      const selected = tree.getSelectedValues();
      expect(selected.has("a")).toBe(true);
      expect(selected.has("b")).toBe(true);
    });

    it("multi-select: hp-select event includes selectedValues array", () => {
      const tree = document.createElement("hp-tree") as HeadlessTree;
      tree.setAttribute("multi-select", "");
      const item1 = document.createElement("hp-tree-item") as HeadlessTreeItem;
      item1.setAttribute("value", "a");
      tree.appendChild(item1);
      document.body.appendChild(tree);

      let detail: unknown = null;
      tree.addEventListener("hp-select", (e: Event) => {
        detail = (e as CustomEvent).detail;
      });

      item1.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      expect((detail as { selectedValues: string[] }).selectedValues).toContain("a");
    });
  });

  describe("Tree ARIA hierarchy (APG)", () => {
    it("tree items expose aria-level/setsize/posinset", () => {
      const tree = document.createElement("hp-tree") as HeadlessTree;
      const item1 = document.createElement("hp-tree-item") as HeadlessTreeItem;
      const item2 = document.createElement("hp-tree-item") as HeadlessTreeItem;
      item1.setAttribute("value", "a");
      item2.setAttribute("value", "b");
      tree.appendChild(item1);
      tree.appendChild(item2);
      document.body.appendChild(tree);

      expect(item1.getAttribute("aria-level")).toBe("1");
      expect(item1.getAttribute("aria-posinset")).toBe("1");
      expect(item1.getAttribute("aria-setsize")).toBe("2");
      expect(item2.getAttribute("aria-posinset")).toBe("2");
      expect(item2.getAttribute("aria-setsize")).toBe("2");
    });

    it("nested tree items have correct aria-level", () => {
      document.body.innerHTML = `
        <hp-tree>
          <hp-tree-item value="a">
            <hp-tree-item value="a1"></hp-tree-item>
            <hp-tree-item value="a2">
              <hp-tree-item value="a2a"></hp-tree-item>
            </hp-tree-item>
          </hp-tree-item>
        </hp-tree>
      `;
      return new Promise<void>((resolve) => {
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            const a = document.querySelector('hp-tree-item[value="a"]') as HTMLElement;
            const a1 = document.querySelector('hp-tree-item[value="a1"]') as HTMLElement;
            const a2a = document.querySelector('hp-tree-item[value="a2a"]') as HTMLElement;
            expect(a.getAttribute("aria-level")).toBe("1");
            expect(a1.getAttribute("aria-level")).toBe("2");
            expect(a2a.getAttribute("aria-level")).toBe("3");
            resolve();
          }),
        );
      });
    });

    it("aria-level counts hp-tree-group ancestors correctly", () => {
      document.body.innerHTML = `
        <hp-tree>
          <hp-tree-item value="root">
            <hp-tree-group>
              <hp-tree-item value="child"></hp-tree-item>
            </hp-tree-group>
          </hp-tree-item>
        </hp-tree>
      `;
      return new Promise<void>((resolve) => {
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            const root = document.querySelector('hp-tree-item[value="root"]') as HTMLElement;
            const child = document.querySelector('hp-tree-item[value="child"]') as HTMLElement;
            expect(root.getAttribute("aria-level")).toBe("1");
            expect(child.getAttribute("aria-level")).toBe("2");
            // hp-tree-group is not an item itself, so child posinset is 1 within its group
            expect(child.getAttribute("aria-posinset")).toBe("1");
            expect(child.getAttribute("aria-setsize")).toBe("1");
            resolve();
          }),
        );
      });
    });
  });

  describe("group visibility with base.css", () => {
    let style: HTMLStyleElement;

    const groupDisplay = () =>
      getComputedStyle(document.querySelector<HTMLElement>("hp-tree-group")!).display;

    const mount = (attrs = "") => {
      // Connect the whole tree at once, so that items find their group on connect
      const root = document.createElement("div");
      root.innerHTML = `<hp-tree><hp-tree-item ${attrs}>A<hp-tree-group><hp-tree-item>B</hp-tree-item></hp-tree-group></hp-tree-item></hp-tree>`;
      document.body.replaceChildren(root);
      return document.querySelector<HeadlessTreeItem>("hp-tree-item")!;
    };

    // Leaves the attributes as they are in the HTML before the elements are defined
    const revertUpgrade = (item: HeadlessTreeItem) => {
      item.removeAttribute("data-state");
      item.querySelector("hp-tree-group")!.removeAttribute("data-hp-component");
    };

    beforeEach(() => {
      style = document.createElement("style");
      // happy-dom matches every element against a selector list that spans several lines
      style.textContent = baseCss.replace(/,\s+/g, ", ");
      document.head.appendChild(style);
    });

    afterEach(() => {
      style.remove();
    });

    it("shows the group of an open item and hides the group of a closed one", () => {
      expect(mount("expanded").getAttribute("data-state")).toBe("open");
      expect(groupDisplay()).toBe("block");

      expect(mount().getAttribute("data-state")).toBe("closed");
      expect(groupDisplay()).toBe("none");
    });

    it("hides the group of a closed item while the expanded attribute lingers", () => {
      const item = mount("expanded");

      // Lit reflects the property asynchronously, so the attribute outlives the state change
      item.expanded = false;
      expect(item.hasAttribute("expanded")).toBe(true);
      expect(item.getAttribute("data-state")).toBe("closed");
      expect(groupDisplay()).toBe("none");
    });

    it("shows the group of an expanded item before the upgrade", () => {
      revertUpgrade(mount("expanded"));
      expect(groupDisplay()).toBe("block");
    });

    it("hides the group of an item that is neither upgraded nor expanded", () => {
      revertUpgrade(mount());
      expect(groupDisplay()).toBe("none");
    });

    it("keeps a group visible when it is not a direct child of an item", () => {
      document.body.innerHTML =
        "<hp-tree><hp-tree-group><hp-tree-item>A</hp-tree-item></hp-tree-group></hp-tree>";
      expect(groupDisplay()).toBe("block");
    });

    it("hides the group of a closed item when consumer CSS sets its display", () => {
      style.textContent += "\nhp-tree-group { display: block; }\n.group { display: block; }";
      mount();
      document.querySelector("hp-tree-group")!.classList.add("group");
      expect(groupDisplay()).toBe("none");
    });
  });
});

describe("properties changed after connection", () => {
  it("moves the selection and updates ARIA", async () => {
    document.body.innerHTML = `
      <hp-tree selected="a">
        <hp-tree-item value="a"></hp-tree-item>
        <hp-tree-item value="b"></hp-tree-item>
      </hp-tree>`;
    const tree = document.querySelector("hp-tree") as any;
    const items = Array.from(document.querySelectorAll("hp-tree-item")) as any[];
    await tree.updateComplete;
    tree.selected = "b";
    expect(items.map((item) => item.getAttribute("aria-selected"))).toEqual(["false", "true"]);
    items[0].disabled = true;
    expect(items[0].getAttribute("aria-disabled")).toBe("true");
    tree.multiSelect = true;
    expect(tree.getAttribute("aria-multiselectable")).toBe("true");
  });

  it("keeps one item selected when it changes in the tick of the connection", async () => {
    document.body.innerHTML = `
      <hp-tree selected="a">
        <hp-tree-item value="a" selected></hp-tree-item>
        <hp-tree-item value="b"></hp-tree-item>
      </hp-tree>`;
    (document.querySelector("hp-tree") as any).selected = "b";
    await new Promise((resolve) => setTimeout(resolve, 40));
    const items = Array.from(document.querySelectorAll("hp-tree-item"));
    expect(items.map((item) => item.getAttribute("aria-selected"))).toEqual(["false", "true"]);
  });

  // Lit also does this, in the first update, for a property assigned before the upgrade.
  it.each([undefined, null, ""])(
    "%j assigned with nothing selected keeps the markup",
    async (empty) => {
      const tree = document.createElement("hp-tree") as any;
      tree.innerHTML = `<hp-tree-item value="a" selected></hp-tree-item>`;
      document.body.replaceChildren(tree);
      tree.selected = empty;
      await new Promise((resolve) => setTimeout(resolve, 40));
      expect(tree.querySelector("hp-tree-item").getAttribute("aria-selected")).toBe("true");
    },
  );
});

describe("keyboard in nested items", () => {
  const byId = (id: string) => document.getElementById(id) as HeadlessTreeItem;

  const item = (id: string, attrs = "", children = "") =>
    `<hp-tree-item id="${id}" value="${id}" ${attrs}>${id}${
      children && `<hp-tree-group>${children}</hp-tree-group>`
    }</hp-tree-item>`;

  /** Mounts the HTML and records the events that reach the document, as "type:target:value". */
  const mount = (html: string) => {
    // Connect everything at once, so that items find their group on connect
    const root = document.createElement("div");
    root.innerHTML = html;
    document.body.replaceChildren(root);
    const events: string[] = [];
    for (const type of ["hp-select", "hp-expand", "hp-collapse"]) {
      root.addEventListener(type, (e) => {
        events.push(`${type}:${(e.target as Element).id}:${(e as CustomEvent).detail.value}`);
      });
    }
    return events;
  };

  /** Sends each key to the element that has the focus, and returns where the focus was after it. */
  const press = (from: string, ...keys: string[]) => {
    byId(from).focus();
    return keys.map((key) => {
      document.activeElement!.dispatchEvent(
        new KeyboardEvent("keydown", { key, bubbles: true, composed: true, cancelable: true }),
      );
      return document.activeElement!.id;
    });
  };

  const repeat = (key: string, times: number) => Array.from({ length: times }, () => key);

  afterEach(() => {
    document.body.innerHTML = "";
  });

  describe("with three levels", () => {
    let events: string[];

    beforeEach(() => {
      const level3 = item("a1") + item("a2") + item("a3");
      const level2 = item("a", "expanded", level3) + item("b") + item("c");
      events = mount(
        `<hp-tree id="tree">${item("docs", "expanded", level2)}${item("z")}</hp-tree>`,
      );
    });

    it("ArrowDown and ArrowUp visit every visible item and stop at the ends", () => {
      expect(press("docs", ...repeat("ArrowDown", 7))).toEqual([
        "a",
        "a1",
        "a2",
        "a3",
        "b",
        "c",
        "z",
      ]);
      expect(press("z", "ArrowDown")).toEqual(["z"]);
      expect(press("z", ...repeat("ArrowUp", 8))).toEqual([
        "c",
        "b",
        "a3",
        "a2",
        "a1",
        "a",
        "docs",
        "docs",
      ]);
      expect(events).toEqual([]);
    });

    it("Home and End go to the ends of the tree", () => {
      expect(press("a2", "End")).toEqual(["z"]);
      expect(press("a2", "Home")).toEqual(["docs"]);
    });

    it("ArrowLeft goes to the parent or closes, one step for each key", () => {
      expect(press("a2", ...repeat("ArrowLeft", 5))).toEqual(["a", "a", "docs", "docs", "docs"]);
      expect(events).toEqual(["hp-collapse:a:a", "hp-collapse:docs:docs"]);
    });

    it("ArrowRight opens or goes to the first child, one step for each key", () => {
      byId("a").expanded = false;
      byId("docs").expanded = false;
      expect(press("docs", ...repeat("ArrowRight", 5))).toEqual(["docs", "a", "a", "a1", "a1"]);
      expect(events).toEqual(["hp-expand:docs:docs", "hp-expand:a:a"]);
    });

    it.each(["Enter", " "])("%j acts only on the focused item", (key) => {
      press("a2", key);
      expect(events).toEqual(["hp-select:tree:a2"]);
      expect((byId("tree") as unknown as HeadlessTree).selected).toBe("a2");
      expect([byId("docs").expanded, byId("a").expanded]).toEqual([true, true]);

      events.length = 0;
      press("a", key);
      expect(events).toEqual(["hp-collapse:a:a", "hp-select:tree:a"]);
      expect([byId("docs").expanded, byId("a").expanded]).toEqual([true, false]);
    });
  });

  describe("the tab stop", () => {
    const stops = () =>
      Array.from(document.querySelectorAll('hp-tree-item[tabindex="0"]'), (el) => el.id);

    it("goes to the item that hides it when it closes", () => {
      mount(
        `<hp-tree>${item("p", "expanded", item("a", "expanded", item("a1")))}${item("z")}</hp-tree>`,
      );
      press("a1", "Enter");
      expect(stops()).toEqual(["a1"]);

      press("a", "ArrowLeft");
      expect(stops()).toEqual(["a"]);

      byId("p").expanded = false;
      expect(stops()).toEqual(["p"]);
    });

    it("goes back to the selected item when it is visible again", () => {
      mount(
        `<hp-tree>${item("p", "expanded", item("a", "expanded", item("a1")))}${item("z")}</hp-tree>`,
      );
      // Not with the focus, which has the tab stop while it is in the tree
      byId("a1").click();
      byId("a").expanded = false;
      byId("p").expanded = false;

      byId("p").expanded = true;
      expect(stops()).toEqual(["p"]);
      byId("a").expanded = true;
      expect(stops()).toEqual(["a1"]);
    });

    it("stays in multi-select, also with one item selected", () => {
      mount(`<hp-tree multi-select>${item("f")}${item("p", "expanded", item("a1"))}</hp-tree>`);
      byId("a1").click();
      byId("p").expanded = false;
      byId("p").expanded = true;
      expect(stops()).toEqual(["f"]);
    });

    it("goes back to the selected item, not to one with its value in an inner tree", () => {
      const inner = `<hp-tree><hp-tree-item id="i" value="same"></hp-tree-item></hp-tree>`;
      const children =
        `<hp-tree-item id="holder">${inner}</hp-tree-item>` +
        `<hp-tree-item id="own" value="same"></hp-tree-item>`;
      mount(`<hp-tree>${item("p", "expanded", children)}</hp-tree>`);
      press("i", "Enter");
      press("own", "Enter");
      byId("p").expanded = false;
      byId("p").expanded = true;
      expect(stops()).toEqual(["i", "own"]);
    });

    it("stays when an item that does not hold the selected one opens", () => {
      mount(`<hp-tree>${item("p", "", item("a"))}${item("z")}</hp-tree>`);
      press("z", "Enter");
      byId("p").expanded = true;
      expect(stops()).toEqual(["z"]);
    });

    it("stays when another item closes, and in a tree inside the item", () => {
      const inner = `<hp-tree>${item("i")}</hp-tree>`;
      const children = `<hp-tree-item id="holder">${inner}</hp-tree-item>`;
      mount(`<hp-tree>${item("z")}${item("p", "expanded", children)}</hp-tree>`);
      press("z", "Enter");
      byId("p").expanded = false;
      expect(stops()).toEqual(["z", "i"]);
    });
  });

  describe("with disabled items", () => {
    let events: string[];

    beforeEach(() => {
      // happy-dom does not focus an element whose `disabled` property is true. A browser does,
      // because these are not native controls.
      vi.spyOn(HTMLElement.prototype, "focus").mockImplementation(function (this: HTMLElement) {
        Object.defineProperty(document, "activeElement", { configurable: true, value: this });
      });
      const children =
        item("leaf", "disabled") +
        item("open", "disabled expanded", item("inside")) +
        item("closed", "disabled", item("hidden"));
      events = mount(
        `<hp-tree>${item("first", "disabled")}${item("p", "expanded", children)}</hp-tree>`,
      );
    });

    afterEach(() => {
      vi.restoreAllMocks();
      Reflect.deleteProperty(document, "activeElement");
    });

    it("the keys that move work from a disabled item", () => {
      expect(press("first", ...repeat("ArrowDown", 5))).toEqual([
        "p",
        "leaf",
        "open",
        "inside",
        "closed",
      ]);
      expect(press("closed", ...repeat("ArrowUp", 5))).toEqual([
        "inside",
        "open",
        "leaf",
        "p",
        "first",
      ]);
      expect(press("first", "End", "Home")).toEqual(["closed", "first"]);
      expect(press("leaf", "ArrowLeft")).toEqual(["p"]);
      expect(press("open", "ArrowRight")).toEqual(["inside"]);
      expect(events).toEqual([]);
    });

    it("ArrowRight reaches a first child that is disabled, as ArrowDown does", () => {
      expect(press("p", "ArrowRight")).toEqual(["leaf"]);
    });

    it("no key opens, closes or selects a disabled item, or its parent", () => {
      for (const id of ["first", "leaf", "open", "closed"]) press(id, "Enter", " ");
      expect(press("closed", "ArrowRight")).toEqual(["closed"]);
      expect(press("open", "ArrowLeft")).toEqual(["p"]);
      expect(events).toEqual([]);
      expect(["p", "open", "closed"].map((id) => byId(id).expanded)).toEqual([true, true, false]);
    });

    it.each([
      ["button", "<button id='control'></button>", ["Enter", " "]],
      ["input", "<input id='control'>", [" ", "ArrowLeft", "ArrowRight", "Home", "End"]],
      ["checkbox", "<input id='control' type='checkbox'>", [" "]],
      ["link", "<a id='control' href='#x'></a>", ["Enter"]],
    ])("leaves its keys to the %s inside a disabled item", (_name, control, keys) => {
      events = mount(
        `<hp-tree>${item("x")}<hp-tree-item id="d" disabled>${control}</hp-tree-item>${item("y")}</hp-tree>`,
      );
      const focus = vi.mocked(HTMLElement.prototype.focus);
      focus.mockClear();
      for (const key of keys) {
        const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
        document.getElementById("control")!.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(false);
      }
      expect(focus).not.toHaveBeenCalled();
      expect(events).toEqual([]);
    });

    it("Space does not scroll the page from a disabled item", () => {
      const event = new KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true });
      byId("first").dispatchEvent(event);
      expect(event.defaultPrevented).toBe(true);
    });
  });

  describe("with a tree in an item of another tree", () => {
    const inner = `<hp-tree id="inner">${item("i1", "", item("i1a") + item("i1b"))}${item("i2")}</hp-tree>`;
    const selected = (id: string) => (byId(id) as unknown as HeadlessTree).selected;
    let events: string[];

    beforeEach(() => {
      const holder = `<hp-tree-item id="holder" value="holder">${inner}</hp-tree-item>`;
      events = mount(
        `<hp-tree id="outer">${item("o", "expanded", holder + item("o2"))}${item("q")}</hp-tree>`,
      );
    });

    it("each tree keeps its own keys", () => {
      expect(press("i1", "ArrowRight", "ArrowRight", ...repeat("ArrowDown", 3))).toEqual([
        "i1",
        "i1a",
        "i1b",
        "i2",
        "i2",
      ]);
      expect(press("i2", "ArrowLeft", "Home", "End")).toEqual(["i2", "i1", "i2"]);
      expect(press("o", ...repeat("ArrowDown", 3))).toEqual(["holder", "o2", "q"]);
      expect(events).toEqual(["hp-expand:i1:i1"]);
    });

    it("the groups of the inner tree do not make its holder expandable", () => {
      expect(byId("holder").getAttribute("data-state")).toBe("leaf");
      expect(byId("holder").hasAttribute("aria-expanded")).toBe(false);
      expect(byId("holder").getGroup()).toBeNull();
      expect(byId("i1").getParentItem()).toBeNull();
    });

    it("finds the group of an item that has a tree before it", () => {
      mount(
        `<hp-tree><hp-tree-item id="x">${inner}<hp-tree-group id="own"></hp-tree-group></hp-tree-item></hp-tree>`,
      );
      expect(byId("x").getGroup()?.id).toBe("own");
    });

    it("each tree keeps its own selection", () => {
      press("o2", "Enter");
      press("i2", "Enter");
      expect(events).toEqual(["hp-select:outer:o2", "hp-select:inner:i2"]);
      expect([selected("outer"), selected("inner")]).toEqual(["o2", "i2"]);
      expect(byId("o2").getAttribute("aria-selected")).toBe("true");

      press("q", "Enter");
      expect(byId("o2").getAttribute("aria-selected")).toBe("false");
      expect(byId("i2").getAttribute("aria-selected")).toBe("true");
    });
  });

  it("the arrows leave an item whose group is not a direct child", () => {
    mount(
      `<hp-tree>${item("x")}<hp-tree-item id="w" expanded><div><hp-tree-group>${item("w1")}</hp-tree-group></div></hp-tree-item>${item("y")}</hp-tree>`,
    );
    expect(press("w1", "ArrowDown")).toEqual(["y"]);
    expect(press("w1", "ArrowUp")).toEqual(["x"]);
    expect(press("w1", "ArrowLeft")).toEqual(["w"]);
  });
});

describe("properties that a framework clears", () => {
  function mount(attributes: string) {
    document.body.innerHTML = `
      <hp-tree>
        <hp-tree-item ${attributes}>A
          <hp-tree-group><hp-tree-item value="a1">A1</hp-tree-item></hp-tree-group>
        </hp-tree-item>
      </hp-tree>`;
    return {
      tree: document.querySelector("hp-tree") as HeadlessTree,
      item: document.querySelector("hp-tree-item") as HeadlessTreeItem,
    };
  }

  it.each([null, undefined, "", 0])("closes the item with expanded = %j", async (empty) => {
    const { item } = mount("expanded");
    Object.assign(item, { expanded: empty });
    expect(item.expanded).toBe(false);
    expect(item.getAttribute("aria-expanded")).toBe("false");
    await item.updateComplete;
    expect(item.hasAttribute("expanded")).toBe(false);
  });

  it("stores expanded as a boolean", () => {
    const { item } = mount("");
    Object.assign(item, { expanded: 3 });
    expect(item.expanded).toBe(true);
    expect(item.getAttribute("aria-expanded")).toBe("true");
  });

  it.each([null, undefined, ""])("generates a value again with value = %j", async (empty) => {
    const { tree, item } = mount("");
    const generated = item.value;
    item.value = "x";
    expect(item.getAttribute("value")).toBe("x");
    Object.assign(item, { value: empty });
    expect(item.value).toBe(generated);
    await item.updateComplete;
    expect(item.hasAttribute("value")).toBe(false);
    item.click();
    expect(tree.selected).toBe(generated);
  });

  it("keeps a value that is a number as it is", async () => {
    const { item } = mount("");
    Object.assign(item, { value: 7 });
    await item.updateComplete;
    expect(item.value).toBe(7);
    expect(item.getAttribute("value")).toBe("7");
  });

  it.each<[string, unknown, unknown]>([
    ["numbers", 7, 7],
    ["a number in the item", "7", 7],
    ["a number in the tree", 7, "7"],
  ])("selects the item with %s", async (_, selected, value) => {
    for (const moment of ["before", "after"]) {
      const { tree, item } = mount("expanded");
      const child = item.querySelector("hp-tree-item") as HeadlessTreeItem;
      tree.remove();
      Object.assign(child, { value });
      if (moment === "before") Object.assign(tree, { selected });
      document.body.append(tree);
      if (moment === "after") Object.assign(tree, { selected });
      await new Promise(requestAnimationFrame);
      expect(child.selected, moment).toBe(true);
      expect(child.getAttribute("tabindex"), moment).toBe("0");
      // The tab stop comes back to the selected item when its parent opens.
      item.expanded = false;
      expect(child.getAttribute("tabindex"), moment).toBe("-1");
      item.expanded = true;
      expect(child.getAttribute("tabindex"), moment).toBe("0");
    }
  });

  it.each(["before", "after"])(
    "keeps 0 as its value and selects it, set %s it connects",
    async (moment) => {
      const { tree, item } = mount("expanded");
      const child = item.querySelector("hp-tree-item") as HeadlessTreeItem;
      const expectSelected = (root: HeadlessTree, value: unknown) => {
        const selected = root.querySelectorAll<HeadlessTreeItem>(
          'hp-tree-item[aria-selected="true"]',
        );
        expect(Array.from(selected).map((each) => each.value)).toEqual([value]);
        expect(Array.from(root.getSelectedValues())).toEqual([value]);
        expect(selected[0].getAttribute("tabindex")).toBe("0");
        expect(root.querySelectorAll('hp-tree-item[tabindex="0"]')).toHaveLength(1);
      };
      const assign = () => {
        Object.assign(child, { value: 0 });
        Object.assign(tree, { selected: 0 });
      };
      tree.remove();
      child.remove();
      if (moment === "before") assign();
      item.querySelector("hp-tree-group")!.append(child);
      document.body.append(tree);
      if (moment === "after") assign();
      await new Promise(requestAnimationFrame);
      expectSelected(tree, 0);
      expect(child.getAttribute("value")).toBe("0");

      item.expanded = false;
      item.expanded = true;
      expectSelected(tree, 0);

      document.body.append(tree);
      await new Promise(requestAnimationFrame);
      expectSelected(tree, 0);

      const copy = tree.cloneNode(true) as HeadlessTree;
      document.body.append(copy);
      await new Promise(requestAnimationFrame);
      expectSelected(copy, "0");
    },
  );

  // Vue writes the text: it finds no property with the name of the attribute.
  it('reads multi-select="false" as false and removes it', async () => {
    const { tree } = mount("");
    for (const before of [false, true]) {
      tree.multiSelect = before;
      await tree.updateComplete;
      tree.setAttribute("multi-select", "false");
      expect(tree.multiSelect).toBe(false);
      expect(tree.hasAttribute("aria-multiselectable")).toBe(false);
      expect(tree.hasAttribute("multi-select")).toBe(false);
    }
  });
});

describe("items that change after the tree connects", () => {
  const microtask = () => new Promise<void>((resolve) => queueMicrotask(resolve));
  const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

  const create = (value: string, ...children: HeadlessTreeItem[]) => {
    const item = document.createElement("hp-tree-item") as HeadlessTreeItem;
    item.id = item.value = value;
    if (children.length > 0) {
      const group = document.createElement("hp-tree-group");
      group.append(...children);
      item.append(group);
    }
    return item;
  };

  const byId = (id: string) => document.getElementById(id) as HeadlessTreeItem;
  const idsWith = (selector: string) =>
    Array.from(document.querySelectorAll(`hp-tree-item${selector}`), ({ id }) => id);
  const stops = () => idsWith('[tabindex="0"]');
  const selected = () => idsWith('[aria-selected="true"]');
  const places = (...ids: string[]) =>
    ids.map((id) =>
      ["level", "posinset", "setsize"].map((name) => byId(id).getAttribute(`aria-${name}`)).join(),
    );

  /** Mounts a tree with these items and waits until it is at rest. */
  const mount = async (items: HeadlessTreeItem[] = [], attributes: Record<string, string> = {}) => {
    const tree = document.createElement("hp-tree") as HeadlessTree;
    for (const [name, value] of Object.entries(attributes)) tree.setAttribute(name, value);
    tree.append(...items);
    document.body.replaceChildren(tree);
    await frame();
    await frame();
    const events: string[] = [];
    for (const type of ["hp-select", "hp-expand", "hp-collapse"]) {
      tree.addEventListener(type, () => events.push(type));
    }
    return { tree, events };
  };

  afterEach(() => {
    document.body.innerHTML = "";
  });

  it.each(["together", "one by one"])("has one tab stop with items that come %s", async (way) => {
    const { tree, events } = await mount();
    for (const item of [create("a"), create("b"), create("c")]) {
      tree.append(item);
      if (way === "one by one") await frame();
    }
    await microtask();
    expect(stops()).toEqual(["a"]);
    expect(places("a", "b", "c")).toEqual(["1,1,3", "1,2,3", "1,3,3"]);
    expect(events).toEqual([]);
  });

  it("gives the tab stop to the first item when the one that has it leaves", async () => {
    await mount([create("a"), create("b"), create("c")]);
    byId("a").remove();
    await microtask();
    expect(stops()).toEqual(["b"]);
    expect(places("b", "c")).toEqual(["1,1,2", "1,2,2"]);

    byId("b").replaceWith(create("d"));
    await microtask();
    expect(stops()).toEqual(["d"]);
  });

  it("keeps the tab stop where it is when other items come and go", async () => {
    const { tree } = await mount([create("a"), create("p", create("p1"))]);
    byId("p").expanded = true;
    byId("p1").click();
    byId("p").expanded = false;
    expect(stops()).toEqual(["p"]);

    tree.prepend(create("z"));
    byId("a").remove();
    await microtask();
    expect(stops()).toEqual(["p"]);
  });

  it("selects the item of `selected` when it arrives, and gives it the tab stop", async () => {
    const { tree, events } = await mount([create("a")], { selected: "b" });
    expect(stops()).toEqual(["a"]);
    tree.append(create("b"));
    await microtask();
    expect([selected(), stops()]).toEqual([["b"], ["b"]]);

    // And one that takes its place, as when a framework makes it again
    byId("b").replaceWith(create("b"));
    await microtask();
    expect([selected(), stops()]).toEqual([["b"], ["b"]]);
    expect(Array.from(tree.getSelectedValues())).toEqual(["b"]);
    expect(events).toEqual([]);
  });

  it("selects an item that arrives in a closed group, and reaches it when it opens", async () => {
    await mount([create("p", create("x"))], { selected: "p1" });
    byId("p").getGroup()!.append(create("p1"));
    await microtask();
    expect([selected(), stops()]).toEqual([["p1"], ["p"]]);
    byId("p").expanded = true;
    expect(stops()).toEqual(["p1"]);
  });

  it("has a tab stop when `selected` names an item in a closed group", async () => {
    const { tree } = await mount([create("a"), create("p", create("p1"))]);
    tree.selected = "p1";
    expect([selected(), stops()]).toEqual([["p1"], ["a"]]);
    tree.selected = "";
    expect([selected(), stops()]).toEqual([[], ["a"]]);
  });

  it("leaves one item selected when a selected one comes from another tree", async () => {
    const { tree } = await mount([create("a"), create("b")], { selected: "a" });
    const other = create("c");
    other.selected = true;
    tree.append(other);
    await microtask();
    expect([selected(), stops()]).toEqual([["a"], ["a"]]);
  });

  it("keeps the item that the user chose of two with the same value", async () => {
    const { tree } = await mount([create("a"), create("b")]);
    byId("b").value = "a";
    byId("b").click();
    tree.append(create("c"));
    await microtask();
    expect([selected(), stops()]).toEqual([["b"], ["b"]]);
  });

  it("keeps what the markup selects when `selected` names no item", async () => {
    const item = create("a");
    item.selected = true;
    const { tree } = await mount([item]);
    tree.append(create("b"));
    await microtask();
    expect(selected()).toEqual(["a"]);
  });

  it.each<Record<string, string>>([{}, { "multi-select": "" }])(
    "a click does not select an item that is made again, with %j",
    async (attributes) => {
      const { tree, events } = await mount([create("a"), create("b")], attributes);
      byId("b").click();
      byId("b").replaceWith(create("b"));
      await microtask();
      expect([selected(), stops()]).toEqual([[], ["a"]]);
      expect(tree.selected).toBe("b");
      expect(events).toEqual(["hp-select"]);
    },
  );

  it("an item can open when its group arrives, and not when it leaves", async () => {
    const open = create("a");
    open.expanded = true;
    await mount([open, create("b")]);
    expect(open.getAttribute("data-state")).toBe("leaf");

    const group = document.createElement("hp-tree-group");
    group.append(create("a1"));
    for (const _ of [1, 2]) {
      open.append(group);
      await microtask();
      expect(open.getAttribute("aria-expanded")).toBe("true");
      expect(open.getAttribute("data-state")).toBe("open");
      expect(places("a", "a1", "b")).toEqual(["1,1,2", "2,1,1", "1,2,2"]);

      group.remove();
      await microtask();
      expect(open.hasAttribute("aria-expanded")).toBe(false);
      expect(open.getAttribute("data-state")).toBe("leaf");
    }
  });

  it("tells the new level and place of the items that move, with their state", async () => {
    const { tree, events } = await mount([create("a", create("a1", create("a2"))), create("b")]);
    byId("a1").expanded = true;
    byId("a2").click();
    events.length = 0;
    tree.prepend(byId("a1"));
    await microtask();
    expect(places("a1", "a2", "a", "b")).toEqual(["1,1,3", "2,1,1", "1,2,3", "1,3,3"]);
    expect(byId("a1").getAttribute("aria-expanded")).toBe("true");
    expect([selected(), stops()]).toEqual([["a2"], ["a2"]]);
    expect(events).toEqual([]);
  });

  it("leaves the items of a tree inside an item to that tree", async () => {
    const inner = document.createElement("hp-tree") as HeadlessTree;
    const holder = create("holder");
    holder.append(inner);
    const { tree } = await mount([create("a"), holder], { selected: "same" });
    inner.append(create("i"), create("same"));
    await microtask();
    await microtask();
    expect(selected()).toEqual([]);
    expect(stops()).toEqual(["a", "i"]);
    expect(places("holder", "i", "same")).toEqual(["1,2,2", "1,1,2", "1,2,2"]);
    expect(holder.getAttribute("data-state")).toBe("leaf");
    expect(tree.getSelectedValues().size).toBe(0);
  });

  describe("when the application writes `selected` on the items", () => {
    /** As a framework does on each render: every item gets its value. */
    const render = (...ids: string[]) => {
      for (const item of document.querySelectorAll<HeadlessTreeItem>("hp-tree-item")) {
        item.selected = ids.includes(item.id);
      }
    };
    const abc = () => [create("a"), create("b"), create("c")];

    it("keeps its selection when other items come and go", async () => {
      const { tree, events } = await mount(abc());
      byId("b").click();
      render("a");
      for (const id of ["d", "e"]) {
        tree.append(create(id));
        await microtask();
        expect(selected()).toEqual(["a"]);
      }
      byId("d").remove();
      await microtask();
      expect(selected()).toEqual(["a"]);
      expect(events).toEqual(["hp-select"]);
    });

    it("selects nothing again when it cleared the item that the user chose", async () => {
      const { tree } = await mount(abc());
      byId("b").click();
      render();
      tree.append(create("d"));
      await microtask();
      expect(selected()).toEqual([]);
    });

    it.each(["the same", "a new"])("forgets the choice when %s item comes back", async (which) => {
      const { tree } = await mount(abc());
      const b = byId("b");
      b.click();
      render("a");
      b.remove();
      await microtask();
      tree.append(which === "the same" ? b : create("b"));
      await microtask();
      expect(selected()).toEqual(["a"]);
    });

    it("forgets the choice when it selects another item while the chosen one is out", async () => {
      const { tree } = await mount(abc());
      byId("b").click();
      byId("b").remove();
      await microtask();
      render("a");
      tree.append(create("b"));
      await microtask();
      expect(selected()).toEqual(["a"]);
    });

    it("keeps its selection with multi-select", async () => {
      const { tree } = await mount(abc(), { "multi-select": "" });
      byId("b").click();
      byId("c").click();
      render();
      tree.append(create("d"));
      await microtask();
      expect(selected()).toEqual([]);

      byId("c").replaceWith(create("c"));
      await microtask();
      expect(selected()).toEqual([]);
    });

    describe("and an item that the user picked is out while it changes", () => {
      /** Makes the items that are missing and removes the others, as a framework does with keys. */
      const show = async (tree: HeadlessTree, ids: string[], chosen: string[]) => {
        for (const item of Array.from(tree.children)) if (!ids.includes(item.id)) item.remove();
        for (const id of ids) tree.append(byId(id) ?? create(id));
        render(...chosen);
        await microtask();
      };

      it.each<[string, string[], [string[], string[]][]]>([
        [
          "clears it",
          ["b"],
          [
            ["ac", "b"],
            ["ac", ""],
            ["abc", ""],
          ].map(split),
        ],
        [
          "clears it in the same render",
          ["b"],
          [
            ["ac", ""],
            ["abc", ""],
          ].map(split),
        ],
        [
          "picks another that is out",
          ["b"],
          [
            ["a", "b"],
            ["a", "c"],
            ["abc", "c"],
          ].map(split),
        ],
        [
          "clears all of several",
          ["b", "c"],
          [
            ["a", "bc"],
            ["a", ""],
            ["abc", ""],
          ].map(split),
        ],
        [
          "clears one of several",
          ["b", "c"],
          [
            ["c", "bc"],
            ["c", "c"],
            ["abc", "c"],
          ].map(split),
        ],
      ])("%s", async (_, clicks, renders) => {
        const multi = clicks.length > 1 ? { "multi-select": "" } : undefined;
        const { tree } = await mount(abc(), multi);
        for (const id of clicks) byId(id).click();
        for (const [ids, chosen] of renders) await show(tree, ids, chosen);
        expect(selected()).toEqual(renders.at(-1)![1]);
        expect(stops()).toHaveLength(1);
      });

      function split(texts: string[]): [string[], string[]] {
        return [[...texts[0]], [...texts[1]]];
      }

      it("clears it when it is made again in a group", async () => {
        const { tree } = await mount(abc());
        byId("b").click();
        byId("b").remove();
        tree.append(create("p", create("b")));
        render();
        await microtask();
        expect(selected()).toEqual([]);
      });
    });

    it("keeps an item cleared that `selected` of the tree names, when another arrives", async () => {
      const { tree } = await mount(abc());
      tree.selected = "b";
      render();
      tree.append(create("d"));
      await microtask();
      expect(selected()).toEqual([]);
    });

    it("a click with multi-select still counts as one after it is turned off", async () => {
      const { tree } = await mount(abc(), { "multi-select": "" });
      byId("b").click();
      tree.multiSelect = false;
      byId("b").replaceWith(create("b"));
      await microtask();
      expect(selected()).toEqual([]);
    });

    it("selects what the tree names again after a click, when the item arrives", async () => {
      const { tree } = await mount(abc());
      byId("b").click();
      // Also with the value that the click left, as an application that controls the tree does.
      for (const id of ["b", "c"]) {
        tree.selected = id;
        byId(id).replaceWith(create(id));
        await microtask();
        expect([selected(), stops()]).toEqual([[id], [id]]);
      }
    });

    it("does not choose another item with the same value when the chosen one leaves", async () => {
      const items = abc();
      items[2].value = "a";
      await mount(items);
      items[2].click();
      items[2].remove();
      await microtask();
      expect(selected()).toEqual([]);
    });

    it("with multi-select, keeps one of two items with the same value cleared", async () => {
      const items = abc();
      items[2].value = "a";
      const { tree } = await mount(items, { "multi-select": "" });
      items[0].click();
      expect(selected()).toEqual(["a", "c"]);
      render("a");
      tree.append(create("d"));
      await microtask();
      expect(selected()).toEqual(["a"]);
    });

    // As Angular does: the items are in the page before their bindings.
    it("selects an item that gets its value after it connects", async () => {
      const tree = document.createElement("hp-tree") as HeadlessTree;
      const item = document.createElement("hp-tree-item") as HeadlessTreeItem;
      tree.selected = "b";
      tree.append(create("a"), item);
      document.body.replaceChildren(tree);
      item.value = item.id = "b";
      await frame();
      expect([selected(), stops()]).toEqual([["b"], ["b"]]);
    });
  });

  it("with multi-select, `selected` gives the tab stop only when no item has it", async () => {
    const { tree } = await mount([create("a"), create("b")], { "multi-select": "" });
    byId("b").click();
    expect(tree.selected).toBe("b");
    tree.append(create("c"));
    await microtask();
    expect(stops()).toEqual(["a"]);

    await mount([create("a"), create("b")], { "multi-select": "", selected: "b" });
    expect(stops()).toEqual(["b"]);
  });

  it("is ready without a frame when an item connects after the tree", async () => {
    await mount([create("a"), create("b")]);
    // A browser connects the tree first and then the items in it. happy-dom does the opposite.
    byId("a").connectedCallback();
    expect(stops()).toEqual([]);
    await microtask();
    expect(stops()).toEqual(["a"]);
  });

  it("leaves an item alone until it is upgraded", async () => {
    const { tree } = await mount([create("a")]);
    const late = create("late");
    Object.setPrototypeOf(late, HTMLElement.prototype);
    const names = late.getAttributeNames();
    const query = vi.spyOn(tree, "querySelectorAll");
    query.mockImplementation(((selector: string) =>
      selector === "hp-tree-item" ? [byId("a"), late] : []) as never);
    Object.defineProperty(late, "parentElement", { value: tree });
    tree.selected = "late";
    expect(late.getAttributeNames()).toEqual(names);
  });

  it("has one tab stop when the one that has it goes where the keys do not reach", async () => {
    const { tree } = await mount([create("a"), create("b")], { selected: "b" });
    const wrapper = document.createElement("div");
    byId("b").replaceWith(wrapper);
    wrapper.append(create("b"));
    byId("b").setAttribute("tabindex", "0");
    tree.append(create("c"));
    await microtask();
    expect(stops()).toEqual(["a"]);
  });

  it("does nothing while it is out of the page", async () => {
    const { tree } = await mount([create("a")]);
    tree.remove();
    const item = create("b");
    tree.append(item);
    await microtask();
    expect(item.hasAttribute("aria-posinset")).toBe(false);
  });

  it("waits for a frame while the page is parsed, where each item is a change", async () => {
    const { tree } = await mount();
    const readyState = vi.spyOn(document, "readyState", "get").mockReturnValue("loading");
    const requestFrame = vi.spyOn(window, "requestAnimationFrame");
    tree.append(create("a"));
    await microtask();
    tree.append(create("b"));
    await microtask();
    expect(stops()).toEqual([]);
    // One of the tree, one of its `ListFocus`, and one of each item
    expect(requestFrame).toHaveBeenCalledTimes(4);
    await frame();
    expect(stops()).toEqual(["a"]);
    expect(places("a", "b")).toEqual(["1,1,2", "1,2,2"]);
    requestFrame.mockRestore();
    readyState.mockRestore();
  });

  it("does not write on an item before it connects", async () => {
    const item = create("b");
    document.body.innerHTML = `<hp-tree></hp-tree>`;
    document.querySelector("hp-tree")!.append(item);
    const names = item.getAttributeNames();
    expect(names.indexOf("data-hp-component")).toBeLessThan(names.indexOf("tabindex"));
  });
});
