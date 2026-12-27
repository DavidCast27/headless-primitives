import { describe, it, expect, beforeEach, vi } from "vitest";

// Import the components to register them
import "./accordion.js";

describe("Accordion", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  describe("HeadlessAccordion", () => {
    it("should register custom elements", () => {
      expect(customElements.get("hp-accordion")).toBeDefined();
      expect(customElements.get("hp-accordion-item")).toBeDefined();
      expect(customElements.get("hp-accordion-trigger")).toBeDefined();
      expect(customElements.get("hp-accordion-content")).toBeDefined();
    });

    it("should initialize with default attributes", () => {
      const accordion = document.createElement("hp-accordion") as any;
      document.body.appendChild(accordion);

      expect(accordion.singlePanel).toBe(false);
      expect(accordion.disabled).toBe(false);
    });

    it("should handle single-panel attribute", () => {
      const accordion = document.createElement("hp-accordion") as any;
      accordion.setAttribute("single-panel", "");
      document.body.appendChild(accordion);

      expect(accordion.singlePanel).toBe(true);
      expect(accordion.hasAttribute("single-panel")).toBe(true);
    });

    it("should handle disabled attribute", () => {
      const accordion = document.createElement("hp-accordion") as any;
      accordion.setAttribute("disabled", "");
      document.body.appendChild(accordion);

      expect(accordion.disabled).toBe(true);
      expect(accordion.hasAttribute("disabled")).toBe(true);
    });
  });

  describe("HeadlessAccordionItem", () => {
    it("should initialize with default attributes", () => {
      const item = document.createElement("hp-accordion-item") as any;
      document.body.appendChild(item);

      expect(item.open).toBe(false);
      expect(item.disabled).toBe(false);
      expect(item.value).toBeDefined();
    });

    it("should handle open attribute", () => {
      const item = document.createElement("hp-accordion-item") as any;
      item.setAttribute("open", "");
      document.body.appendChild(item);

      expect(item.open).toBe(true);
      expect(item.hasAttribute("open")).toBe(true);
    });

    it("should handle disabled attribute", () => {
      const item = document.createElement("hp-accordion-item") as any;
      item.setAttribute("disabled", "");
      document.body.appendChild(item);

      expect(item.disabled).toBe(true);
      expect(item.hasAttribute("disabled")).toBe(true);
    });

    it("should handle value attribute", () => {
      const item = document.createElement("hp-accordion-item") as any;
      item.setAttribute("value", "test-value");
      document.body.appendChild(item);

      expect(item.value).toBe("test-value");
    });

    it("should sync ARIA on trigger synchronously when open property changes (ADR 0011)", () => {
      const item = document.createElement("hp-accordion-item") as any;
      const trigger = document.createElement("hp-accordion-trigger");
      const content = document.createElement("hp-accordion-content");
      item.appendChild(trigger);
      item.appendChild(content);
      document.body.appendChild(item);

      // Initially closed
      expect(trigger.getAttribute("aria-expanded")).toBe("false");
      expect(content.getAttribute("data-state")).toBe("closed");

      // Set open synchronously — no awaits, no microtasks
      item.open = true;
      expect(trigger.getAttribute("aria-expanded")).toBe("true");
      expect(content.getAttribute("data-state")).toBe("open");

      item.open = false;
      expect(trigger.getAttribute("aria-expanded")).toBe("false");
      expect(content.getAttribute("data-state")).toBe("closed");
    });

    it("should dispatch events when toggling via trigger click", () => {
      const item = document.createElement("hp-accordion-item") as any;
      const trigger = document.createElement("hp-accordion-trigger") as any;
      item.appendChild(trigger);
      document.body.appendChild(item);

      const changeSpy = vi.fn();
      const openSpy = vi.fn();
      const closeSpy = vi.fn();

      item.addEventListener("hp-change", changeSpy);
      item.addEventListener("hp-open", openSpy);
      item.addEventListener("hp-close", closeSpy);

      // Trigger click to open
      trigger.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      expect(changeSpy).toHaveBeenCalledWith(
        expect.objectContaining({ detail: { open: true, value: item.value } }),
      );
      expect(openSpy).toHaveBeenCalled();

      // Trigger click to close
      trigger.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      expect(closeSpy).toHaveBeenCalled();
    });
  });

  describe("HeadlessAccordionTrigger", () => {
    it("should have proper button role and attributes", () => {
      const trigger = document.createElement("hp-accordion-trigger") as any;
      document.body.appendChild(trigger);

      expect(trigger.getAttribute("role")).toBe("button");
      expect(trigger.getAttribute("tabindex")).toBe("0");
    });

    it("should handle disabled state", async () => {
      const trigger = document.createElement("hp-accordion-trigger") as any;
      document.body.appendChild(trigger);

      trigger.setAttribute("disabled", "");
      await trigger.updateComplete;

      expect(trigger.disabled).toBe(true);
      expect(trigger.getAttribute("aria-disabled")).toBe("true");
      expect(trigger.hasAttribute("tabindex")).toBe(false);
    });

    it("should dispatch click event on Enter key", () => {
      const item = document.createElement("hp-accordion-item") as any;
      const trigger = document.createElement("hp-accordion-trigger") as any;

      item.appendChild(trigger);
      document.body.appendChild(item);

      const clickSpy = vi.fn();
      trigger.addEventListener("hp-trigger-click", clickSpy);

      const event = new KeyboardEvent("keydown", { key: "Enter" });
      trigger.dispatchEvent(event);

      expect(clickSpy).toHaveBeenCalled();
    });

    it("should dispatch click event on Space key", () => {
      const item = document.createElement("hp-accordion-item") as any;
      const trigger = document.createElement("hp-accordion-trigger") as any;

      item.appendChild(trigger);
      document.body.appendChild(item);

      const clickSpy = vi.fn();
      trigger.addEventListener("hp-trigger-click", clickSpy);

      const event = new KeyboardEvent("keydown", { key: " " });
      trigger.dispatchEvent(event);

      expect(clickSpy).toHaveBeenCalled();
    });
  });

  describe("arrow keys, Home and End", () => {
    const item = (id: string, content = "", attrs = "") =>
      `<hp-accordion-item ${attrs}>
        <hp-accordion-trigger id="${id}"></hp-accordion-trigger>
        <hp-accordion-content>${content}</hp-accordion-content>
      </hp-accordion-item>`;
    const accordion = (...items: string[]) => `<hp-accordion>${items.join("")}</hp-accordion>`;

    /** Focuses the trigger, presses the key on it and returns the id of the focused element. */
    function press(id: string, key: string) {
      const trigger = document.getElementById(id) as HTMLElement;
      trigger.focus();
      const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
      trigger.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(true);
      return document.activeElement?.id;
    }

    /** The trigger that each of the four keys leads to from `id`. */
    const reached = (id: string) =>
      ["ArrowDown", "ArrowUp", "Home", "End"].map((key) => press(id, key));

    it("moves through the triggers and wraps around", () => {
      document.body.innerHTML = accordion(item("a"), item("b"), item("c"));

      expect(reached("a")).toEqual(["b", "c", "a", "c"]);
      expect(reached("b")).toEqual(["c", "a", "a", "c"]);
      expect(reached("c")).toEqual(["a", "b", "a", "c"]);
    });

    // Without styles a closed item hides nothing here: the hidden case is checked in a browser.
    it.each(["open", ""])("skips the triggers of an accordion nested in an item (%s)", (attrs) => {
      const inner = accordion(item("i1"), item("i2"));
      document.body.innerHTML = accordion(item("o1", inner, attrs), item("o2"), item("o3"));

      expect(reached("o1")).toEqual(["o2", "o3", "o1", "o3"]);
      expect(reached("o2")).toEqual(["o3", "o1", "o1", "o3"]);
      expect(reached("o3")).toEqual(["o1", "o2", "o1", "o3"]);
    });

    it("reaches its own first and last trigger when a nested one comes first or last", () => {
      const first = accordion(item("f1"), item("f2"));
      const last = accordion(item("l1"), item("l2"));
      // The content of the first item comes before its trigger.
      document.body.innerHTML = accordion(
        `<hp-accordion-item open>
          <hp-accordion-content>${first}</hp-accordion-content>
          <hp-accordion-trigger id="o1"></hp-accordion-trigger>
        </hp-accordion-item>`,
        item("o2"),
        item("o3", last, "open"),
      );

      expect(reached("o1")).toEqual(["o2", "o3", "o1", "o3"]);
      expect(reached("o2")).toEqual(["o3", "o1", "o1", "o3"]);
      expect(reached("o3")).toEqual(["o1", "o2", "o1", "o3"]);
    });

    it("stays in the nested accordion", () => {
      const inner = accordion(item("i1"), item("i2"), item("i3"));
      document.body.innerHTML = accordion(item("o1", inner, "open"), item("o2"));

      expect(reached("i1")).toEqual(["i2", "i3", "i1", "i3"]);
      expect(reached("i2")).toEqual(["i3", "i1", "i1", "i3"]);
      expect(reached("i3")).toEqual(["i1", "i2", "i1", "i3"]);
    });

    it("keeps each of three levels to its own triggers", () => {
      const deep = accordion(item("d1"), item("d2"));
      const middle = accordion(item("m1", deep, "open"), item("m2"));
      document.body.innerHTML = accordion(item("o1", middle, "open"), item("o2"));

      expect(reached("o1")).toEqual(["o2", "o2", "o1", "o2"]);
      expect(reached("o2")).toEqual(["o1", "o1", "o1", "o2"]);
      expect(reached("m1")).toEqual(["m2", "m2", "m1", "m2"]);
      expect(reached("m2")).toEqual(["m1", "m1", "m1", "m2"]);
      expect(reached("d1")).toEqual(["d2", "d2", "d1", "d2"]);
      expect(reached("d2")).toEqual(["d1", "d1", "d1", "d2"]);
    });

    it("skips the triggers of an accordion in a collapsible nested in an item", () => {
      // hp-collapsible is not registered here: only its place in the tree matters.
      const inner = accordion(item("i1"), item("i2"));
      const collapsible = `<hp-collapsible open>
        <hp-collapsible-trigger></hp-collapsible-trigger>
        <hp-collapsible-content>${inner}</hp-collapsible-content>
      </hp-collapsible>`;
      document.body.innerHTML = accordion(item("o1", collapsible, "open"), item("o2"));

      expect(reached("o1")).toEqual(["o2", "o2", "o1", "o2"]);
      expect(reached("o2")).toEqual(["o1", "o1", "o1", "o2"]);
      expect(reached("i1")).toEqual(["i2", "i2", "i1", "i2"]);
      expect(reached("i2")).toEqual(["i1", "i1", "i1", "i2"]);
    });
  });

  describe("HeadlessAccordionContent", () => {
    it("should have proper region role", () => {
      const content = document.createElement("hp-accordion-content") as any;
      document.body.appendChild(content);

      expect(content.getAttribute("role")).toBe("region");
    });
  });

  describe("Accordion Integration", () => {
    it("should set up proper ARIA relationships", async () => {
      const accordion = document.createElement("hp-accordion") as any;
      const item = document.createElement("hp-accordion-item") as any;
      const trigger = document.createElement("hp-accordion-trigger");
      const content = document.createElement("hp-accordion-content");

      item.appendChild(trigger);
      item.appendChild(content);
      accordion.appendChild(item);
      document.body.appendChild(accordion);

      await new Promise((r) => requestAnimationFrame(r));

      expect(trigger.hasAttribute("id")).toBe(true);
      expect(content.hasAttribute("id")).toBe(true);
      expect(trigger.getAttribute("aria-controls")).toBe(content.getAttribute("id"));
      expect(content.getAttribute("aria-labelledby")).toBe(trigger.getAttribute("id"));
      expect(trigger.getAttribute("aria-expanded")).toBe("false");
      expect(content.getAttribute("data-state")).toBe("closed");
    });

    it("should update ARIA attributes when opening", async () => {
      const accordion = document.createElement("hp-accordion") as any;
      const item = document.createElement("hp-accordion-item") as any;
      const trigger = document.createElement("hp-accordion-trigger");
      const content = document.createElement("hp-accordion-content");

      item.appendChild(trigger);
      item.appendChild(content);
      accordion.appendChild(item);
      document.body.appendChild(accordion);

      await new Promise((r) => requestAnimationFrame(r));

      trigger.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await item.updateComplete;

      expect(trigger.getAttribute("aria-expanded")).toBe("true");
      expect(content.getAttribute("data-state")).toBe("open");
    });

    it("should handle single-panel mode", async () => {
      const accordion = document.createElement("hp-accordion") as any;
      accordion.setAttribute("single-panel", "");

      const item1 = document.createElement("hp-accordion-item") as any;
      const item2 = document.createElement("hp-accordion-item") as any;
      const trigger1 = document.createElement("hp-accordion-trigger");
      const trigger2 = document.createElement("hp-accordion-trigger");
      const content1 = document.createElement("hp-accordion-content");
      const content2 = document.createElement("hp-accordion-content");

      item1.appendChild(trigger1);
      item1.appendChild(content1);
      item2.appendChild(trigger2);
      item2.appendChild(content2);
      accordion.appendChild(item1);
      accordion.appendChild(item2);
      document.body.appendChild(accordion);

      await new Promise((r) => requestAnimationFrame(r));

      // Open first item
      trigger1.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await item1.updateComplete;
      expect(item1.open).toBe(true);
      expect(item2.open).toBe(false);

      // Open second item — should close first
      trigger2.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await item2.updateComplete;
      expect(item2.open).toBe(true);
      expect(item1.open).toBe(false);
    });

    it("should inherit disabled state from accordion", async () => {
      const accordion = document.createElement("hp-accordion") as any;
      accordion.setAttribute("disabled", "");

      const item = document.createElement("hp-accordion-item") as any;
      const trigger = document.createElement("hp-accordion-trigger");
      const content = document.createElement("hp-accordion-content");

      item.appendChild(trigger);
      item.appendChild(content);
      accordion.appendChild(item);
      document.body.appendChild(accordion);

      await new Promise((r) => requestAnimationFrame(r));

      expect(trigger.hasAttribute("disabled")).toBe(true);
    });
  });
});

describe("hp-accordion-item with a component nested in its content", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  const raf = () => new Promise((resolve) => requestAnimationFrame(resolve));
  const get = (id: string) => document.getElementById(id) as any;
  const trigger = (id: string) => `<hp-accordion-trigger id="${id}"></hp-accordion-trigger>`;
  const item = (id: string, attrs = "", content = "", head = trigger(`${id}-trigger`)) =>
    `<hp-accordion-item id="${id}" ${attrs}>${head}
      <hp-accordion-content id="${id}-content">${content}</hp-accordion-content>
    </hp-accordion-item>`;
  /** An outer accordion whose first item is open and holds `content`. */
  const outer = (content: string, attrs = "") =>
    `<hp-accordion id="outer" ${attrs}>${item("o1", "open", content)}${item("o2")}</hp-accordion>`;
  const inner = (items: string, attrs = "") =>
    `<hp-accordion id="inner" ${attrs}>${items}</hp-accordion>`;
  const open = (...ids: string[]) => ids.filter((id) => get(id).open);

  /** Records the id of the element that each hp-open, hp-close and hp-change comes from. */
  function emitted() {
    const seen: string[] = [];
    for (const type of ["hp-open", "hp-close", "hp-change"]) {
      // The first node of the path: outside a shadow root, the target is the host.
      const record = (e: Event) => seen.push(`${type} ${(e.composedPath()[0] as Element).id}`);
      document.body.addEventListener(type, record);
    }
    return seen;
  }

  const press = (el: HTMLElement, key: string) =>
    el.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));

  // happy-dom leaves a slot, and the shadow tree around it, off the path of an event. This
  // puts them where a browser has them: after the node that is assigned to the slot.
  function routeThroughSlot(type: string, assigned: Element, slot: Element) {
    const through: EventTarget[] = [];
    for (let node: Node | null = slot; node; node = node.parentNode) through.push(node);
    const route = (event: Event) => {
      const path = event.composedPath();
      const at = path.indexOf(assigned) + 1;
      event.composedPath = () => [...path.slice(0, at), ...through, ...path.slice(at)];
    };
    document.addEventListener(type, route, { capture: true, once: true });
  }

  // happy-dom shows a closed shadow root on the path of an event. This hides it from the
  // listeners outside the root, as a browser does: for them the path starts at the host.
  function hideShadowTree(type: string, host: Element) {
    const hide = (event: Event) => {
      const path = event.composedPath();
      event.composedPath = () => path.slice(path.indexOf(host));
    };
    document.addEventListener(type, hide, { capture: true, once: true });
  }

  it.each(["click", "Enter", " "])("toggles only the nested item (%s)", async (how) => {
    document.body.innerHTML = outer(inner(item("n1") + item("n2")));
    await raf();
    const seen = emitted();
    const use = (id: string) => (how === "click" ? get(id).click() : press(get(id), how));

    use("n1-trigger");
    expect(open("o1", "o2", "n1", "n2")).toEqual(["o1", "n1"]);
    expect(get("o1-content").getAttribute("data-state")).toBe("open");
    expect(get("n1-content").getAttribute("data-state")).toBe("open");
    expect(seen).toEqual(["hp-change n1", "hp-open n1"]);

    use("n1-trigger");
    expect(open("o1", "o2", "n1", "n2")).toEqual(["o1"]);
    expect(seen.slice(2)).toEqual(["hp-change n1", "hp-close n1"]);
  });

  it("toggles only the outer item from its own trigger", async () => {
    document.body.innerHTML = outer(inner(item("n1", "open") + item("n2")));
    await raf();
    const seen = emitted();
    get("o1-trigger").click();
    expect(open("o1", "o2", "n1", "n2")).toEqual(["n1"]);
    expect(seen).toEqual(["hp-change o1", "hp-close o1"]);
  });

  it("toggles only the nested item when no accordion is around the items", async () => {
    document.body.innerHTML = item("o1", "open", item("n1"));
    await raf();
    get("n1-trigger").click();
    expect(open("o1", "n1")).toEqual(["o1", "n1"]);
  });

  it("stays as it was when the trigger of a nested collapsible is used", async () => {
    // hp-collapsible is not registered here: this is the event that its trigger emits.
    document.body.innerHTML = outer(
      `<hp-collapsible><hp-collapsible-trigger id="nested"></hp-collapsible-trigger></hp-collapsible>`,
    );
    await raf();
    const seen = emitted();
    get("nested").dispatchEvent(
      new CustomEvent("hp-trigger-click", { bubbles: true, composed: true }),
    );
    expect(open("o1", "o2")).toEqual(["o1"]);
    expect(seen).toEqual([]);
  });

  it("stays as it was when the nested trigger is in the shadow root of a wrapper", async () => {
    document.body.innerHTML = outer(inner(item("n1", "", "", `<div id="host"></div>`)));
    const root = get("host").attachShadow({ mode: "open" });
    root.innerHTML = trigger("shadow-trigger");
    await raf();
    const seen = emitted();
    (root.querySelector("hp-accordion-trigger") as HTMLElement).click();
    expect(open("o1", "o2", "n1")).toEqual(["o1", "n1"]);
    expect(seen).toEqual(["hp-change n1", "hp-open n1"]);
  });

  it("stays as it was when a listener replaces the nested trigger", async () => {
    document.body.innerHTML = outer(inner(item("n1")));
    await raf();
    // Like a framework that renders the parts again when the state changes
    get("n1").addEventListener("hp-change", () => {
      get("n1").innerHTML = trigger("n1-trigger");
    });
    const seen = emitted();
    get("n1-trigger").click();
    expect(open("o1", "o2", "n1")).toEqual(["o1", "n1"]);
    expect(seen).toEqual(["hp-change n1", "hp-open n1"]);
  });

  it("stays as it was when a listener renders the nested accordion again", async () => {
    document.body.innerHTML = outer(inner(item("n1") + item("n2", "open")));
    await raf();
    get("inner").addEventListener("hp-change", () => {
      get("inner").innerHTML = item("n1", "open") + item("n2", "open");
    });
    const seen = emitted();
    get("n1-trigger").click();
    expect(open("o1", "o2", "n1", "n2")).toEqual(["o1", "n1", "n2"]);
    expect(seen).toEqual(["hp-change n1"]);
  });

  it("toggles from a second trigger of its own inside a nested collapsible", async () => {
    // hp-collapsible is not registered here: it is only an element around the trigger.
    document.body.innerHTML = outer(
      `<hp-collapsible><div>${trigger("second-trigger")}</div></hp-collapsible>`,
    );
    await raf();
    const seen = emitted();
    get("second-trigger").click();
    expect(open("o1", "o2")).toEqual([]);
    expect(seen).toEqual(["hp-change o1", "hp-close o1"]);
  });

  it("toggles the nested item when a listener moves its trigger to the outer one", async () => {
    document.body.innerHTML = outer(inner(item("n1")));
    await raf();
    // On the trigger: it runs before the event reaches either item.
    get("n1-trigger").addEventListener("hp-trigger-click", () => {
      get("o1").prepend(get("n1-trigger"));
    });
    const seen = emitted();
    get("n1-trigger").click();
    expect(open("o1", "o2", "n1")).toEqual(["o1", "n1"]);
    expect(seen).toEqual(["hp-change n1", "hp-open n1"]);
  });

  it("toggles from its own trigger when a wrapper slots it into a collapsible", async () => {
    document.body.innerHTML = item("o1", "", "", `<div id="host">${trigger("o1-trigger")}</div>`);
    const root = get("host").attachShadow({ mode: "open" });
    root.innerHTML = `<hp-collapsible open><hp-collapsible-content><slot></slot></hp-collapsible-content></hp-collapsible>`;
    await raf();
    routeThroughSlot("hp-trigger-click", get("o1-trigger"), root.querySelector("slot")!);
    get("o1-trigger").click();
    expect(get("o1").open).toBe(true);
  });

  it("stays as it was when a nested collapsible has its trigger in a closed shadow root", async () => {
    // hp-collapsible is not registered here: this is the event that its trigger emits.
    document.body.innerHTML = outer(`<hp-collapsible><div id="host"></div></hp-collapsible>`);
    const root = get("host").attachShadow({ mode: "closed" });
    root.innerHTML = "<hp-collapsible-trigger></hp-collapsible-trigger>";
    await raf();
    hideShadowTree("hp-trigger-click", get("host"));
    const seen = emitted();
    root.firstElementChild.dispatchEvent(
      new CustomEvent("hp-trigger-click", { bubbles: true, composed: true }),
    );
    expect(open("o1", "o2")).toEqual(["o1"]);
    expect(seen).toEqual([]);
  });

  it("toggles only the nested item from a trigger in a closed shadow root", async () => {
    document.body.innerHTML = outer(inner(item("n1", "", "", `<div id="host"></div>`)));
    const root = get("host").attachShadow({ mode: "closed" });
    root.innerHTML = trigger("shadow-trigger");
    await raf();
    hideShadowTree("hp-trigger-click", get("host"));
    (root.firstElementChild as HTMLElement).click();
    expect(open("o1", "o2", "n1")).toEqual(["o1", "n1"]);
  });

  describe("in a single-panel accordion", () => {
    it("keeps the items of a nested accordion out of its single panel", async () => {
      document.body.innerHTML = outer(inner(item("n1") + item("n2", "open")), "single-panel");
      await raf();
      const seen = emitted();
      get("n1-trigger").click();
      expect(open("o1", "o2", "n1", "n2")).toEqual(["o1", "n1", "n2"]);
      expect(seen).toEqual(["hp-change n1", "hp-open n1"]);
    });

    it("closes no nested item when another of its items opens", async () => {
      document.body.innerHTML = outer(inner(item("n1", "open")), "single-panel");
      await raf();
      get("o2-trigger").click();
      expect(open("o1", "o2", "n1")).toEqual(["o2", "n1"]);
    });

    it("leaves the single panel to a nested accordion that has it", async () => {
      document.body.innerHTML = outer(inner(item("n1", "open") + item("n2"), "single-panel"));
      await raf();
      get("o2-trigger").click();
      get("n2-trigger").click();
      expect(open("o1", "o2", "n1", "n2")).toEqual(["o1", "o2", "n2"]);
    });

    it("closes its other items when a wrapper slots them into another accordion", async () => {
      document.body.innerHTML = `<hp-accordion id="outer" single-panel>
        <div id="host">${item("a", "open")}${item("b")}</div>
      </hp-accordion>`;
      const root = get("host").attachShadow({ mode: "open" });
      root.innerHTML = "<hp-accordion><slot></slot></hp-accordion>";
      await raf();
      routeThroughSlot("hp-item-open", get("b"), root.querySelector("slot")!);
      get("b-trigger").click();
      expect(open("a", "b")).toEqual(["b"]);
    });

    it("keeps a nested accordion in the shadow root of a wrapper out of it", async () => {
      document.body.innerHTML = outer(`<div id="host"></div>`, "single-panel");
      const root = get("host").attachShadow({ mode: "open" });
      root.innerHTML = inner(item("n1"));
      await raf();
      const seen = emitted();
      (root.querySelector("hp-accordion-trigger") as HTMLElement).click();
      expect((root.querySelector("hp-accordion-item") as any).open).toBe(true);
      expect(open("o1", "o2")).toEqual(["o1"]);
      expect(seen).toEqual(["hp-change n1", "hp-open n1"]);
    });
  });
});

describe("hp-accordion that is not nested", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  const raf = () => new Promise((resolve) => requestAnimationFrame(resolve));
  const get = (id: string) => document.getElementById(id) as any;

  it("still closes the other items of a single panel that are wrapped in other elements", async () => {
    const item = (id: string, attrs = "") =>
      `<div><hp-accordion-item id="${id}" ${attrs}>
        <x-wrapper><hp-accordion-trigger id="${id}-trigger"></hp-accordion-trigger></x-wrapper>
      </hp-accordion-item></div>`;
    document.body.innerHTML = `<hp-accordion single-panel>${item("a", "open")}${item("b")}</hp-accordion>`;
    await raf();
    get("b-trigger").click();
    expect([get("a").open, get("b").open]).toEqual([false, true]);
  });

  it("still toggles from a trigger in the shadow root of a wrapper", async () => {
    document.body.innerHTML = `
      <hp-accordion single-panel>
        <hp-accordion-item id="a" open></hp-accordion-item>
        <hp-accordion-item id="b"><div id="host"></div></hp-accordion-item>
      </hp-accordion>`;
    const root = get("host").attachShadow({ mode: "open" });
    root.innerHTML = "<hp-accordion-trigger></hp-accordion-trigger>";
    await raf();
    (root.querySelector("hp-accordion-trigger") as HTMLElement).click();
    expect([get("a").open, get("b").open]).toEqual([false, true]);
  });
});

describe("properties changed after connection", () => {
  it("disables the items and enables again only those it disabled", async () => {
    document.body.innerHTML = `
      <hp-accordion>
        <hp-accordion-item value="a"></hp-accordion-item>
        <hp-accordion-item value="b" disabled></hp-accordion-item>
      </hp-accordion>`;
    const accordion = document.querySelector("hp-accordion") as any;
    const items = Array.from(document.querySelectorAll("hp-accordion-item")) as any[];
    await accordion.updateComplete;
    accordion.disabled = true;
    expect(items.map((item) => item.disabled)).toEqual([true, true]);
    accordion.disabled = false;
    expect(items.map((item) => item.disabled)).toEqual([false, true]);
  });

  it("does not reflect a generated value", async () => {
    document.body.innerHTML = "<hp-accordion-item></hp-accordion-item>";
    const item = document.querySelector("hp-accordion-item") as any;
    await item.updateComplete;
    expect(item.value).not.toBe("");
    expect(item.hasAttribute("value")).toBe(false);
  });
});
