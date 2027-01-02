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
      press("a1", "Enter");
      byId("a").expanded = false;
      byId("p").expanded = false;

      byId("p").expanded = true;
      expect(stops()).toEqual(["p"]);
      byId("a").expanded = true;
      expect(stops()).toEqual(["a1"]);
    });

    it("stays in multi-select, also with one item selected", () => {
      mount(`<hp-tree multi-select>${item("f")}${item("p", "expanded", item("a1"))}</hp-tree>`);
      press("a1", "Enter");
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
