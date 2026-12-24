import { afterEach, describe, expect, it } from "vitest";
import "./index.js";
import type {
  HeadlessResizable,
  HeadlessResizableHandle,
  HeadlessResizablePanel,
} from "./index.js";

const HANDLE = "<hp-resizable-handle></hp-resizable-handle>";
const PANEL_A =
  '<hp-resizable-panel default-size="25" min-size="15" collapsible></hp-resizable-panel>';
const PANEL_B = '<hp-resizable-panel min-size="30"></hp-resizable-panel>';
const PLAIN = "<hp-resizable-panel></hp-resizable-panel>";

const group = (children: string, attributes = "") =>
  `<hp-resizable ${attributes}>${children}</hp-resizable>`;
const BASE = group(PANEL_A + HANDLE + PANEL_B);
const THREE = group(PLAIN + HANDLE + PLAIN + HANDLE + PLAIN);

function mount(html: string): HeadlessResizable {
  document.body.innerHTML = html;
  return document.body.firstElementChild as HeadlessResizable;
}

// happy-dom matches nothing with ":scope >", so direct children are filtered by hand.
const childrenOf = <T extends Element>(root: Element, tag: string) =>
  Array.from(root.children).filter((child) => child.localName === tag) as T[];
const panelsOf = (root: Element) => childrenOf<HeadlessResizablePanel>(root, "hp-resizable-panel");
const handleOf = (root: Element) =>
  childrenOf<HeadlessResizableHandle>(root, "hp-resizable-handle")[0];
const sizeOf = (panel: HTMLElement) => panel.style.getPropertyValue("--hp-resizable-size");
const macrotask = () => new Promise((resolve) => setTimeout(resolve, 0));

function createPanel(attributes: Record<string, string> = {}): HeadlessResizablePanel {
  const panel = document.createElement("hp-resizable-panel") as HeadlessResizablePanel;
  Object.entries(attributes).forEach(([name, value]) => panel.setAttribute(name, value));
  return panel;
}

const createHandle = () => document.createElement("hp-resizable-handle");

describe("hp-resizable", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  describe("sizes", () => {
    it("applies default sizes", () => {
      const root = mount(BASE);
      expect(root.sizes).toEqual([25, 75]);
      expect(sizeOf(panelsOf(root)[0])).toBe("25");
    });

    it("rounds public sizes", () => {
      expect(mount(THREE).sizes).toEqual([33.3333, 33.3333, 33.3333]);
    });

    it("returns a copy", () => {
      const root = mount(BASE);
      root.sizes[0] = 99;
      expect(root.sizes).toEqual([25, 75]);
    });

    it("fits written sizes silently", () => {
      const root = mount(BASE);
      const events: string[] = [];
      for (const name of ["hp-resize", "hp-resize-end"]) {
        root.addEventListener(name, () => events.push(name));
      }
      root.sizes = [10, 90];
      expect(root.sizes).toEqual([15, 85]);
      expect(events).toEqual([]);
    });

    it.each([[[NaN, 100]], [[-1, 101]], [[Infinity, 0]]])("ignores the bad array %j", (value) => {
      const root = mount(BASE);
      root.sizes = value;
      expect(root.sizes).toEqual([25, 75]);
    });

    it("ignores the current value", () => {
      const root = mount(THREE);
      const before = panelsOf(root).map(sizeOf);
      const current = root.sizes;
      root.sizes = current;
      expect(panelsOf(root).map(sizeOf)).toEqual(before);
    });

    it("keeps precision when the rounded values are written back", () => {
      const root = mount(
        group(
          '<hp-resizable-panel default-size="12.345678"></hp-resizable-panel>' + HANDLE + PLAIN,
        ),
      );
      const current = root.sizes;
      expect(current).toEqual([12.3457, 87.6543]);
      root.sizes = current;
      expect(sizeOf(panelsOf(root)[0])).toBe("12.345678");
    });

    it("keeps following the defaults after writing the current value", () => {
      const root = mount(group(PLAIN + HANDLE + PLAIN));
      const current = root.sizes;
      root.sizes = current;
      panelsOf(root)[0].defaultSize = 80;
      expect(root.sizes).toEqual([80, 20]);
    });

    it("holds early sizes", () => {
      const root = mount(group(""));
      root.sizes = [40, 60];
      root.append(createPanel(), createHandle(), createPanel());
      expect(root.sizes).toEqual([40, 60]);
    });

    it("drops held sizes on a newer assignment", () => {
      const root = mount(group(PLAIN));
      root.sizes = [40, 60];
      root.sizes = [100];
      root.append(createHandle(), createPanel());
      expect(root.sizes).toEqual([50, 50]);
    });

    it("counts a panel hidden from the start", () => {
      const hidden = PANEL_A.replace("collapsible", "collapsible hidden");
      expect(mount(group(hidden + HANDLE + PANEL_B)).sizes).toEqual([25, 75]);
    });

    it("counts a panel hidden later", () => {
      const root = mount(BASE);
      panelsOf(root)[0].hidden = true;
      // `hidden` is not observed, so a write forces the recompute.
      root.sizes = [40, 60];
      expect(root.sizes).toEqual([40, 60]);
    });
  });

  describe("separator", () => {
    it("exposes the separator", () => {
      const root = mount(BASE);
      const handle = handleOf(root);
      const [a, b] = panelsOf(root);
      expect(a.id).not.toBe("");
      expect(b.id).not.toBe("");
      expect(handle.getAttribute("role")).toBe("separator");
      expect(handle.getAttribute("tabindex")).toBe("0");
      expect(handle.getAttribute("aria-valuenow")).toBe("25");
      expect(handle.getAttribute("aria-valuemin")).toBe("0");
      expect(handle.getAttribute("aria-valuemax")).toBe("70");
      expect(handle.getAttribute("aria-controls")).toBe(`${a.id} ${b.id}`);
    });

    it("rounds the ARIA values to integers", () => {
      const handle = handleOf(mount(THREE));
      expect(handle.getAttribute("aria-valuenow")).toBe("33");
      expect(handle.getAttribute("aria-valuemax")).toBe("67");
    });

    it("describes the bar orientation", () => {
      const root = mount(BASE);
      const parts = () => [root, ...panelsOf(root), handleOf(root)];
      expect(handleOf(root).getAttribute("aria-orientation")).toBe("vertical");
      expect(parts().map((el) => el.getAttribute("data-orientation"))).toEqual(
        Array(4).fill("horizontal"),
      );

      root.setAttribute("orientation", "vertical");
      expect(handleOf(root).getAttribute("aria-orientation")).toBe("horizontal");
      expect(parts().map((el) => el.getAttribute("data-orientation"))).toEqual(
        Array(4).fill("vertical"),
      );
    });

    it("falls back for a bad orientation", () => {
      const root = mount(group(PANEL_A + HANDLE + PANEL_B, 'orientation="diagonal"'));
      expect(root.orientation).toBe("horizontal");
      expect(root.getAttribute("data-orientation")).toBe("horizontal");
    });

    it("keeps consumer ids and labels", () => {
      const root = mount(
        group(
          '<hp-resizable-panel id="left"></hp-resizable-panel>' +
            '<hp-resizable-handle aria-label="Sidebar width"></hp-resizable-handle>' +
            PLAIN +
            '<hp-resizable-handle aria-labelledby="title"></hp-resizable-handle>' +
            PLAIN,
        ),
      );
      const [first, second] = root.querySelectorAll("hp-resizable-handle");
      expect(panelsOf(root)[0].id).toBe("left");
      expect(first.getAttribute("aria-label")).toBe("Sidebar width");
      expect(second.getAttribute("aria-labelledby")).toBe("title");
      expect(second.hasAttribute("aria-label")).toBe(false);
    });

    it("names an unnamed handle", () => {
      expect(handleOf(mount(BASE)).getAttribute("aria-label")).toBe("Resize");
    });

    it("adjusts the default name to labels set after connecting", () => {
      const handle = handleOf(mount(BASE));
      handle.setAttribute("aria-labelledby", "title");
      expect(handle.hasAttribute("aria-label")).toBe(false);
      handle.removeAttribute("aria-labelledby");
      expect(handle.getAttribute("aria-label")).toBe("Resize");
    });

    it("disables the handle", () => {
      const root = mount(BASE);
      const handle = handleOf(root);
      handle.disabled = true;
      expect(handle.hasAttribute("tabindex")).toBe(false);
      expect(handle.getAttribute("aria-disabled")).toBe("true");
      expect(handle.hasAttribute("data-disabled")).toBe(true);
      root.sizes = [40, 60];
      expect(root.sizes).toEqual([40, 60]);

      handle.disabled = false;
      expect(handle.getAttribute("tabindex")).toBe("0");
      expect(handle.hasAttribute("aria-disabled")).toBe(false);
      expect(handle.hasAttribute("data-disabled")).toBe(false);
    });

    it("handles without two panels", () => {
      const root = mount(group(PLAIN + HANDLE));
      const handle = handleOf(root);
      expect(handle.hasAttribute("tabindex")).toBe(false);
      expect(handle.getAttribute("aria-disabled")).toBe("true");
      expect(handle.hasAttribute("data-disabled")).toBe(true);
      expect(handle.hasAttribute("aria-controls")).toBe(false);
    });

    it("drops the separator values when a side loses its panel", async () => {
      const root = mount(BASE);
      panelsOf(root)[1].remove();
      await macrotask();
      const handle = handleOf(root);
      expect(handle.hasAttribute("data-disabled")).toBe(true);
      for (const name of ["aria-controls", "aria-valuenow", "aria-valuemin", "aria-valuemax"]) {
        expect(handle.hasAttribute(name)).toBe(false);
      }
    });

    it("marks each element with its component name", () => {
      const root = mount(BASE);
      expect(
        [root, panelsOf(root)[0], handleOf(root)].map((el) => el.getAttribute("data-hp-component")),
      ).toEqual(["resizable", "resizable-panel", "resizable-handle"]);
    });
  });

  describe("collapsed and empty panels", () => {
    it("collapses through sizes", () => {
      const root = mount(BASE);
      const [a, b] = panelsOf(root);
      root.sizes = [0, 100];
      expect(a.getAttribute("data-state")).toBe("collapsed");
      expect(a.hasAttribute("data-empty")).toBe(true);
      expect(b.getAttribute("data-state")).toBe("expanded");
      expect(b.hasAttribute("data-empty")).toBe(false);
    });

    it("marks any empty panel", () => {
      const root = mount(group(PLAIN + HANDLE + PLAIN));
      const [a] = panelsOf(root);
      root.sizes = [0, 100];
      expect(a.hasAttribute("data-empty")).toBe(true);
      expect(a.getAttribute("data-state")).toBe("expanded");
      root.sizes = [50, 50];
      expect(a.hasAttribute("data-empty")).toBe(false);
    });
  });

  describe("configuration", () => {
    it("treats properties like attributes", () => {
      for (const setBefore of [true, false]) {
        const root = mount(group(""));
        const panel = createPanel();
        const configure = () => {
          panel.defaultSize = 30;
          panel.minSize = 20;
        };
        if (setBefore) configure();
        root.append(panel, createHandle(), createPanel());
        if (!setBefore) configure();

        expect(root.sizes).toEqual([30, 70]);
        root.sizes = [0, 100];
        expect(root.sizes).toEqual([20, 80]);
      }
    });

    it("refits on limit change", () => {
      const root = mount(BASE);
      panelsOf(root)[0].setAttribute("min-size", "50");
      expect(root.sizes).toEqual([50, 50]);
    });

    it("refits on every limit property", () => {
      const root = mount(BASE);
      const [a] = panelsOf(root);
      a.maxSize = 20;
      expect(root.sizes).toEqual([20, 80]);
      root.sizes = [0, 100];
      a.collapsedSize = 5;
      expect(root.sizes).toEqual([5, 95]);
      a.collapsible = false;
      expect(root.sizes).toEqual([15, 85]);
      expect(a.getAttribute("data-state")).toBe("expanded");
    });

    it("falls back to the defaults for invalid or missing numbers", () => {
      const panel = createPanel({
        "default-size": "",
        "min-size": "abc",
        "max-size": "",
        "collapsed-size": "abc",
      });
      expect([panel.defaultSize, panel.minSize, panel.maxSize, panel.collapsedSize]).toEqual([
        null,
        0,
        100,
        0,
      ]);
      panel.setAttribute("max-size", "40");
      panel.removeAttribute("max-size");
      expect(panel.maxSize).toBe(100);
    });
  });

  describe("children", () => {
    it("lays out panels rendered one at a time", () => {
      const root = mount(group(""));
      for (const size of ["25", "50", "25"]) root.append(createPanel({ "default-size": size }));
      expect(root.sizes).toEqual([25, 50, 25]);
    });

    it("adds after the first write", () => {
      const root = mount(group(PLAIN + HANDLE + PLAIN));
      root.sizes = [50, 50];
      root.append(createPanel({ "default-size": "20" }));
      expect(root.sizes).toEqual([40, 40, 20]);
    });

    it("removes a panel", async () => {
      const root = mount(THREE);
      root.sizes = [25, 25, 50];
      panelsOf(root)[2].remove();
      await macrotask();
      expect(root.sizes).toEqual([50, 50]);
    });

    it("reorders", async () => {
      const root = mount(group(PLAIN + HANDLE + PLAIN));
      root.sizes = [40, 60];
      const [a, b] = panelsOf(root);
      root.insertBefore(b, a);
      // happy-dom runs no connect callbacks on a move; only the observer reports it.
      await macrotask();
      expect(root.sizes).toEqual([60, 40]);
    });

    it("stops writing to a panel that moved away", () => {
      const root = mount(BASE);
      const [a] = panelsOf(root);
      document.body.append(a);
      // Still before the observer reports the removal.
      root.orientation = "vertical";
      expect(a.getAttribute("data-orientation")).toBe("horizontal");
      expect(panelsOf(root)[0].getAttribute("data-orientation")).toBe("vertical");
    });

    it("compares written sizes with the panels still there", () => {
      const root = mount(THREE);
      root.sizes = [20, 30, 50];
      panelsOf(root)[2].remove();
      // Still before the observer reports the removal: this is a write for three panels.
      root.sizes = [20, 30, 50];
      root.append(createPanel());
      expect(root.sizes).toEqual([20, 30, 50]);
    });

    it("isolates nested groups", () => {
      const inner = group(PLAIN + HANDLE + PLAIN, 'orientation="vertical"');
      const root = mount(
        group(PANEL_A + HANDLE + `<hp-resizable-panel>${inner}</hp-resizable-panel>`),
      );
      const nested = root.querySelector<HeadlessResizable>("hp-resizable")!;
      expect(root.sizes).toHaveLength(2);
      nested.sizes = [10, 90];
      expect(nested.sizes).toEqual([10, 90]);
      expect(root.sizes).toEqual([25, 75]);
      expect(panelsOf(nested)[0].getAttribute("data-orientation")).toBe("vertical");
    });

    it("survives reconnection", async () => {
      const root = mount(BASE);
      root.sizes = [40, 60];
      root.remove();
      document.body.append(root);
      expect(root.sizes).toEqual([40, 60]);
      // The observer is watching again.
      panelsOf(root)[1].remove();
      await macrotask();
      expect(root.sizes).toEqual([100]);
    });
  });
});
