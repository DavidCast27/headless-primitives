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

  describe("ARIA of the triggers and the content that an item owns", () => {
    const raf = () => new Promise((resolve) => requestAnimationFrame(resolve));
    const get = (id: string) => document.getElementById(id) as any;
    const attr = (id: string, name: string) => get(id).getAttribute(name);
    const expanded = (...ids: string[]) => ids.map((id) => attr(id, "aria-expanded"));
    const disabled = (...ids: string[]) => ids.map((id) => get(id).hasAttribute("disabled"));
    // The contents get their id from the item, which is what aria-controls names.
    const content = (id: string) => document.querySelector(`[data-content="${id}"]`) as HTMLElement;
    const parts = (id: string) => `
      <hp-accordion-content data-content="${id}"></hp-accordion-content>
      <hp-accordion-trigger id="${id}-trigger"></hp-accordion-trigger>`;
    const item = (id: string, inside = parts(id), attrs = "") =>
      `<hp-accordion-item id="${id}" ${attrs}>${inside}</hp-accordion-item>`;
    const accordion = (...items: string[]) => `<hp-accordion>${items.join("")}</hp-accordion>`;
    /** An item whose trigger comes after a content that holds `nested`. */
    const around = (id: string, nested: string, attrs = "") =>
      item(
        id,
        `<hp-accordion-content data-content="${id}">${nested}</hp-accordion-content>
         <hp-accordion-trigger id="${id}-trigger"></hp-accordion-trigger>`,
        attrs,
      );

    /** Fails unless the trigger and the content of `id` name each other and carry its state. */
    function expectOwnParts(id: string, open: boolean) {
      expect(expanded(`${id}-trigger`), `aria-expanded of ${id}-trigger`).toEqual([String(open)]);
      expect(content(id).id).toBe(`hp-accordion-content-${get(id).value}`);
      expect(attr(`${id}-trigger`, "aria-controls")).toBe(content(id).id);
      expect(content(id).getAttribute("aria-labelledby")).toBe(`${id}-trigger`);
      expect(content(id).getAttribute("data-state")).toBe(open ? "open" : "closed");
    }

    it("leaves one trigger before the content with the attributes it had", async () => {
      document.body.innerHTML = accordion(`
        <hp-accordion-item>
          <hp-accordion-trigger>T</hp-accordion-trigger>
          <hp-accordion-content>C</hp-accordion-content>
        </hp-accordion-item>`);
      await raf();
      const root = document.querySelector("hp-accordion-item") as any;
      const [trigger, panel] = Array.from(root.children) as HTMLElement[];
      const attributes = (el: Element) =>
        Object.fromEntries(Array.from(el.attributes, (each) => [each.name, each.value]));
      const triggerAttributes = {
        "data-hp-component": "accordion-trigger",
        role: "button",
        id: `hp-accordion-trigger-${root.value}`,
        "aria-expanded": "false",
        "aria-controls": `hp-accordion-content-${root.value}`,
      };
      expect(attributes(root)).toEqual({ "data-hp-component": "accordion-item" });
      expect(attributes(trigger)).toEqual({ ...triggerAttributes, tabindex: "0" });
      expect(attributes(panel)).toEqual({
        "data-hp-component": "accordion-content",
        role: "region",
        id: `hp-accordion-content-${root.value}`,
        "aria-labelledby": `hp-accordion-trigger-${root.value}`,
        "data-hp-panel": "",
        "data-state": "closed",
      });

      root.disabled = true;
      expect(attributes(trigger)).toEqual({
        ...triggerAttributes,
        disabled: "",
        "aria-disabled": "true",
      });
      root.disabled = false;
      expect(attributes(trigger)).toEqual({ ...triggerAttributes, tabindex: "0" });

      trigger.click();
      expect(trigger.getAttribute("aria-expanded")).toBe("true");
      expect(panel.getAttribute("data-state")).toBe("open");
    });

    const threeTriggers = (attrs = "") =>
      accordion(
        item(
          "root",
          `<hp-accordion-trigger id="t1"></hp-accordion-trigger>
           <hp-accordion-content data-content="root">
             <hp-accordion-trigger id="t2"></hp-accordion-trigger>
           </hp-accordion-content>
           <div><hp-accordion-trigger id="t3"></hp-accordion-trigger></div>`,
          attrs,
        ),
      );

    it("gives its state to every trigger, wherever it is placed around the content", async () => {
      document.body.innerHTML = threeTriggers();
      await raf();
      expect(expanded("t1", "t2", "t3")).toEqual(["false", "false", "false"]);
      expect(content("root").id).not.toBe("");
      for (const id of ["t1", "t2", "t3"])
        expect(attr(id, "aria-controls")).toBe(content("root").id);
      expect(content("root").getAttribute("aria-labelledby")).toBe("t1");

      get("t3").click();
      expect(get("root").open).toBe(true);
      expect(expanded("t1", "t2", "t3")).toEqual(["true", "true", "true"]);
      get("root").open = false;
      expect(expanded("t1", "t2", "t3")).toEqual(["false", "false", "false"]);
    });

    it("disables every trigger of a disabled item, not only the first one", async () => {
      document.body.innerHTML = threeTriggers("disabled");
      await raf();
      expect(disabled("t1", "t2", "t3")).toEqual([true, true, true]);
      for (const id of ["t1", "t2", "t3"]) {
        expect(attr(id, "aria-disabled")).toBe("true");
        expect(get(id).hasAttribute("tabindex")).toBe(false);
        get(id).click();
      }
      expect(get("root").open).toBe(false);

      get("root").disabled = false;
      expect(disabled("t1", "t2", "t3")).toEqual([false, false, false]);
      for (const id of ["t1", "t2", "t3"]) {
        expect(get(id).hasAttribute("aria-disabled")).toBe(false);
        expect(attr(id, "tabindex")).toBe("0");
      }
      get("t2").click();
      expect(get("root").open).toBe(true);
    });

    it("gives the generated id to the first trigger only, which labels the content", async () => {
      document.body.innerHTML = `
        <hp-accordion-item>
          <hp-accordion-trigger></hp-accordion-trigger>
          <hp-accordion-content></hp-accordion-content>
          <hp-accordion-trigger></hp-accordion-trigger>
        </hp-accordion-item>`;
      await raf();
      const root = document.querySelector("hp-accordion-item") as any;
      const panel = root.querySelector("hp-accordion-content") as HTMLElement;
      const triggers = () => Array.from(root.querySelectorAll("hp-accordion-trigger")) as any[];
      expect(triggers().map((each) => each.id)).toEqual([`hp-accordion-trigger-${root.value}`, ""]);
      expect(panel.getAttribute("aria-labelledby")).toBe(`hp-accordion-trigger-${root.value}`);

      root.open = true;
      await raf();
      expect(triggers().map((each) => each.id)).toEqual([`hp-accordion-trigger-${root.value}`, ""]);
      expect(triggers().map((each) => each.getAttribute("aria-expanded"))).toEqual([
        "true",
        "true",
      ]);
    });

    it("keeps a second trigger disabled on its own", async () => {
      document.body.innerHTML = accordion(
        item(
          "root",
          `<hp-accordion-trigger id="t1"></hp-accordion-trigger>
           <hp-accordion-content data-content="root"></hp-accordion-content>
           <hp-accordion-trigger id="t2" disabled></hp-accordion-trigger>`,
        ),
      );
      await raf();
      expect(disabled("t1", "t2")).toEqual([false, true]);
      expect(attr("t2", "aria-disabled")).toBe("true");
      expect(get("t2").hasAttribute("tabindex")).toBe(false);
      expect(expanded("t1", "t2")).toEqual(["false", "false"]);
      get("t2").click();
      expect(get("root").open).toBe(false);

      get("root").disabled = true;
      expect(disabled("t1", "t2")).toEqual([true, true]);
      get("root").disabled = false;
      await raf();
      expect(disabled("t1", "t2")).toEqual([false, true]);
      expect(attr("t2", "aria-disabled")).toBe("true");
      get("t2").click();
      expect(get("root").open).toBe(false);
      get("t1").click();
      expect(get("root").open).toBe(true);
      expect(expanded("t1", "t2")).toEqual(["true", "true"]);
      expect(disabled("t1", "t2")).toEqual([false, true]);
    });

    it("takes the generated id back from a trigger that moved into a nested item", async () => {
      document.body.innerHTML = accordion(
        item(
          "outer",
          `<hp-accordion-trigger data-trigger="1"></hp-accordion-trigger>
           <hp-accordion-content data-content="outer">${accordion(item("inner"))}</hp-accordion-content>
           <hp-accordion-trigger data-trigger="2"></hp-accordion-trigger>`,
        ),
      );
      await raf();
      const [first, second] = Array.from(document.querySelectorAll<HTMLElement>("[data-trigger]"));
      const generated = `hp-accordion-trigger-${get("outer").value}`;
      expect([first.id, second.id]).toEqual([generated, ""]);

      get("inner").prepend(first);
      get("outer").open = true;
      expect([first.id, second.id]).toEqual(["", generated]);
      expect(content("outer").getAttribute("aria-labelledby")).toBe(generated);

      get("inner").open = true;
      expect(first.id).toBe(`hp-accordion-trigger-${get("inner").value}`);
      expect(content("inner").getAttribute("aria-labelledby")).toBe(first.id);
      expect(get("inner-trigger").getAttribute("aria-expanded")).toBe("true");
    });

    it("moves the generated id to a trigger added before the one that had it", async () => {
      document.body.innerHTML = accordion(
        item(
          "root",
          `<hp-accordion-trigger></hp-accordion-trigger>
           <hp-accordion-content data-content="root"></hp-accordion-content>`,
        ),
      );
      await raf();
      const root = get("root");
      const generated = `hp-accordion-trigger-${root.value}`;
      const ids = () =>
        Array.from(root.querySelectorAll("hp-accordion-trigger"), (each: any) => each.id);
      expect(ids()).toEqual([generated]);

      root.prepend(document.createElement("hp-accordion-trigger"));
      root.open = true;
      expect(ids()).toEqual([generated, ""]);
      expect(content("root").getAttribute("aria-labelledby")).toBe(generated);

      // An id that the author wrote over the generated one stays.
      root.firstElementChild.id = "mine";
      root.prepend(document.createElement("hp-accordion-trigger"));
      root.open = false;
      expect(ids()).toEqual([generated, "mine", ""]);
    });

    it("writes to its own trigger when a nested accordion comes first", async () => {
      document.body.innerHTML = accordion(around("outer", accordion(item("inner"))));
      await raf();
      expectOwnParts("outer", false);
      expectOwnParts("inner", false);

      get("outer-trigger").click();
      expect(get("outer").open).toBe(true);
      expect(get("inner").open).toBe(false);
      expectOwnParts("outer", true);
      expectOwnParts("inner", false);

      get("inner").open = true;
      get("outer").open = false;
      await raf();
      expectOwnParts("outer", false);
      expectOwnParts("inner", true);
    });

    it("disables its own trigger and not the one of a nested item", async () => {
      document.body.innerHTML = accordion(
        around("outer", accordion(item("inner"), item("off", parts("off"), "disabled"))),
      );
      await raf();
      get("outer").disabled = true;
      expect(disabled("outer-trigger", "inner-trigger", "off-trigger")).toEqual([
        true,
        false,
        true,
      ]);
      expect(attr("outer-trigger", "aria-disabled")).toBe("true");
      expect(get("inner-trigger").hasAttribute("aria-disabled")).toBe(false);

      get("outer").disabled = false;
      await raf();
      expect(disabled("outer-trigger", "inner-trigger", "off-trigger")).toEqual([
        false,
        false,
        true,
      ]);
      expect(attr("off-trigger", "aria-disabled")).toBe("true");
      expect(get("outer-trigger").hasAttribute("aria-disabled")).toBe(false);
    });

    it("writes to its own parts when a nested accordion comes after its trigger", async () => {
      document.body.innerHTML = accordion(
        item(
          "outer",
          `<hp-accordion-trigger id="outer-trigger"></hp-accordion-trigger>
           <hp-accordion-content data-content="outer">${accordion(item("inner"))}</hp-accordion-content>`,
          "open",
        ),
      );
      await raf();
      expectOwnParts("outer", true);
      expectOwnParts("inner", false);

      get("inner").open = true;
      get("outer").open = false;
      expectOwnParts("outer", false);
      expectOwnParts("inner", true);
    });

    it("leaves the content of an item nested before its own content", async () => {
      document.body.innerHTML = accordion(
        item(
          "outer",
          `<hp-accordion-trigger id="outer-trigger"></hp-accordion-trigger>
           <div>${accordion(item("inner", parts("inner"), "open"))}</div>
           <hp-accordion-content data-content="outer"></hp-accordion-content>`,
        ),
      );
      await raf();
      expectOwnParts("outer", false);
      expectOwnParts("inner", true);

      get("outer").open = true;
      get("inner").open = false;
      await raf();
      expectOwnParts("outer", true);
      expectOwnParts("inner", false);
    });

    it("keeps three levels apart", async () => {
      document.body.innerHTML = accordion(
        around("a", accordion(around("b", accordion(item("c"))))),
      );
      await raf();
      for (const id of ["a", "b", "c"]) expectOwnParts(id, false);

      const states = [
        [true, false, false],
        [true, false, true],
        [false, true, true],
        [false, true, false],
        [true, true, true],
      ];
      for (const [a, b, c] of states) {
        get("c").open = c;
        get("b").open = b;
        get("a").open = a;
        expectOwnParts("a", a);
        expectOwnParts("b", b);
        expectOwnParts("c", c);
      }
      await raf();
      for (const id of ["a", "b", "c"]) expectOwnParts(id, true);
    });

    it("owns a trigger that is inside a collapsible, and not the parts of that collapsible", async () => {
      // hp-collapsible is not registered here: only the tag names matter.
      document.body.innerHTML = accordion(
        item(
          "outer",
          `<hp-accordion-content data-content="outer">
             <hp-collapsible id="collapsible">
               <hp-collapsible-trigger id="collapsible-trigger"></hp-collapsible-trigger>
               <hp-collapsible-content id="collapsible-content">
                 <hp-accordion-trigger id="close"></hp-accordion-trigger>
                 ${accordion(item("inner"))}
               </hp-collapsible-content>
             </hp-collapsible>
           </hp-accordion-content>
           <hp-accordion-trigger id="outer-trigger"></hp-accordion-trigger>`,
        ),
      );
      await raf();
      get("outer").open = true;
      expect(expanded("close", "outer-trigger", "inner-trigger")).toEqual([
        "true",
        "true",
        "false",
      ]);
      expect(attr("close", "aria-controls")).toBe(content("outer").id);
      expect(content("outer").getAttribute("aria-labelledby")).toBe("close");
      expectOwnParts("inner", false);
      for (const id of ["collapsible", "collapsible-trigger", "collapsible-content"]) {
        expect(get(id).getAttributeNames(), id).toEqual(["id"]);
      }
    });

    it("syncs the parts that arrive after it connected", async () => {
      document.body.innerHTML = accordion(item("outer", ""));
      const outer = get("outer");
      outer.innerHTML = `
        <hp-accordion-content data-content="outer">${accordion(item("inner"))}</hp-accordion-content>
        <hp-accordion-trigger id="outer-trigger"></hp-accordion-trigger>`;
      await raf();
      expectOwnParts("outer", false);
      expectOwnParts("inner", false);

      // Later than the frame after connection, they are synced with the next change of state.
      content("outer").insertAdjacentHTML(
        "afterbegin",
        accordion(item("late", parts("late"), "open")),
      );
      outer.insertAdjacentHTML(
        "beforeend",
        `<hp-accordion-trigger id="second"></hp-accordion-trigger>`,
      );
      outer.open = true;
      await raf();
      expectOwnParts("outer", true);
      expect(expanded("second")).toEqual(["true"]);
      expect(attr("second", "aria-controls")).toBe(content("outer").id);
      expectOwnParts("late", true);
      expectOwnParts("inner", false);
    });

    it("stays in sync when the nested accordion is moved out, back in or removed", async () => {
      document.body.innerHTML = accordion(around("outer", accordion(item("inner"))));
      await raf();
      const inner = get("inner");
      const nested = inner.parentElement as HTMLElement;

      document.body.appendChild(nested);
      expectOwnParts("outer", false);
      expectOwnParts("inner", false);
      get("outer").open = true;
      inner.open = true;
      inner.open = false;
      expectOwnParts("outer", true);
      expectOwnParts("inner", false);

      content("outer").appendChild(nested);
      await raf();
      get("outer").open = false;
      inner.open = true;
      expectOwnParts("outer", false);
      expectOwnParts("inner", true);

      const innerTrigger = get("inner-trigger");
      nested.remove();
      get("outer-trigger").click();
      expectOwnParts("outer", true);
      expect(innerTrigger.getAttribute("aria-expanded")).toBe("true");
      expect(innerTrigger.getAttribute("aria-controls")).toBe(
        `hp-accordion-content-${inner.value}`,
      );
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
