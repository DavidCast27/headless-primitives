import { afterEach, describe, expect, it, vi } from "vitest";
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

const panelsOf = (root: Element) => [
  ...root.querySelectorAll<HeadlessResizablePanel>(":scope > hp-resizable-panel"),
];
const handleOf = (root: Element) =>
  root.querySelector<HeadlessResizableHandle>(":scope > hp-resizable-handle")!;
const sizeOf = (panel: HTMLElement) => panel.style.getPropertyValue("--hp-resizable-size");
const macrotask = () => new Promise((resolve) => setTimeout(resolve, 0));

function createPanel(attributes: Record<string, string> = {}): HeadlessResizablePanel {
  const panel = document.createElement("hp-resizable-panel") as HeadlessResizablePanel;
  Object.entries(attributes).forEach(([name, value]) => panel.setAttribute(name, value));
  return panel;
}

const createHandle = () => document.createElement("hp-resizable-handle");

function press(target: Element, key: string, init: KeyboardEventInit = {}): KeyboardEvent {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  return event;
}

// Every resize event that reaches the element, in order.
function record(element: Element) {
  const events: { type: string; detail: unknown; target: EventTarget | null }[] = [];
  for (const type of ["hp-resize", "hp-resize-end"]) {
    element.addEventListener(type, (event) =>
      events.push({ type, detail: (event as CustomEvent).detail, target: event.target }),
    );
  }
  return events;
}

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

  // Template engines write the parent's properties first and connect the result at the end.
  describe("sizes written before connecting", () => {
    const detached = () => {
      const template = document.createElement("div");
      template.innerHTML = group(PLAIN + HANDLE + PLAIN);
      const root = template.firstElementChild as HeadlessResizable;
      return { root, a: panelsOf(root)[0], b: panelsOf(root)[1] };
    };
    const limit = (panel: HeadlessResizablePanel) => {
      panel.defaultSize = 25;
      panel.minSize = 15;
      panel.collapsible = true;
    };

    it.each([
      [
        "before",
        (root: HeadlessResizable, a: HeadlessResizablePanel) => {
          root.sizes = [0, 100];
          limit(a);
        },
      ],
      [
        "after",
        (root: HeadlessResizable, a: HeadlessResizablePanel) => {
          limit(a);
          root.sizes = [0, 100];
        },
      ],
      [
        "before and after",
        (root: HeadlessResizable, a: HeadlessResizablePanel) => {
          root.sizes = [0, 100];
          limit(a);
          root.sizes = [0, 100];
        },
      ],
    ])("collapses when written %s the limits", (_, configure) => {
      const { root, a } = detached();
      configure(root, a);
      document.body.append(root);
      expect(root.sizes).toEqual([0, 100]);
      expect(a.getAttribute("data-state")).toBe("collapsed");
      press(handleOf(root), "Enter");
      expect(root.sizes).toEqual([25, 75]);
    });

    it("keeps a write that matches the unconfigured layout", () => {
      const { root, a } = detached();
      root.sizes = [50, 50];
      a.defaultSize = 30;
      document.body.append(root);
      expect(root.sizes).toEqual([50, 50]);
    });

    it("can be read before connecting", () => {
      const { root, a } = detached();
      expect(root.sizes).toEqual([]);
      root.sizes = [40, 60];
      expect(root.sizes).toEqual([40, 60]);
      const current = root.sizes;
      root.sizes = current;
      expect(root.sizes).toEqual([40, 60]);
      a.minSize = 50;
      root.sizes = [30, 70];
      expect(root.sizes).toEqual([50, 50]);
    });

    it("restores the size of an earlier write", () => {
      const { root, a } = detached();
      limit(a);
      root.sizes = [40, 60];
      root.sizes = [0, 100];
      document.body.append(root);
      press(handleOf(root), "Enter");
      expect(root.sizes).toEqual([40, 60]);
    });

    it("applies once: later changes in the document only refit", () => {
      const { root, a } = detached();
      root.sizes = [10, 90];
      document.body.append(root);
      a.minSize = 30;
      expect(root.sizes).toEqual([30, 70]);
      a.minSize = 0;
      expect(root.sizes).toEqual([30, 70]);
    });

    it("joins a panel added after the write", async () => {
      const { root } = detached();
      root.sizes = [20, 80];
      root.append(createPanel({ "default-size": "50" }));
      document.body.append(root);
      expect(root.sizes).toEqual([10, 40, 50]);
      // The write is spent: going back to two panels must not bring it back.
      panelsOf(root)[0].remove();
      await macrotask();
      expect(root.sizes).toEqual([44.4444, 55.5556]);
    });

    it("keeps the precision of a group taken out of the document", () => {
      const root = mount(THREE);
      press(handleOf(root), "ArrowRight");
      const before = panelsOf(root).map(sizeOf);
      root.remove();
      const current = root.sizes;
      root.sizes = current;
      document.body.append(root);
      expect(panelsOf(root).map(sizeOf)).toEqual(before);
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

    it("gives a copy its own panel ids, and keeps the consumer's", () => {
      const root = mount(
        group(`${PLAIN}${HANDLE}<hp-resizable-panel id="mine"></hp-resizable-panel>`),
      );
      const before = root.outerHTML;
      const copy = root.cloneNode(true) as HeadlessResizable;
      document.body.append(copy);
      const [first, second] = panelsOf(copy);
      expect(first.id).toBe(first.hpId);
      expect(second.id).toBe("mine");
      expect(handleOf(copy).getAttribute("aria-controls")).toBe(`${first.id} mine`);
      expect(root.outerHTML).toBe(before);
    });

    it("follows panel ids that change after connecting", () => {
      const root = mount(THREE);
      const [first, second] = root.querySelectorAll("hp-resizable-handle");
      const [a, b, c] = panelsOf(root);
      b.id = "middle";
      expect(first.getAttribute("aria-controls")).toBe(`${a.id} middle`);
      expect(second.getAttribute("aria-controls")).toBe(`middle ${c.id}`);

      b.removeAttribute("id");
      expect(b.id).not.toBe("");
      expect(b.id).not.toBe("middle");
      expect(first.getAttribute("aria-controls")).toBe(`${a.id} ${b.id}`);
      expect(second.getAttribute("aria-controls")).toBe(`${b.id} ${c.id}`);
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

    it("names the handle again when the consumer's label is removed", () => {
      const handle = handleOf(
        mount(group(PLAIN + HANDLE.replace(">", ' aria-label="Sidebar width">') + PLAIN)),
      );
      handle.setAttribute("aria-label", "Panel width");
      expect(handle.getAttribute("aria-label")).toBe("Panel width");
      handle.removeAttribute("aria-label");
      expect(handle.getAttribute("aria-label")).toBe("Resize");

      handle.setAttribute("aria-labelledby", "title");
      expect(handle.hasAttribute("aria-label")).toBe(false);
    });

    it("never removes a name the consumer wrote, even if it equals the default", () => {
      const handle = handleOf(mount(BASE));
      handle.setAttribute("aria-label", "Resize");
      handle.setAttribute("aria-labelledby", "title");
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

    it.each([
      ["at once", (root: HeadlessResizable, next: Element[]) => root.replaceChildren(...next)],
      [
        "one by one",
        async (root: HeadlessResizable, next: Element[]) => {
          root.replaceChildren();
          await macrotask();
          for (const child of next) root.append(child);
        },
      ],
    ])("starts from the defaults when every panel is replaced %s", async (_, replace) => {
      const root = mount(BASE);
      press(handleOf(root), "ArrowRight");
      await replace(root, [createPanel({ "default-size": "30" }), createHandle(), createPanel()]);
      expect(root.sizes).toEqual([30, 70]);
      // It is an initial layout again, so it follows the defaults.
      panelsOf(root)[0].defaultSize = 40;
      expect(root.sizes).toEqual([40, 60]);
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

  describe("keyboard", () => {
    it.each([
      ["ArrowRight", false, [26, 74]],
      ["ArrowLeft", false, [24, 76]],
      ["ArrowRight", true, [35, 65]],
      ["ArrowLeft", true, [15, 85]],
    ])("moves with %s, shift %s", (key, shiftKey, expected) => {
      const root = mount(BASE);
      const event = press(handleOf(root), key, { shiftKey });
      expect(root.sizes).toEqual(expected);
      expect(event.defaultPrevented).toBe(true);
    });

    it("ignores the vertical arrows in a horizontal group", () => {
      const root = mount(BASE);
      for (const key of ["ArrowUp", "ArrowDown"]) {
        expect(press(handleOf(root), key).defaultPrevented).toBe(false);
      }
      expect(root.sizes).toEqual([25, 75]);
    });

    it("uses the vertical arrows in a vertical group", () => {
      const root = mount(group(PANEL_A + HANDLE + PANEL_B, 'orientation="vertical"'));
      for (const key of ["ArrowLeft", "ArrowRight"]) {
        expect(press(handleOf(root), key).defaultPrevented).toBe(false);
      }
      expect(root.sizes).toEqual([25, 75]);
      expect(press(handleOf(root), "ArrowDown").defaultPrevented).toBe(true);
      expect(root.sizes).toEqual([26, 74]);
      press(handleOf(root), "ArrowUp");
      expect(root.sizes).toEqual([25, 75]);
    });

    it("mirrors right-to-left", () => {
      const root = mount(BASE);
      root.style.direction = "rtl";
      press(handleOf(root), "ArrowRight");
      expect(root.sizes).toEqual([24, 76]);
      press(handleOf(root), "ArrowLeft");
      expect(root.sizes).toEqual([25, 75]);
    });

    it("does not mirror a vertical group", () => {
      const root = mount(group(PANEL_A + HANDLE + PANEL_B, 'orientation="vertical"'));
      root.style.direction = "rtl";
      press(handleOf(root), "ArrowDown");
      expect(root.sizes).toEqual([26, 74]);
    });

    it.each([
      ["Home", [15, 85]],
      ["End", [70, 30]],
    ])("jumps to the limit with %s", (key, expected) => {
      const root = mount(BASE);
      expect(press(handleOf(root), key).defaultPrevented).toBe(true);
      expect(root.sizes).toEqual(expected);
    });

    it.each([
      ["Home", [15, 85]],
      ["End", [70, 30]],
    ])("leaves a collapsed panel for the expanded limit with %s", (key, expected) => {
      const root = mount(BASE);
      root.sizes = [0, 100];
      press(handleOf(root), key);
      expect(root.sizes).toEqual(expected);
      expect(panelsOf(root)[0].getAttribute("data-state")).toBe("expanded");
    });

    it("collapses and restores", () => {
      const root = mount(BASE);
      const [a] = panelsOf(root);
      expect(press(handleOf(root), "Enter").defaultPrevented).toBe(true);
      expect(root.sizes).toEqual([0, 100]);
      expect(a.getAttribute("data-state")).toBe("collapsed");
      expect(a.hasAttribute("data-empty")).toBe(true);
      press(handleOf(root), "Enter");
      expect(root.sizes).toEqual([25, 75]);
      expect(a.getAttribute("data-state")).toBe("expanded");
    });

    it("restores the size a write collapsed", () => {
      const root = mount(group(PANEL_A + HANDLE + PANEL_B));
      root.sizes = [40, 60];
      root.sizes = [0, 100];
      press(handleOf(root), "Enter");
      expect(root.sizes).toEqual([40, 60]);
      root.sizes = [25, 75];
      root.sizes = [0, 100];
      press(handleOf(root), "Enter");
      expect(root.sizes).toEqual([25, 75]);
    });

    it("forgets the layout of a partly rendered group when restoring", () => {
      const root = mount(group(PANEL_A));
      root.sizes = [0, 100];
      root.insertAdjacentHTML("beforeend", HANDLE + PANEL_B);
      expect(root.sizes).toEqual([0, 100]);
      press(handleOf(root), "Enter");
      expect(root.sizes).toEqual([25, 75]);
    });

    it("toggles once while Enter is held", () => {
      const root = mount(BASE);
      press(handleOf(root), "Enter");
      const repeated = press(handleOf(root), "Enter", { repeat: true });
      expect(root.sizes).toEqual([0, 100]);
      expect(repeated.defaultPrevented).toBe(true);
      press(handleOf(root), "Enter");
      expect(root.sizes).toEqual([25, 75]);
    });

    it("keeps repeating the arrows", () => {
      const root = mount(BASE);
      press(handleOf(root), "ArrowRight", { repeat: true });
      expect(root.sizes).toEqual([26, 74]);
    });

    it.each([
      ["already collapsed", true],
      ["collapsed by the write", false],
    ])("keeps the restore size of a panel %s when a write precedes a new panel", (_, first) => {
      const root = mount(group(PANEL_A + HANDLE + PLAIN));
      root.sizes = [40, 60];
      if (first) press(handleOf(root), "Enter");
      root.sizes = [0, 50, 50];
      root.append(createHandle(), createPanel());
      expect(root.sizes).toEqual([0, 50, 50]);
      press(handleOf(root), "Enter");
      expect(root.sizes).toEqual([40, 10, 50]);
    });

    it("updates ARIA", () => {
      const handle = handleOf(mount(BASE));
      press(handle, "ArrowRight");
      expect(handle.getAttribute("aria-valuenow")).toBe("26");
    });

    it.each(["ctrlKey", "altKey", "metaKey"])("ignores arrows with %s", (modifier) => {
      const root = mount(BASE);
      const event = press(handleOf(root), "ArrowRight", { [modifier]: true });
      expect(root.sizes).toEqual([25, 75]);
      expect(event.defaultPrevented).toBe(false);
      press(handleOf(root), "ArrowRight");
      expect(root.sizes).toEqual([26, 74]);
    });

    it("ignores keys from controls in panels and handles", () => {
      const root = mount(BASE);
      const input = panelsOf(root)[0].appendChild(document.createElement("input"));
      const button = handleOf(root).appendChild(document.createElement("button"));
      for (const control of [input, button]) {
        for (const key of ["ArrowRight", "Enter", "Home"]) {
          expect(press(control, key).defaultPrevented).toBe(false);
        }
      }
      expect(root.sizes).toEqual([25, 75]);
      press(handleOf(root), "ArrowRight");
      expect(root.sizes).toEqual([26, 74]);
    });

    it("respects disabled", () => {
      const root = mount(BASE);
      const handle = handleOf(root);
      handle.disabled = true;
      for (const key of ["ArrowRight", "Enter", "Home"]) {
        expect(press(handle, key).defaultPrevented).toBe(false);
      }
      expect(root.sizes).toEqual([25, 75]);
      handle.disabled = false;
      press(handle, "ArrowRight");
      expect(root.sizes).toEqual([26, 74]);
    });

    it("leaves the keys alone without two panels", () => {
      const root = mount(group(PLAIN + HANDLE));
      expect(press(handleOf(root), "ArrowRight").defaultPrevented).toBe(false);
      root.append(createPanel());
      expect(press(handleOf(root), "ArrowRight").defaultPrevented).toBe(true);
      expect(root.sizes).toEqual([51, 49]);
    });

    it("moves only the panels next to the handle", () => {
      const root = mount(THREE);
      root.sizes = [20, 30, 50];
      press(root.querySelectorAll("hp-resizable-handle")[1], "ArrowRight");
      expect(root.sizes).toEqual([20, 31, 49]);
    });

    it("skips a panel removed just before the key", () => {
      const root = mount(THREE);
      root.sizes = [20, 30, 50];
      const events = record(root);
      panelsOf(root)[1].remove();
      // Still before the observer reports the removal.
      press(handleOf(root), "ArrowRight");
      const sizes = [29.5714, 70.4286];
      expect(root.sizes).toEqual(sizes);
      expect(events.map((event) => event.detail)).toEqual([{ sizes }, { sizes }]);
    });

    it("ends the initial layout phase", () => {
      const root = mount(group(PLAIN + HANDLE + PLAIN));
      press(handleOf(root), "ArrowRight");
      panelsOf(root)[0].defaultSize = 80;
      expect(root.sizes).toEqual([51, 49]);
    });

    it("discards held sizes", () => {
      const root = mount(group(PLAIN + HANDLE + PLAIN));
      root.sizes = [10, 20, 70];
      press(handleOf(root), "ArrowRight");
      root.append(createPanel());
      expect(root.sizes).toEqual([34, 32.6667, 33.3333]);
    });

    it("still listens after reconnecting", () => {
      const root = mount(BASE);
      root.remove();
      document.body.append(root);
      const events = record(root);
      press(handleOf(root), "ArrowRight");
      expect(root.sizes).toEqual([26, 74]);
      expect(events).toHaveLength(2);
    });
  });

  // A pointer focuses the handle without a ring, and keys alone do not bring it back.
  describe("focus ring on key presses", () => {
    // happy-dom matches :focus-visible on anything that has the focus, so the tests decide.
    function mountFocused(visible: () => boolean) {
      const root = mount(BASE);
      const handle = handleOf(root);
      handle.focus();
      vi.spyOn(handle, "matches").mockImplementation(visible);
      return {
        root,
        handle,
        blur: vi.spyOn(handle, "blur"),
        focus: vi.spyOn(handle, "focus"),
      };
    }

    it.each(["ArrowRight", "Home", "Enter"])("shows the ring on %s", (key) => {
      const { root, handle, blur, focus } = mountFocused(() => false);
      press(handle, key);
      expect(root.sizes).not.toEqual([25, 75]);
      expect(blur).toHaveBeenCalledTimes(1);
      expect(focus.mock.calls).toEqual([[{ preventScroll: true, focusVisible: true }]]);
      expect(document.activeElement).toBe(handle);
    });

    it("does not blur a handle that shows its ring", () => {
      const { root, handle, blur, focus } = mountFocused(() => true);
      press(handle, "ArrowRight");
      expect(root.sizes).toEqual([26, 74]);
      expect(blur).not.toHaveBeenCalled();
      expect(focus).not.toHaveBeenCalled();
    });

    it("leaves the focus alone on keys that do nothing here", () => {
      const { handle, blur } = mountFocused(() => false);
      press(handle, "a");
      press(handle, "ArrowRight", { ctrlKey: true });
      expect(blur).not.toHaveBeenCalled();
    });

    it("works without support for :focus-visible", () => {
      const { root, handle, blur } = mountFocused(() => {
        throw new SyntaxError("unknown pseudo-class");
      });
      press(handle, "ArrowRight");
      expect(root.sizes).toEqual([26, 74]);
      expect(blur).not.toHaveBeenCalled();
    });

    it.each([
      ["removes the handle", (handle: HeadlessResizableHandle) => handle.remove()],
      ["disables the handle", (handle: HeadlessResizableHandle) => void (handle.disabled = true)],
    ])("completes the action when a blur handler %s", (_, react) => {
      const { root, handle } = mountFocused(() => false);
      const events = record(root);
      handle.addEventListener("blur", () => react(handle));
      press(handle, "ArrowRight");
      expect(root.sizes).toEqual([26, 74]);
      expect(events.map((event) => event.type)).toEqual(["hp-resize", "hp-resize-end"]);
    });

    it("does not take back the focus that a resize handler moved", () => {
      const { root, handle } = mountFocused(() => false);
      const button = document.body.appendChild(document.createElement("button"));
      root.addEventListener("hp-resize", () => button.focus());
      press(handle, "Enter");
      expect(document.activeElement).toBe(button);
    });
  });

  describe("events", () => {
    it("emits once per key", () => {
      const root = mount(BASE);
      const events = record(root);
      press(handleOf(root), "ArrowRight");
      const detail = { sizes: [26, 74] };
      expect(events).toEqual([
        { type: "hp-resize", detail, target: root },
        { type: "hp-resize-end", detail, target: root },
      ]);
    });

    it("is up to date when the events fire", () => {
      const root = mount(BASE);
      const handle = handleOf(root);
      const seen: unknown[] = [];
      for (const type of ["hp-resize", "hp-resize-end"]) {
        root.addEventListener(type, () =>
          seen.push([root.sizes, handle.getAttribute("aria-valuenow")]),
        );
      }
      press(handle, "ArrowRight");
      expect(seen).toEqual(Array(2).fill([[26, 74], "26"]));
    });

    it("rounds the event sizes", () => {
      const root = mount(THREE);
      const events = record(root);
      press(handleOf(root), "ArrowRight");
      expect(events[0].detail).toEqual({ sizes: [34.3333, 32.3333, 33.3333] });
    });

    it("stays silent without a change", () => {
      const root = mount(BASE);
      root.sizes = [15, 85];
      const events = record(root);
      expect(press(handleOf(root), "ArrowLeft").defaultPrevented).toBe(true);
      expect(events).toEqual([]);
      press(handleOf(root), "ArrowRight");
      expect(events).toHaveLength(2);
    });

    // Runs a handler inside `hp-resize`, then returns the root and what it emitted.
    function pressWithHandler(handler: (root: HeadlessResizable) => void) {
      const root = mount(THREE);
      root.sizes = [20, 30, 50];
      const events = record(root);
      root.addEventListener("hp-resize", () => handler(root), { once: true });
      press(handleOf(root), "ArrowRight");
      return { root, details: events.map((event) => event.detail) };
    }

    it("reports the panels left after the handler removes one", () => {
      const { root, details } = pressWithHandler((group) => panelsOf(group)[2].remove());
      expect(details).toEqual([{ sizes: [21, 29, 50] }, { sizes: [42, 58] }]);
      expect(panelsOf(root).map(sizeOf)).toEqual(["42", "58"]);
    });

    it("reports the panels left after the handler moves one to another group", () => {
      const other = document.createElement("hp-resizable") as HeadlessResizable;
      const { details } = pressWithHandler((group) => {
        document.body.append(other);
        other.append(panelsOf(group)[2]);
      });
      expect(details).toEqual([{ sizes: [21, 29, 50] }, { sizes: [42, 58] }]);
    });

    it("reports the sizes the handler writes", () => {
      const { details } = pressWithHandler((group) => {
        group.sizes = [40, 40, 20];
      });
      expect(details).toEqual([{ sizes: [21, 29, 50] }, { sizes: [40, 40, 20] }]);
    });

    it("finishes the key press when the handler removes the group", () => {
      const { root, details } = pressWithHandler((group) => group.remove());
      expect(root.isConnected).toBe(false);
      expect(details).toEqual([{ sizes: [21, 29, 50] }, { sizes: [21, 29, 50] }]);
    });

    it("comes only from the inner group for a nested handle", () => {
      const inner = group(PLAIN + HANDLE + PLAIN);
      const root = mount(
        group(PANEL_A + HANDLE + `<hp-resizable-panel>${inner}</hp-resizable-panel>`),
      );
      const nested = root.querySelector<HeadlessResizable>("hp-resizable")!;
      const events = record(root);
      press(handleOf(nested), "ArrowRight");
      expect(nested.sizes).toEqual([51, 49]);
      expect(root.sizes).toEqual([25, 75]);
      expect(events.map((event) => event.target)).toEqual([nested, nested]);
    });
  });

  describe("pointer", () => {
    // happy-dom has no layout: the panels report 250 and 750 px, so 10 px is 1%.
    function measure(root: Element, ...pixels: number[]) {
      panelsOf(root).forEach((panel, index) => {
        const length = pixels[index] ?? 0;
        panel.getBoundingClientRect = () => ({ width: length, height: length }) as DOMRect;
      });
    }

    function mountMeasured(html = BASE, ...pixels: number[]) {
      const root = mount(html);
      measure(root, ...(pixels.length ? pixels : [250, 750]));
      return { root, handle: handleOf(root), events: record(root) };
    }

    function pointer(target: Element, type: string, x = 0, init: PointerEventInit = {}) {
      const event = new PointerEvent(type, {
        pointerId: 1,
        button: 0,
        // Moves report the held buttons; the primary one is down for the whole drag.
        buttons: type === "pointerdown" || type === "pointermove" ? 1 : 0,
        clientX: x,
        bubbles: true,
        cancelable: true,
        ...init,
      });
      target.dispatchEvent(event);
      return event;
    }
    const down = (handle: Element, x = 250, init?: PointerEventInit) =>
      pointer(handle, "pointerdown", x, init);
    const move = (handle: Element, x: number, init?: PointerEventInit) =>
      pointer(handle, "pointermove", x, init);
    const up = (handle: Element, x = 0, init?: PointerEventInit) =>
      pointer(handle, "pointerup", x, init);

    const types = (events: { type: string }[]) => events.map((event) => event.type);
    const ends = (events: { type: string; detail: unknown }[]) =>
      events.filter((event) => event.type === "hp-resize-end").map((event) => event.detail);
    const dragging = (...elements: Element[]) =>
      elements.map((element) => element.hasAttribute("data-dragging"));

    it("drags", () => {
      const { root, handle, events } = mountMeasured();
      down(handle);
      move(handle, 280);
      move(handle, 300);
      move(handle, 300);
      expect(root.sizes).toEqual([30, 70]);
      expect(types(events)).toEqual(["hp-resize", "hp-resize"]);
      up(handle, 300);
      expect(types(events)).toEqual(["hp-resize", "hp-resize", "hp-resize-end"]);
      expect(ends(events)).toEqual([{ sizes: [30, 70] }]);
      move(handle, 400);
      up(handle, 400);
      expect(root.sizes).toEqual([30, 70]);
      expect(events).toHaveLength(3);
    });

    it("measures from the start", () => {
      const { root, handle, events } = mountMeasured();
      down(handle);
      move(handle, 300);
      move(handle, 250);
      expect(root.sizes).toEqual([25, 75]);
      up(handle, 250);
      expect(types(events)).toEqual(["hp-resize", "hp-resize"]);
    });

    it("snaps to collapsed", () => {
      const { root, handle } = mountMeasured();
      const [a] = panelsOf(root);
      down(handle);
      move(handle, 50);
      expect(root.sizes).toEqual([0, 100]);
      expect(a.getAttribute("data-state")).toBe("collapsed");
      move(handle, 100);
      expect(root.sizes).toEqual([15, 85]);
      expect(a.getAttribute("data-state")).toBe("expanded");
    });

    it("remembers the size a drag collapsed", () => {
      const { root, handle } = mountMeasured();
      down(handle);
      move(handle, 50);
      up(handle, 50);
      press(handle, "Enter");
      expect(root.sizes).toEqual([25, 75]);
    });

    it("mirrors right-to-left", () => {
      const { root, handle } = mountMeasured();
      root.style.direction = "rtl";
      down(handle);
      move(handle, 300);
      expect(root.sizes).toEqual([20, 80]);
    });

    it("drags vertically", () => {
      const { root, handle } = mountMeasured(
        group(PANEL_A + HANDLE + PANEL_B, 'orientation="vertical"'),
      );
      root.style.direction = "rtl";
      panelsOf(root).forEach((panel, index) => {
        const height = [250, 750][index];
        panel.getBoundingClientRect = () => ({ width: 40, height }) as DOMRect;
      });
      down(handle, 0, { clientY: 250 });
      move(handle, 500, { clientY: 250 });
      expect(root.sizes).toEqual([25, 75]);
      move(handle, 0, { clientY: 300 });
      expect(root.sizes).toEqual([30, 70]);
    });

    it("measures against every panel of the group", () => {
      const { root, handle } = mountMeasured(THREE, 200, 200, 600);
      down(handle);
      move(handle, 300);
      expect(root.sizes).toEqual([38.3333, 28.3333, 33.3333]);
    });

    // Rendered panels share the whole space, although their sizes add up to less than 100.
    it("follows the pointer while another panel is not rendered", () => {
      const html = group(
        '<hp-resizable-panel default-size="40"></hp-resizable-panel>' +
          HANDLE +
          '<hp-resizable-panel default-size="30"></hp-resizable-panel>' +
          HANDLE +
          '<hp-resizable-panel default-size="30"></hp-resizable-panel>',
      );
      const { root } = mountMeasured(html, 0, 500, 500);
      const second = root.querySelectorAll("hp-resizable-handle")[1];
      down(second, 500);
      move(second, 600);
      // 600 and 400 of the 1000 px that the remaining 60% takes.
      expect(root.sizes).toEqual([40, 36, 24]);
    });

    it("measures against 100% when the missing panel is at size 0", () => {
      const { root, handle } = mountMeasured(THREE, 0, 500, 500);
      root.sizes = [0, 50, 50];
      const second = root.querySelectorAll("hp-resizable-handle")[1];
      down(second, 500);
      move(second, 600);
      expect(root.sizes).toEqual([0, 60, 40]);
      up(second, 600);
      measure(root, 0, 600, 400);
      down(handle, 0);
      move(handle, 100);
      expect(root.sizes).toEqual([10, 50, 40]);
    });

    it("starts only with the primary button", () => {
      const { root, handle } = mountMeasured();
      down(handle, 250, { button: 2 });
      move(handle, 300);
      expect(root.sizes).toEqual([25, 75]);
      expect(dragging(root, handle)).toEqual([false, false]);
      down(handle);
      move(handle, 300);
      expect(root.sizes).toEqual([30, 70]);
    });

    it("does not start on a disabled handle", () => {
      const { root, handle } = mountMeasured();
      handle.disabled = true;
      expect(down(handle).defaultPrevented).toBe(false);
      move(handle, 300);
      expect(root.sizes).toEqual([25, 75]);
      handle.disabled = false;
      expect(down(handle).defaultPrevented).toBe(true);
      move(handle, 300);
      expect(root.sizes).toEqual([30, 70]);
    });

    it("does not start without two panels", () => {
      const { root, handle } = mountMeasured(group(PLAIN + HANDLE), 500);
      down(handle);
      expect(dragging(root, handle)).toEqual([false, false]);
      root.append(createPanel());
      measure(root, 500, 500);
      down(handle);
      expect(dragging(root, handle)).toEqual([true, true]);
    });

    it("focuses and marks", () => {
      const { root, handle } = mountMeasured();
      down(handle);
      expect(document.activeElement).toBe(handle);
      expect(dragging(root, handle)).toEqual([true, true]);
      up(handle);
      expect(dragging(root, handle)).toEqual([false, false]);
    });

    it("captures the pointer", () => {
      const { handle } = mountMeasured();
      const capture = vi.fn();
      handle.setPointerCapture = capture;
      down(handle, 250, { pointerId: 7 });
      expect(capture).toHaveBeenCalledWith(7);
    });

    it.each([
      ["is missing", undefined],
      [
        "throws",
        () => {
          throw new Error("InvalidPointerId");
        },
      ],
    ])("drags when pointer capture %s", (_, capture) => {
      const { root, handle } = mountMeasured();
      handle.setPointerCapture = capture as unknown as (id: number) => void;
      down(handle);
      move(handle, 300);
      expect(root.sizes).toEqual([30, 70]);
    });

    it("keeps the first drag", () => {
      const { root, handle, events } = mountMeasured(THREE, 250, 250, 500);
      const second = root.querySelectorAll("hp-resizable-handle")[1];
      down(handle);
      for (const other of [handle, second]) {
        down(other, 0, { pointerId: 2 });
        move(other, 500, { pointerId: 2 });
        up(other, 500, { pointerId: 2 });
        pointer(other, "pointercancel", 500, { pointerId: 2 });
      }
      expect(events).toEqual([]);
      expect(dragging(root, handle, second)).toEqual([true, true, false]);
      move(handle, 300);
      expect(root.sizes).toEqual([38.3333, 28.3333, 33.3333]);
    });

    it.each([
      ["pointercancel", (handle: HTMLElement) => void pointer(handle, "pointercancel")],
      ["lost capture", (handle: HTMLElement) => void pointer(handle, "lostpointercapture")],
      ["disabled", (handle: HeadlessResizableHandle) => void (handle.disabled = true)],
      ["handle removal", (handle: HTMLElement) => handle.remove()],
    ])("ends on %s", (_, end) => {
      const { root, handle, events } = mountMeasured();
      down(handle);
      move(handle, 300);
      end(handle);
      expect(dragging(root, handle)).toEqual([false, false]);
      move(handle, 400);
      up(handle, 400);
      expect(root.sizes).toEqual([30, 70]);
      expect(ends(events)).toEqual([{ sizes: [30, 70] }]);
    });

    // A release outside the handle goes unheard when the capture failed.
    it("ends on a move with no button pressed", () => {
      const { root, handle, events } = mountMeasured();
      down(handle);
      move(handle, 300);
      move(handle, 400, { buttons: 0 });
      expect(dragging(root, handle)).toEqual([false, false]);
      expect(root.sizes).toEqual([30, 70]);
      expect(ends(events)).toEqual([{ sizes: [30, 70] }]);
    });

    it("ends when the primary button is released while another one is held", () => {
      const { root, handle, events } = mountMeasured();
      down(handle);
      move(handle, 300, { buttons: 3 });
      move(handle, 400, { buttons: 2 });
      expect(dragging(root, handle)).toEqual([false, false]);
      expect(root.sizes).toEqual([30, 70]);
      expect(ends(events)).toEqual([{ sizes: [30, 70] }]);
    });

    it("focuses without scrolling or showing the focus ring", () => {
      const { handle } = mountMeasured();
      const focus = vi.spyOn(handle, "focus");
      down(handle);
      expect(focus).toHaveBeenCalledWith({ preventScroll: true, focusVisible: false });
    });

    // Limits that cannot hold together: fitting the dragged layout again would move it.
    describe("with contradictory limits", () => {
      const tight = '<hp-resizable-panel min-size="100"></hp-resizable-panel>';
      const HTML = group(
        '<hp-resizable-panel default-size="50" min-size="80" collapsible></hp-resizable-panel>' +
          HANDLE +
          PLAIN +
          tight +
          tight,
      );
      const COLLAPSED = [0, 28.5714, 35.7143, 35.7143];
      const mountTight = () => mountMeasured(HTML, 286, 0, 357, 357);

      it.each([
        ["release", (handle: HTMLElement) => void up(handle, 240)],
        ["pointercancel", (handle: HTMLElement) => void pointer(handle, "pointercancel")],
        ["disabling", (handle: HeadlessResizableHandle) => void (handle.disabled = true)],
        ["handle removal", (handle: HTMLElement) => handle.remove()],
      ])("keeps the dragged sizes on %s", async (_, end) => {
        const { root, handle, events } = mountTight();
        await macrotask(); // the refresh queued on connect refits, so let it run first
        down(handle);
        move(handle, 240);
        expect(root.sizes).toEqual(COLLAPSED);
        end(handle);
        await macrotask();
        expect(root.sizes).toEqual(COLLAPSED);
        expect(ends(events)).toEqual([{ sizes: COLLAPSED }]);
      });

      it("reports and keeps what a key press did", () => {
        const { root, handle, events } = mountTight();
        press(handle, "Enter");
        expect(root.sizes).toEqual(COLLAPSED);
        expect(events.map((event) => event.detail)).toEqual([
          { sizes: COLLAPSED },
          { sizes: COLLAPSED },
        ]);
      });

      it("does not refit on a key press that changes nothing", () => {
        const { root, handle } = mountTight();
        down(handle);
        move(handle, 240);
        up(handle, 240);
        press(handle, "ArrowRight");
        expect(root.sizes).toEqual(COLLAPSED);
      });
    });

    it("reports the order a resize handler leaves", () => {
      const { root, handle, events } = mountMeasured();
      root.addEventListener("hp-resize", () => root.append(panelsOf(root)[0]), { once: true });
      press(handle, "ArrowRight");
      expect(ends(events)).toEqual([{ sizes: [74, 26] }]);
    });

    // Touch captures the touched child; moving the capture to the handle bubbles this from it.
    it("keeps dragging when a child of the handle loses the capture", () => {
      const { root, handle, events } = mountMeasured();
      const grip = handle.appendChild(document.createElement("span"));
      down(grip);
      pointer(grip, "lostpointercapture");
      expect(dragging(root, handle)).toEqual([true, true]);
      move(grip, 300);
      expect(root.sizes).toEqual([30, 70]);
      expect(ends(events)).toEqual([]);
    });

    it("drags from a child of the handle", () => {
      const { root, handle, events } = mountMeasured();
      const grip = handle.appendChild(document.createElement("span"));
      down(grip);
      expect(dragging(root, handle)).toEqual([true, true]);
      move(grip, 300);
      up(grip, 300);
      expect(root.sizes).toEqual([30, 70]);
      expect(dragging(root, handle)).toEqual([false, false]);
      expect(ends(events)).toEqual([{ sizes: [30, 70] }]);
    });

    it("keeps dragging when another handle is removed or disabled", () => {
      const { root, handle } = mountMeasured(THREE, 250, 250, 500);
      const second = root.querySelectorAll<HeadlessResizableHandle>("hp-resizable-handle")[1];
      down(handle);
      second.disabled = true;
      second.remove();
      move(handle, 300);
      expect(root.sizes).toEqual([38.3333, 28.3333, 33.3333]);
    });

    it("ends silently with the root", () => {
      const { root, handle, events } = mountMeasured();
      down(handle);
      move(handle, 300);
      events.length = 0;
      root.remove();
      expect(events).toEqual([]);
      expect(dragging(root, handle)).toEqual([false, false]);
      document.body.append(root);
      move(handle, 400);
      up(handle, 400);
      expect(root.sizes).toEqual([30, 70]);
      expect(events).toEqual([]);
    });

    // A browser disconnects and reconnects a moved element while it is already in place.
    it("ends silently when the root moves", () => {
      const { root, handle, events } = mountMeasured();
      down(handle);
      move(handle, 300);
      events.length = 0;
      root.disconnectedCallback();
      handle.disconnectedCallback();
      root.connectedCallback();
      handle.connectedCallback();
      expect(events).toEqual([]);
      expect(dragging(root, handle)).toEqual([false, false]);
      down(handle);
      move(handle, 300);
      expect(root.sizes).toEqual([35, 65]);
      expect(types(events)).toEqual(["hp-resize"]);
    });

    it("continues after a write", () => {
      const { root, handle } = mountMeasured();
      down(handle);
      move(handle, 300);
      root.sizes = [50, 50];
      move(handle, 310);
      expect(root.sizes).toEqual([51, 49]);
    });

    it("continues after a key press", () => {
      const { root, handle } = mountMeasured();
      down(handle);
      move(handle, 300);
      press(handle, "ArrowRight");
      move(handle, 310);
      expect(root.sizes).toEqual([32, 68]);
    });

    it("continues after a limit change that keeps the sizes", () => {
      const { root, handle } = mountMeasured();
      down(handle);
      move(handle, 800);
      expect(root.sizes).toEqual([70, 30]);
      panelsOf(root)[1].minSize = 10;
      move(handle, 810);
      expect(root.sizes).toEqual([71, 29]);
    });

    it("does not restart the measurement when a panel id changes", () => {
      const { root, handle } = mountMeasured();
      down(handle);
      move(handle, 800);
      expect(root.sizes).toEqual([70, 30]);
      panelsOf(root)[0].id = "renamed";
      root.sizes = [70, 30]; // refreshes the group without changing it
      move(handle, 750);
      expect(root.sizes).toEqual([70, 30]);
    });

    it("continues after a panel is added", () => {
      const { root, handle } = mountMeasured();
      down(handle);
      move(handle, 300);
      root.append(createPanel({ "default-size": "20" }));
      expect(root.sizes).toEqual([24, 56, 20]);
      measure(root, 240, 560, 200);
      move(handle, 310);
      expect(root.sizes).toEqual([25, 55, 20]);
    });

    it("tolerates controlled usage", () => {
      const run = (controlled: boolean) => {
        const { root, handle, events } = mountMeasured(THREE, 333, 333, 334);
        if (controlled) {
          root.addEventListener("hp-resize", (event) => {
            root.sizes = (event as CustomEvent<{ sizes: number[] }>).detail.sizes;
          });
        }
        down(handle);
        for (const x of [257, 263, 299, 251]) move(handle, x);
        up(handle, 251);
        return { sizes: panelsOf(root).map(sizeOf), events: events.map((event) => event.detail) };
      };
      const plain = run(false);
      expect(plain.events).toHaveLength(5);
      expect(run(true)).toEqual(plain);
    });

    it.each([
      ["before the removal is observed", false],
      ["after the removal is observed", true],
    ])("ends when its panel is removed, moving %s", async (_, wait) => {
      const { root, handle, events } = mountMeasured(THREE, 250, 250, 500);
      root.sizes = [20, 30, 50];
      down(handle);
      move(handle, 300);
      panelsOf(root)[1].remove();
      if (wait) await macrotask();
      move(handle, 400);
      const sizes = root.sizes;
      move(handle, 500);
      up(handle, 500);
      expect(root.sizes).toEqual(sizes);
      expect(sizes).toEqual([33.3333, 66.6667]);
      expect(dragging(root, handle)).toEqual([false, false]);
      expect(ends(events)).toEqual([{ sizes }]);
    });

    it("keeps dragging when another panel is removed", () => {
      const { root, handle } = mountMeasured(THREE, 250, 250, 500);
      root.sizes = [20, 30, 50];
      down(handle);
      panelsOf(root)[2].remove();
      move(handle, 250);
      expect(dragging(handle)).toEqual([true]);
      move(handle, 300);
      expect(root.sizes).toEqual([50, 50]);
    });

    it("emits no end when only a write changed the sizes", () => {
      const { root, handle, events } = mountMeasured();
      down(handle);
      root.sizes = [50, 50];
      up(handle);
      expect(events).toEqual([]);
    });

    it("compares the end with the sizes the drag started at", () => {
      const { root, handle, events } = mountMeasured();
      down(handle);
      move(handle, 300);
      root.sizes = [25, 75];
      up(handle, 300);
      expect(types(events)).toEqual(["hp-resize"]);
    });

    it("never yields NaN", () => {
      const { root, handle, events } = mountMeasured(BASE, 0, 0);
      down(handle);
      move(handle, 300);
      expect(root.sizes).toEqual([25, 75]);
      expect(events).toEqual([]);
      measure(root, 250, 750);
      move(handle, 300);
      expect(root.sizes).toEqual([30, 70]);
    });

    // Scaled to add up to 100, the first panel sits below its collapse midpoint.
    it("never resizes on a plain click, even with contradictory limits", () => {
      const tight = '<hp-resizable-panel min-size="100"></hp-resizable-panel>';
      const { root, handle, events } = mountMeasured(
        group(
          '<hp-resizable-panel default-size="50" min-size="80" collapsible></hp-resizable-panel>' +
            HANDLE +
            PLAIN +
            tight +
            tight,
        ),
        286,
        0,
        357,
        357,
      );
      const before = root.sizes;
      expect(before).toEqual([28.5714, 0, 35.7143, 35.7143]);
      down(handle);
      move(handle, 250);
      up(handle, 250);
      expect(root.sizes).toEqual(before);
      expect(events).toEqual([]);

      down(handle);
      move(handle, 240);
      expect(root.sizes[0]).toBe(0);
      move(handle, 250);
      expect(root.sizes).toEqual(before);
    });

    it.each([
      [
        "writes sizes",
        (root: HeadlessResizable) => void (root.sizes = [50, 50]),
        [51, 49],
        [51, 49],
      ],
      [
        "disables the handle",
        (root: HeadlessResizable) => void (handleOf(root).disabled = true),
        [30, 70],
        [30, 70],
      ],
      [
        "removes the handle",
        (root: HeadlessResizable) => handleOf(root).remove(),
        [30, 70],
        [30, 70],
      ],
      ["removes a panel", (root: HeadlessResizable) => panelsOf(root)[1].remove(), [100], [100]],
      ["removes the root", (root: HeadlessResizable) => root.remove(), [30, 70], [30, 70]],
    ])("survives a resize handler that %s", (name, handler, atEnd, after) => {
      const { root, handle, events } = mountMeasured();
      root.addEventListener("hp-resize", () => handler(root), { once: true });
      down(handle);
      move(handle, 300);
      move(handle, 310);
      up(handle, 310);
      expect(root.sizes).toEqual(after);
      expect(dragging(root, handle)).toEqual([false, false]);
      expect(ends(events)).toEqual(name === "removes the root" ? [] : [{ sizes: atEnd }]);
    });
  });
});
