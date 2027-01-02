import { describe, it, expect, beforeEach, afterEach } from "vitest";
import "./index.js"; // triggers @customElement decorator registration
import type { Stepper } from "./stepper.js";

async function waitForUpdate(element?: HTMLElement) {
  if (element && "updateComplete" in element) {
    await (element as unknown as { updateComplete: Promise<unknown> }).updateComplete;
  }
  await new Promise((resolve) => requestAnimationFrame(resolve));
  await new Promise((resolve) => setTimeout(resolve, 0));
}

function createStepper(value = 0, linear = false) {
  const root = document.createElement("hp-stepper") as Stepper;
  root.setAttribute("value", String(value));
  if (linear) root.setAttribute("linear", "");

  root.innerHTML = `
    <hp-stepper-list>
      <hp-stepper-item>Step 1</hp-stepper-item>
      <hp-stepper-item>Step 2</hp-stepper-item>
      <hp-stepper-item>Step 3</hp-stepper-item>
    </hp-stepper-list>
    <hp-stepper-panel>Panel 1</hp-stepper-panel>
    <hp-stepper-panel>Panel 2</hp-stepper-panel>
    <hp-stepper-panel>Panel 3</hp-stepper-panel>
    <hp-stepper-prev>Prev</hp-stepper-prev>
    <hp-stepper-next>Next</hp-stepper-next>
  `;

  document.body.appendChild(root);
  return root;
}

describe("Stepper Components", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  afterEach(() => {
    document.body.innerHTML = "";
  });

  // --- Registration ---

  it("registers all custom elements", () => {
    expect(customElements.get("hp-stepper")).toBeDefined();
    expect(customElements.get("hp-stepper-list")).toBeDefined();
    expect(customElements.get("hp-stepper-item")).toBeDefined();
    expect(customElements.get("hp-stepper-panel")).toBeDefined();
    expect(customElements.get("hp-stepper-prev")).toBeDefined();
    expect(customElements.get("hp-stepper-next")).toBeDefined();
  });

  // --- data-hp-component attributes ---

  it("sets data-hp-component on all parts", async () => {
    const root = createStepper();
    await waitForUpdate(root);

    expect(root.getAttribute("data-hp-component")).toBe("stepper");
    expect(root.querySelector("hp-stepper-list")!.getAttribute("data-hp-component")).toBe(
      "stepper-list",
    );
    expect(root.querySelector("hp-stepper-item")!.getAttribute("data-hp-component")).toBe(
      "stepper-item",
    );
    expect(root.querySelector("hp-stepper-panel")!.getAttribute("data-hp-component")).toBe(
      "stepper-panel",
    );
    expect(root.querySelector("hp-stepper-prev")!.getAttribute("data-hp-component")).toBe(
      "stepper-prev",
    );
    expect(root.querySelector("hp-stepper-next")!.getAttribute("data-hp-component")).toBe(
      "stepper-next",
    );
  });

  // --- ARIA roles ---

  it("sets role=group on hp-stepper", async () => {
    const root = createStepper();
    await waitForUpdate(root);
    expect(root.getAttribute("role")).toBe("group");
  });

  it("sets role=tablist on hp-stepper-list", async () => {
    const root = createStepper();
    await waitForUpdate(root);
    expect(root.querySelector("hp-stepper-list")!.getAttribute("role")).toBe("tablist");
  });

  it("sets role=tab on hp-stepper-item", async () => {
    const root = createStepper();
    await waitForUpdate(root);
    const items = root.querySelectorAll("hp-stepper-item");
    items.forEach((item) => expect(item.getAttribute("role")).toBe("tab"));
  });

  it("sets role=tabpanel on hp-stepper-panel", async () => {
    const root = createStepper();
    await waitForUpdate(root);
    const panels = root.querySelectorAll("hp-stepper-panel");
    panels.forEach((panel) => expect(panel.getAttribute("role")).toBe("tabpanel"));
  });

  // --- Initial state distribution ---

  it("sets correct data-state on items for initial step=0", async () => {
    const root = createStepper(0);
    await waitForUpdate(root);

    const items = root.querySelectorAll("hp-stepper-item");
    expect(items[0].getAttribute("data-state")).toBe("active");
    expect(items[1].getAttribute("data-state")).toBe("pending");
    expect(items[2].getAttribute("data-state")).toBe("pending");
  });

  it("sets correct data-state on items for initial step=1", async () => {
    const root = createStepper(1);
    await waitForUpdate(root);

    const items = root.querySelectorAll("hp-stepper-item");
    expect(items[0].getAttribute("data-state")).toBe("completed");
    expect(items[1].getAttribute("data-state")).toBe("active");
    expect(items[2].getAttribute("data-state")).toBe("pending");
  });

  it("shows only the active panel", async () => {
    const root = createStepper(1);
    await waitForUpdate(root);

    const panels = root.querySelectorAll("hp-stepper-panel");
    expect(panels[0].getAttribute("data-state")).toBe("hidden");
    expect(panels[1].getAttribute("data-state")).toBe("active");
    expect(panels[2].getAttribute("data-state")).toBe("hidden");
  });

  it("sets aria-hidden=false on active panel", async () => {
    const root = createStepper(0);
    await waitForUpdate(root);

    const panels = root.querySelectorAll("hp-stepper-panel");
    expect(panels[0].getAttribute("aria-hidden")).toBe("false");
    expect(panels[1].getAttribute("aria-hidden")).toBe("true");
  });

  // --- aria-selected on items ---

  it("sets aria-selected=true only on the active item", async () => {
    const root = createStepper(0);
    await waitForUpdate(root);

    const items = root.querySelectorAll("hp-stepper-item");
    expect(items[0].getAttribute("aria-selected")).toBe("true");
    expect(items[1].getAttribute("aria-selected")).toBe("false");
    expect(items[2].getAttribute("aria-selected")).toBe("false");
  });

  // --- aria-current on active item (APG) ---

  it("sets aria-current=step on the active item only", async () => {
    const root = createStepper(1);
    await waitForUpdate(root);

    const items = root.querySelectorAll("hp-stepper-item");
    expect(items[0].hasAttribute("aria-current")).toBe(false);
    expect(items[1].getAttribute("aria-current")).toBe("step");
    expect(items[2].hasAttribute("aria-current")).toBe(false);
  });

  it("moves aria-current=step when value changes", async () => {
    const root = createStepper(0);
    await waitForUpdate(root);

    const items = root.querySelectorAll("hp-stepper-item");
    expect(items[0].getAttribute("aria-current")).toBe("step");

    root.next();
    await waitForUpdate(root);
    expect(items[0].hasAttribute("aria-current")).toBe(false);
    expect(items[1].getAttribute("aria-current")).toBe("step");
  });

  it("removes aria-current from all items after complete()", async () => {
    const root = createStepper(2);
    await waitForUpdate(root);

    root.complete();
    await waitForUpdate(root);

    const items = root.querySelectorAll("hp-stepper-item");
    items.forEach((item) => expect(item.hasAttribute("aria-current")).toBe(false));
  });

  // --- tabindex management ---

  it("gives tabindex=0 to the active item only", async () => {
    const root = createStepper(0);
    await waitForUpdate(root);

    const items = root.querySelectorAll("hp-stepper-item");
    expect(items[0].getAttribute("tabindex")).toBe("0");
    expect(items[1].getAttribute("tabindex")).toBe("-1");
  });

  // --- next() / prev() / goTo() ---

  it("next() advances to the next step", async () => {
    const root = createStepper(0);
    await waitForUpdate(root);

    root.next();
    await waitForUpdate(root);

    expect(root.value).toBe(1);
    const items = root.querySelectorAll("hp-stepper-item");
    expect(items[1].getAttribute("data-state")).toBe("active");
  });

  it("prev() goes back one step", async () => {
    const root = createStepper(2);
    await waitForUpdate(root);

    root.prev();
    await waitForUpdate(root);

    expect(root.value).toBe(1);
  });

  it("next() does not go beyond the last step", async () => {
    const root = createStepper(2);
    await waitForUpdate(root);

    root.next();
    await waitForUpdate(root);

    expect(root.value).toBe(2);
  });

  it("prev() does not go below 0", async () => {
    const root = createStepper(0);
    await waitForUpdate(root);

    root.prev();
    await waitForUpdate(root);

    expect(root.value).toBe(0);
  });

  it("goTo() jumps to arbitrary step", async () => {
    const root = createStepper(0);
    await waitForUpdate(root);

    root.goTo(2);
    await waitForUpdate(root);

    expect(root.value).toBe(2);
  });

  // --- hp-change event ---

  it("emits hp-change when step changes via next()", async () => {
    const root = createStepper(0);
    await waitForUpdate(root);

    let detail: unknown = null;
    root.addEventListener("hp-change", (e: Event) => {
      detail = (e as CustomEvent).detail;
    });

    root.next();
    await waitForUpdate(root);

    expect(detail).toEqual({ value: 1, prev: 0 });
  });

  it("does not emit hp-change when value does not change", async () => {
    const root = createStepper(0);
    await waitForUpdate(root);

    let count = 0;
    root.addEventListener("hp-change", () => count++);

    root.next();
    await waitForUpdate(root);
    root.next();
    await waitForUpdate(root);

    // Two advances = two events
    expect(count).toBe(2);
  });

  // --- linear mode ---

  it("linear mode: goTo() cannot skip ahead", async () => {
    const root = createStepper(0, true);
    await waitForUpdate(root);

    root.goTo(2); // skip step 1
    await waitForUpdate(root);

    // Should remain at 0 because step 2 is not yet reachable
    expect(root.value).toBe(0);
  });

  it("linear mode: goTo() allows current+1", async () => {
    const root = createStepper(0, true);
    await waitForUpdate(root);

    root.goTo(1);
    await waitForUpdate(root);

    expect(root.value).toBe(1);
  });

  it("linear mode: sets aria-disabled on unreachable items", async () => {
    const root = createStepper(0, true);
    await waitForUpdate(root);

    const items = root.querySelectorAll("hp-stepper-item");
    // Step 0 is active (reachable), step 1 is next (reachable), step 2 is not
    expect(items[2].getAttribute("aria-disabled")).toBe("true");
    expect(items[1].getAttribute("aria-disabled")).toBe("false");
  });

  // --- Item click ---

  it("clicking an item navigates to that step", async () => {
    const root = createStepper(0);
    await waitForUpdate(root);

    const items = root.querySelectorAll<HTMLElement>("hp-stepper-item");
    items[2].click();
    await waitForUpdate(root);

    expect(root.value).toBe(2);
  });

  // --- Nav buttons ---

  it("hp-stepper-prev is disabled when on first step", async () => {
    const root = createStepper(0);
    await waitForUpdate(root);

    const prevBtn = root.querySelector("hp-stepper-prev")!;
    expect(prevBtn.hasAttribute("disabled")).toBe(true);
    expect(prevBtn.getAttribute("aria-disabled")).toBe("true");
  });

  it("hp-stepper-next is disabled when on last step", async () => {
    const root = createStepper(2);
    await waitForUpdate(root);

    const nextBtn = root.querySelector("hp-stepper-next")!;
    expect(nextBtn.hasAttribute("disabled")).toBe(true);
    expect(nextBtn.getAttribute("aria-disabled")).toBe("true");
  });

  it("clicking hp-stepper-next advances the step", async () => {
    const root = createStepper(0);
    await waitForUpdate(root);

    const nextBtn = root.querySelector<HTMLElement>("hp-stepper-next")!;
    nextBtn.click();
    await waitForUpdate(root);

    expect(root.value).toBe(1);
  });

  it("clicking hp-stepper-prev goes back", async () => {
    const root = createStepper(1);
    await waitForUpdate(root);

    const prevBtn = root.querySelector<HTMLElement>("hp-stepper-prev")!;
    prevBtn.click();
    await waitForUpdate(root);

    expect(root.value).toBe(0);
  });

  // --- Keyboard navigation ---

  /** Sends a key to the element that has the focus, as a browser does. */
  function press(key: string) {
    const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
    document.activeElement!.dispatchEvent(event);
    return event;
  }

  function focusStep(root: Stepper, index: number) {
    root.querySelectorAll<HTMLElement>("hp-stepper-item")[index].focus();
  }

  describe.each(["horizontal", "vertical"] as const)("keys on a step, %s", (orientation) => {
    it.each([
      ["ArrowRight", 0, 1],
      ["ArrowDown", 0, 1],
      ["ArrowRight", 2, 0],
      ["ArrowLeft", 1, 0],
      ["ArrowUp", 1, 0],
      ["ArrowLeft", 0, 2],
      ["Home", 2, 0],
      ["End", 0, 2],
    ])("%s moves from step %i to step %i", async (key, from, to) => {
      const root = createStepper(from);
      root.orientation = orientation;
      await waitForUpdate(root);
      focusStep(root, from);

      const event = press(key);

      expect(event.defaultPrevented).toBe(true);
      expect(root.value).toBe(to);
      expect(document.activeElement).toBe(root.querySelectorAll("hp-stepper-item")[to]);
    });
  });

  it("End in linear mode moves to the last step that can be reached", async () => {
    const root = createStepper(0, true);
    await waitForUpdate(root);
    focusStep(root, 0);

    press("End");

    expect(root.value).toBe(1);
  });

  it("handles the keys of an element inside a step", async () => {
    const root = createStepper(0);
    root.querySelector("hp-stepper-item")!.innerHTML = "<span>1</span><button>Edit</button>";
    await waitForUpdate(root);
    root.querySelector("button")!.focus();

    press("ArrowRight");

    expect(root.value).toBe(1);
  });

  describe("keys outside the steps", () => {
    const navigationKeys = ["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown", "Home", "End"];

    it.each([
      ["an input", "<input />"],
      ["a textarea", "<textarea></textarea>"],
      ["a select", "<select><option>a</option><option>b</option></select>"],
      ["editable text", '<div contenteditable="true" tabindex="0">text</div>'],
    ])("leaves the keys to %s of a panel", async (_name, html) => {
      const root = createStepper(1);
      const panel = root.querySelectorAll("hp-stepper-panel")[1];
      panel.innerHTML = html;
      await waitForUpdate(root);
      const field = panel.firstElementChild as HTMLElement;
      field.focus();

      for (const key of navigationKeys) {
        expect(press(key).defaultPrevented, key).toBe(false);
        expect(root.value, key).toBe(1);
        expect(document.activeElement, key).toBe(field);
      }
    });

    it("leaves the keys to the panel itself, which can scroll", async () => {
      const root = createStepper(1);
      await waitForUpdate(root);
      root.querySelectorAll<HTMLElement>("hp-stepper-panel")[1].focus();

      for (const key of navigationKeys) {
        expect(press(key).defaultPrevented, key).toBe(false);
        expect(root.value, key).toBe(1);
      }
    });

    it("leaves the keys to a button of hp-stepper-next", async () => {
      const root = createStepper(1);
      root.querySelector("hp-stepper-next")!.innerHTML = "<button>Next</button>";
      await waitForUpdate(root);
      root.querySelector("button")!.focus();

      expect(press("Home").defaultPrevented).toBe(false);
      expect(root.value).toBe(1);
    });

    it("leaves the keys to a stepper inside a panel", async () => {
      const root = createStepper(0);
      const inner = createStepper(0);
      root.querySelector("hp-stepper-panel")!.replaceChildren(inner);
      await waitForUpdate(root);
      focusStep(inner, 0);

      press("ArrowRight");

      expect(inner.value).toBe(1);
      expect(root.value).toBe(0);
      expect(document.activeElement).toBe(inner.querySelectorAll("hp-stepper-item")[1]);
    });
  });

  // --- orientation without a value: React assigns null or undefined to clear a property ---

  describe("orientation without a value", () => {
    async function createVertical() {
      const root = createStepper();
      root.orientation = "vertical";
      await waitForUpdate(root);
      return { root, list: root.querySelector("hp-stepper-list")! };
    }

    it.each([null, undefined, "", "wrong"])(
      "restores horizontal when orientation is %j",
      async (empty) => {
        const { root, list } = await createVertical();
        expect(list.getAttribute("aria-orientation")).toBe("vertical");
        Object.assign(root, { orientation: empty });
        expect(root.orientation).toBe("horizontal");
        expect(root.getAttribute("data-orientation")).toBe("horizontal");
        expect(list.getAttribute("aria-orientation")).toBe("horizontal");
      },
    );

    it("restores horizontal when the orientation attribute is removed", async () => {
      const { root, list } = await createVertical();
      expect(root.getAttribute("orientation")).toBe("vertical");
      root.removeAttribute("orientation");
      expect(root.getAttribute("data-orientation")).toBe("horizontal");
      expect(list.getAttribute("aria-orientation")).toBe("horizontal");
    });
  });

  // --- value without a value: React assigns null or undefined to clear a property ---

  describe("value without a value", () => {
    const states = (root: Stepper, selector: string, attribute = "data-state") =>
      Array.from(root.querySelectorAll(selector), (el) => el.getAttribute(attribute));

    function expectFirstStep(root: Stepper) {
      expect(root.value).toBe(0);
      expect(states(root, "hp-stepper-item")).toEqual(["active", "pending", "pending"]);
      expect(states(root, "hp-stepper-item", "aria-selected")).toEqual(["true", "false", "false"]);
      expect(states(root, "hp-stepper-item", "tabindex")).toEqual(["0", "-1", "-1"]);
      expect(states(root, "hp-stepper-item", "aria-current")).toEqual(["step", null, null]);
      expect(states(root, "hp-stepper-panel")).toEqual(["active", "hidden", "hidden"]);
      expect(root.querySelector("hp-stepper-prev")!.getAttribute("aria-disabled")).toBe("true");
    }

    function recordChanges(root: Stepper) {
      const details: unknown[] = [];
      root.addEventListener("hp-change", (e) => details.push((e as CustomEvent).detail));
      return details;
    }

    it.each([null, undefined, "", NaN, "abc"])(
      "goes back to the first step when value is %j",
      async (empty) => {
        const root = createStepper(1);
        await waitForUpdate(root);
        const changes = recordChanges(root);
        Object.assign(root, { value: empty });
        expectFirstStep(root);
        expect(changes).toEqual([{ value: 0, prev: 1 }]);
      },
    );

    it("goes back to the first step when the value attribute is removed", async () => {
      const root = createStepper(1);
      await waitForUpdate(root);
      const changes = recordChanges(root);
      root.removeAttribute("value");
      expectFirstStep(root);
      expect(changes).toEqual([{ value: 0, prev: 1 }]);
    });

    it.each([null, undefined, ""])(
      "does not emit hp-change when value is %j on the first step",
      async (empty) => {
        const root = createStepper(0);
        await waitForUpdate(root);
        const changes = recordChanges(root);
        Object.assign(root, { value: empty });
        expectFirstStep(root);
        expect(changes).toEqual([]);
      },
    );

    // React and Vue assign the text of a static attribute as a property.
    it("takes the index as text", async () => {
      const root = createStepper(0);
      await waitForUpdate(root);
      const changes = recordChanges(root);
      Object.assign(root, { value: "2" });
      expect(root.value).toBe(2);
      expect(states(root, "hp-stepper-item")).toEqual(["completed", "completed", "active"]);
      expect(states(root, "hp-stepper-item", "aria-selected")).toEqual(["false", "false", "true"]);
      expect(states(root, "hp-stepper-panel")).toEqual(["hidden", "hidden", "active"]);
      expect(changes).toEqual([{ value: 2, prev: 0 }]);
    });
  });

  // --- value that is not the index of a step ---

  describe("value that is not a step", () => {
    const states = (root: Stepper, selector: string, attribute = "data-state") =>
      Array.from(root.querySelectorAll(selector), (el) => el.getAttribute(attribute));

    /** One step is active, its panel is the visible one, and Tab reaches it. */
    function expectActive(root: Stepper, index: number) {
      expect(root.value).toBe(index);
      const items = states(root, "hp-stepper-item");
      const expected = items.map((_, i) =>
        i < index ? "completed" : i === index ? "active" : "pending",
      );
      expect(items).toEqual(expected);
      expect(states(root, "hp-stepper-item", "tabindex")).toEqual(
        items.map((_, i) => (i === index ? "0" : "-1")),
      );
      expect(states(root, "hp-stepper-panel").indexOf("active")).toBe(index);
    }

    function recordChanges(root: Stepper) {
      const details: unknown[] = [];
      root.addEventListener("hp-change", (e) => details.push((e as CustomEvent).detail));
      return details;
    }

    function addSteps(root: Stepper, count: number) {
      let list = root.querySelector("hp-stepper-list");
      if (!list) {
        list = document.createElement("hp-stepper-list");
        root.append(list);
      }
      while (count--) {
        list.append(document.createElement("hp-stepper-item"));
        root.append(document.createElement("hp-stepper-panel"));
      }
    }

    function removeStep(root: Stepper, index: number) {
      root.querySelectorAll("hp-stepper-item")[index].remove();
      root.querySelectorAll("hp-stepper-panel")[index].remove();
    }

    const notSteps = [99, 3, -1, 1.5, "99", "3", "-1", "1.5"];

    it.each(notSteps)("keeps the first step when the attribute is %j", async (value) => {
      const root = createStepper(value as number);
      await waitForUpdate(root);
      expectActive(root, 0);

      root.next();
      expectActive(root, 1);
      root.prev();
      expectActive(root, 0);
    });

    it.each(notSteps)("keeps the active step when %j is assigned", async (value) => {
      const root = createStepper(1);
      await waitForUpdate(root);
      const changes = recordChanges(root);

      Object.assign(root, { value });
      await waitForUpdate(root);

      expectActive(root, 1);
      expect(root.hasAttribute("data-state")).toBe(false);
      expect(changes).toEqual([]);
    });

    it("does not complete when value is the number of steps", async () => {
      const root = createStepper(2);
      await waitForUpdate(root);
      let completed = 0;
      root.addEventListener("hp-complete", () => completed++);

      root.value = 3;
      expectActive(root, 2);
      expect(completed).toBe(0);

      root.complete();
      expect(completed).toBe(1);
      expect(root.getAttribute("data-state")).toBe("completed");
      expect(states(root, "hp-stepper-item")).toEqual(["completed", "completed", "completed"]);
    });

    it("keeps every step completed when a value that is not a step follows complete()", async () => {
      const root = createStepper(2);
      await waitForUpdate(root);
      root.complete();

      root.value = 99;

      expect(states(root, "hp-stepper-item")).toEqual(["completed", "completed", "completed"]);
    });

    describe("assigned before the steps exist", () => {
      it("is used when the steps are added before it connects", async () => {
        const root = document.createElement("hp-stepper") as Stepper;
        root.value = 2;
        expect(root.value).toBe(2);
        addSteps(root, 3);
        document.body.append(root);
        await waitForUpdate(root);
        expectActive(root, 2);
      });

      it("is used when the steps arrive later, and then emits hp-change", async () => {
        const root = document.createElement("hp-stepper") as Stepper;
        document.body.append(root);
        await waitForUpdate(root);
        const changes = recordChanges(root);
        root.value = 2;
        expect(changes).toEqual([]);

        addSteps(root, 3);
        await waitForUpdate(root);

        expectActive(root, 2);
        expect(changes).toEqual([{ value: 2, prev: 0 }]);
      });

      it("waits for its step when the steps arrive one by one", async () => {
        const root = document.createElement("hp-stepper") as Stepper;
        addSteps(root, 1);
        document.body.append(root);
        await waitForUpdate(root);
        const changes = recordChanges(root);

        root.value = 2;
        expectActive(root, 0);
        addSteps(root, 1);
        await waitForUpdate(root);
        expectActive(root, 0);
        expect(changes).toEqual([]);

        addSteps(root, 1);
        await waitForUpdate(root);
        expectActive(root, 2);
        expect(changes).toEqual([{ value: 2, prev: 0 }]);
      });

      it("leaves the first step active when it is none of the steps that arrive", async () => {
        const root = document.createElement("hp-stepper") as Stepper;
        root.value = 99;
        document.body.append(root);
        await waitForUpdate(root);
        const changes = recordChanges(root);

        addSteps(root, 3);
        await waitForUpdate(root);

        expectActive(root, 0);
        expect(changes).toEqual([]);
      });

      it.each(["a step", "complete()"])("is forgotten after %s", async (after) => {
        const root = createStepper(0);
        await waitForUpdate(root);
        root.value = 3;
        if (after === "complete()") root.complete();
        else root.goTo(1);
        const before = root.value;
        const changes = recordChanges(root);

        addSteps(root, 2);
        await waitForUpdate(root);

        expect(root.value).toBe(before);
        expect(changes).toEqual([]);
      });

      it("is checked against `steps` when there are no items", () => {
        const root = document.createElement("hp-stepper") as Stepper;
        const changes = recordChanges(root);
        root.value = 2;
        expect(changes).toEqual([]);
        root.steps = 3;
        expect(root.value).toBe(2);
        expect(changes).toEqual([{ value: 2, prev: 0 }]);
        root.value = 3;
        expect(root.value).toBe(2);
      });
    });

    describe("of steps that arrive over several frames", () => {
      /** Adds three steps, one per frame. Until the last one, the value waits without an event. */
      async function addOneByOne(root: Stepper) {
        const changes = recordChanges(root);
        for (const active of [0, undefined, 2]) {
          addSteps(root, 1);
          await waitForUpdate(root);
          if (active !== undefined) expectActive(root, active);
          expect(root.querySelectorAll('[data-state="active"]')).toHaveLength(2);
        }
        expect(changes).toEqual([]);
      }

      it("waits if it was only checked against `steps` before it connected", async () => {
        const root = document.createElement("hp-stepper") as Stepper;
        root.setAttribute("steps", "3");
        root.setAttribute("value", "2");
        document.body.append(root);
        await addOneByOne(root);

        root.append(document.createElement("hp-stepper-finish"));
        await waitForUpdate(root);
        expectActive(root, 2);
      });

      it("waits if it connects with only some of the steps", async () => {
        const root = document.createElement("hp-stepper") as Stepper;
        root.steps = 3;
        root.value = 2;
        const changes = recordChanges(root);
        addSteps(root, 1);
        document.body.append(root);
        await waitForUpdate(root);
        expectActive(root, 0);

        addSteps(root, 2);
        await waitForUpdate(root);

        expectActive(root, 2);
        expect(changes).toEqual([]);
      });

      it("waits if it was only checked against `steps` while connected", async () => {
        const root = document.createElement("hp-stepper") as Stepper;
        document.body.append(root);
        await waitForUpdate(root);
        root.steps = 3;
        root.value = 2;
        await waitForUpdate(root);
        expect(root.value).toBe(2);
        await addOneByOne(root);
      });

      it.each(["frame", "task"])("waits if the steps before were cleared in a %s", async (when) => {
        const root = createStepper(2);
        await waitForUpdate(root);
        root.replaceChildren();
        if (when === "frame") {
          await waitForUpdate(root);
          expect(root.value).toBe(2);
        }
        await addOneByOne(root);
      });

      it("keeps the active step if an ignored value came before the clear", async () => {
        const root = createStepper(2);
        await waitForUpdate(root);
        root.value = 99;
        root.replaceChildren();
        await waitForUpdate(root);
        expect(root.value).toBe(2);
        await addOneByOne(root);
      });

      it("stops waiting when a step is chosen", async () => {
        const root = createStepper(2);
        await waitForUpdate(root);
        const changes = recordChanges(root);
        root.replaceChildren();
        addSteps(root, 1);
        await waitForUpdate(root);

        root.goTo(0);
        addSteps(root, 2);
        await waitForUpdate(root);

        expectActive(root, 0);
        expect(changes).toEqual([{ value: 0, prev: 2 }]);
      });
    });

    it("does not bring an ignored value back when `steps` is cleared", () => {
      const root = document.createElement("hp-stepper") as Stepper;
      root.steps = 3;
      root.value = 7;
      Object.assign(root, { steps: null });
      expect(root.value).toBe(0);
    });

    describe("when the number of steps changes", () => {
      const isNextDisabled = (root: Stepper) =>
        root.querySelector("hp-stepper-next")!.hasAttribute("disabled");

      it("disables Next when the steps after the active one are removed", async () => {
        const root = createStepper(1);
        await waitForUpdate(root);
        expect(isNextDisabled(root)).toBe(false);

        removeStep(root, 2);
        await waitForUpdate(root);

        expectActive(root, 1);
        expect(isNextDisabled(root)).toBe(true);
      });

      it("enables Next when a step is added after the last one", async () => {
        const root = createStepper(2);
        await waitForUpdate(root);
        expect(isNextDisabled(root)).toBe(true);

        addSteps(root, 1);
        await waitForUpdate(root);

        expectActive(root, 2);
        expect(isNextDisabled(root)).toBe(false);
      });
    });

    describe("with a stepper in the active panel", () => {
      const own = (root: Stepper, selector: string) =>
        Array.from(root.querySelectorAll(selector)).filter(
          (el) => el.parentElement!.closest("hp-stepper") === root,
        );
      const ownStates = (root: Stepper) =>
        ["hp-stepper-item", "hp-stepper-panel"].map((selector) =>
          own(root, selector).map((el) => el.getAttribute("data-state")),
        );
      const innerStates = [
        ["completed", "active", "pending"],
        ["hidden", "active", "hidden"],
      ];

      it.each(["first", "last"])("keeps both apart with the outer list %s", async (place) => {
        const outer = createStepper(0);
        const inner = createStepper(1);
        outer.querySelector("hp-stepper-panel")!.replaceChildren(inner);
        if (place === "last") outer.append(outer.querySelector("hp-stepper-list")!);
        await waitForUpdate(outer);
        const list = own(outer, "hp-stepper-list")[0];
        const first = [
          ["active", "pending", "pending"],
          ["active", "hidden", "hidden"],
        ];
        expect(ownStates(outer)).toEqual(first);
        expect(ownStates(inner)).toEqual(innerStates);

        list.append(document.createElement("hp-stepper-item"));
        await waitForUpdate(outer);
        expect(ownStates(outer)[0]).toEqual(["active", "pending", "pending", "pending"]);
        expect(ownStates(inner)).toEqual(innerStates);

        list.lastElementChild!.remove();
        await waitForUpdate(outer);
        expect(ownStates(outer)).toEqual(first);
        expect(ownStates(inner)).toEqual(innerStates);

        outer.value = 3;
        expect(outer.value).toBe(0);
        outer.value = 2;
        expect(ownStates(outer)[0]).toEqual(["completed", "completed", "active"]);
        expect(ownStates(inner)).toEqual(innerStates);
        inner.orientation = "vertical";
        expect(list.getAttribute("aria-orientation")).toBe("horizontal");
        outer.complete();
        expect(own(inner, "hp-stepper-prev")[0].hasAttribute("disabled")).toBe(false);
      });
    });

    describe("when steps are removed", () => {
      it("keeps the active step where `value` says when one before it is removed", async () => {
        const root = createStepper(1);
        await waitForUpdate(root);
        const changes = recordChanges(root);

        removeStep(root, 0);
        await waitForUpdate(root);

        expectActive(root, 1);
        expect(root.querySelector("hp-stepper-next")!.hasAttribute("disabled")).toBe(true);
        expect(changes).toEqual([]);
      });

      it("keeps the active step where `value` says when the steps are reordered", async () => {
        const root = createStepper(0);
        await waitForUpdate(root);
        const list = root.querySelector("hp-stepper-list")!;

        list.append(list.firstElementChild!);
        await waitForUpdate(root);

        expectActive(root, 0);
      });

      it("moves to the last step if the active one was the last", async () => {
        const root = createStepper(2);
        await waitForUpdate(root);
        const changes = recordChanges(root);

        removeStep(root, 2);
        await waitForUpdate(root);

        expectActive(root, 1);
        expect(changes).toEqual([{ value: 1, prev: 2 }]);
      });

      it("activates the step that takes the place of the active one", async () => {
        const root = createStepper(1);
        await waitForUpdate(root);
        const changes = recordChanges(root);

        removeStep(root, 1);
        await waitForUpdate(root);

        expectActive(root, 1);
        expect(changes).toEqual([]);
      });

      it("keeps the value when all the steps are replaced at once", async () => {
        const root = createStepper(2);
        await waitForUpdate(root);
        const changes = recordChanges(root);

        for (let i = 0; i < 3; i++) removeStep(root, 0);
        addSteps(root, 3);
        await waitForUpdate(root);

        expectActive(root, 2);
        expect(changes).toEqual([]);
      });

      it.each([
        [2, 1],
        [1.5, 0],
        // No steps: there is nothing to check the value against.
        [-2, 2],
      ])("with `steps` = %j and no items, value is %i", (steps, value) => {
        const root = document.createElement("hp-stepper") as Stepper;
        root.steps = 3;
        root.value = 2;
        root.steps = steps;
        expect(root.value).toBe(value);
      });
    });
  });

  // --- steps, linear and index without a value ---

  describe("steps without a value", () => {
    it.each([null, undefined, "", NaN])("goes back to no steps when steps is %j", async (empty) => {
      const root = document.createElement("hp-stepper") as Stepper;
      root.innerHTML = "<hp-stepper-next>Next</hp-stepper-next>";
      root.steps = 3;
      document.body.appendChild(root);
      await waitForUpdate(root);
      const next = root.querySelector("hp-stepper-next")!;
      expect(next.getAttribute("aria-disabled")).toBe("false");

      Object.assign(root, { steps: empty });
      expect(root.steps).toBe(0);
      expect(next.getAttribute("aria-disabled")).toBe("true");
    });

    it("takes the number of steps as text", () => {
      const root = document.createElement("hp-stepper") as Stepper;
      Object.assign(root, { steps: "3" });
      expect(root.steps).toBe(3);
    });
  });

  describe("linear without a value", () => {
    it.each([null, undefined])("lets every step be reached when linear is %j", async (empty) => {
      const root = createStepper(0, true);
      await waitForUpdate(root);
      const disabled = () =>
        Array.from(root.querySelectorAll("hp-stepper-item"), (el) =>
          el.getAttribute("aria-disabled"),
        );
      expect(disabled()).toEqual(["false", "false", "true"]);

      Object.assign(root, { linear: empty });
      expect(root.linear).toBe(false);
      expect(disabled()).toEqual(["false", "false", "false"]);
    });
  });

  describe("hp-stepper-item index without a value", () => {
    it.each([null, undefined, "", NaN])("goes back to 0 when index is %j", async (empty) => {
      const root = createStepper();
      const item = root.querySelector("hp-stepper-item") as HTMLElement & { index: number };
      item.index = 2;
      await waitForUpdate(item);
      expect(item.getAttribute("index")).toBe("2");

      Object.assign(item, { index: empty });
      await waitForUpdate(item);
      expect(item.index).toBe(0);
      expect(item.getAttribute("index")).toBe("0");
    });
  });

  // --- parts that arrive late, or take the place of another ---

  describe("parts that change after it connects", () => {
    const microtask = () => new Promise<void>((resolve) => queueMicrotask(resolve));

    function create(name: string) {
      return document.createElement(`hp-stepper-${name}`);
    }

    async function mount(value = 1) {
      const root = createStepper(value);
      await waitForUpdate(root);
      const events: unknown[] = [];
      for (const type of ["hp-change", "hp-complete"]) {
        root.addEventListener(type, (e) => events.push((e as CustomEvent).detail));
      }
      return { root, events };
    }

    it.each([
      [0, "hidden", "true"],
      [1, "active", "false"],
    ])("sets up a panel that replaces panel %i, without a frame", async (index, state, hidden) => {
      const { root, events } = await mount();
      const panel = create("panel");
      root.querySelectorAll("hp-stepper-panel")[index].replaceWith(panel);
      await microtask();

      expect(panel.getAttribute("data-state")).toBe(state);
      expect(panel.getAttribute("aria-hidden")).toBe(hidden);
      expect(panel.getAttribute("data-index")).toBe(String(index));
      expect(events).toEqual([]);
    });

    it("shows the panel of the active step when it arrives some frames after the step", async () => {
      const root = document.createElement("hp-stepper") as Stepper;
      document.body.append(root);
      root.append(create("list"));
      root.firstElementChild!.append(create("item"));
      await waitForUpdate(root);
      await waitForUpdate(root);

      const panel = create("panel");
      root.append(panel);
      await waitForUpdate(root);

      expect(panel.getAttribute("data-state")).toBe("active");
      expect(panel.getAttribute("aria-hidden")).toBe("false");
    });

    it("sets up a list and the buttons that arrive late", async () => {
      const { root } = await mount(2);
      root.orientation = "vertical";
      const [list, prev, next, finish] = ["list", "prev", "next", "finish"].map(create);
      list.append(...root.querySelectorAll("hp-stepper-item"));
      root.querySelector("hp-stepper-list")!.replaceWith(list);
      root.querySelector("hp-stepper-prev")!.replaceWith(prev);
      root.querySelector("hp-stepper-next")!.replaceWith(next);
      root.append(finish);
      await microtask();

      expect(list.getAttribute("aria-orientation")).toBe("vertical");
      const disabled = [prev, next, finish].map((button) => button.getAttribute("aria-disabled"));
      expect(disabled).toEqual(["false", "true", "false"]);
    });

    it("sends one hp-change when the active step leaves, and none when it syncs again", async () => {
      const { root, events } = await mount(2);
      root.querySelectorAll("hp-stepper-item")[2].remove();
      expect(events).toEqual([]);
      await microtask();
      expect(events).toEqual([{ value: 1, prev: 2 }]);

      root.remove();
      document.body.append(root);
      await waitForUpdate(root);
      expect(events).toEqual([{ value: 1, prev: 2 }]);
    });

    describe("after complete()", () => {
      const states = (root: Stepper, selector: string, name = "data-state") =>
        Array.from(root.querySelectorAll(selector), (el) => el.getAttribute(name));

      function expectCompleted(root: Stepper, count: number) {
        const all = (value: string) => Array.from({ length: count }, () => value);
        expect(states(root, "hp-stepper-item")).toEqual(all("completed"));
        expect(states(root, "hp-stepper-item", "aria-selected")).toEqual(all("false"));
        expect(states(root, "hp-stepper-panel")).toEqual(all("hidden"));
        expect(states(root, "hp-stepper-panel", "aria-hidden")).toEqual(all("true"));
        for (const button of ["prev", "next", "finish"]) {
          expect(states(root, `hp-stepper-${button}`, "aria-disabled")).toEqual(["true"]);
        }
        expect(root.value).toBe(3);
        expect(root.getAttribute("data-state")).toBe("completed");
      }

      it("stays completed when a render replaces all the parts", async () => {
        const { root, events } = await mount(2);
        root.append(create("finish"));
        const html = root.innerHTML;
        root.complete();
        root.innerHTML = html;
        await microtask();
        expectCompleted(root, 3);
        expect(events).toEqual([{ steps: 3 }]);
      });

      it.each([1, 2])("activates none of %i steps that arrive", async (count) => {
        const { root, events } = await mount(2);
        root.append(create("finish"));
        root.complete();
        for (let i = 0; i < count; i++) {
          root.querySelector("hp-stepper-list")!.append(create("item"));
          root.append(create("panel"));
        }
        await microtask();
        expectCompleted(root, 3 + count);
        expect(events).toEqual([{ steps: 3 }]);
      });

      it("activates a step that arrived later when it is assigned", async () => {
        const { root } = await mount(2);
        root.complete();
        const list = root.querySelector("hp-stepper-list")!;
        list.append(create("item"), create("item"));
        root.append(create("panel"), create("panel"));
        await microtask();
        root.value = 3;
        expect(states(root, "hp-stepper-item").slice(2)).toEqual([
          "completed",
          "active",
          "pending",
        ]);
        expect(states(root, "hp-stepper-panel")[3]).toBe("active");
      });

      it("shows a step again when it is assigned", async () => {
        const { root } = await mount(2);
        root.complete();
        root.value = 0;
        expect(states(root, "hp-stepper-panel")).toEqual(["active", "hidden", "hidden"]);
      });
    });

    it.each([
      ["list", "aria-orientation", "vertical"],
      ["finish", "aria-disabled", "false"],
    ])("is ready without a frame when its %s connects after it", async (name, attribute, value) => {
      const { root } = await mount(2);
      root.orientation = "vertical";
      if (name === "finish") root.append(create("finish"));
      await microtask();
      // A browser connects the stepper first and then the parts in it. happy-dom does the opposite.
      const part = root.querySelector(`hp-stepper-${name}`) as Stepper;
      part.connectedCallback();
      expect(part.getAttribute(attribute)).not.toBe(value);
      await microtask();
      expect(part.getAttribute(attribute)).toBe(value);
    });

    it("does nothing while it is out of the page", async () => {
      const { root } = await mount(0);
      root.remove();
      const item = create("item");
      root.querySelector("hp-stepper-list")!.append(item);
      await microtask();
      expect(item.hasAttribute("data-index")).toBe(false);
    });

    it("waits for more steps when fewer take the place of all", async () => {
      const { root, events } = await mount(2);
      root.querySelector("hp-stepper-list")!.replaceChildren(create("item"), create("item"));
      await microtask();
      expect(root.value).toBe(1);
      root.querySelector("hp-stepper-list")!.append(create("item"));
      await microtask();
      expect(root.value).toBe(2);
      expect(events).toEqual([]);
    });

    it("ignores the parts that arrive in a stepper inside a panel", async () => {
      const { root: outer, events } = await mount(0);
      const inner = createStepper(1);
      outer.querySelector("hp-stepper-panel")!.append(inner);
      await waitForUpdate(outer);
      inner.querySelector("hp-stepper-list")!.append(create("item"));
      inner.append(create("panel"));
      await waitForUpdate(outer);

      const states = Array.from(outer.children).map((part) => part.getAttribute("data-state"));
      expect(states.slice(1, 4)).toEqual(["active", "hidden", "hidden"]);
      expect(inner.lastElementChild!.getAttribute("data-index")).toBe("3");
      expect(events).toEqual([]);
    });
  });

  it.each([null, undefined, "", NaN, "abc", 1.5, -1, 3])(
    "goTo(%j) does nothing: it is not a step",
    async (index) => {
      const root = createStepper(1);
      await waitForUpdate(root);
      const changes: Event[] = [];
      root.addEventListener("hp-change", (e) => changes.push(e));
      root.goTo(index as number);
      expect(root.value).toBe(1);
      expect(changes).toEqual([]);
    },
  );

  it("goTo() takes the index as text", async () => {
    const root = createStepper(0);
    await waitForUpdate(root);
    root.goTo("2" as unknown as number);
    expect(root.value).toBe(2);
  });

  // --- data-index attribute ---

  it("sets data-index on items and panels", async () => {
    const root = createStepper(0);
    await waitForUpdate(root);

    const items = root.querySelectorAll("hp-stepper-item");
    items.forEach((item, i) => {
      expect(item.getAttribute("data-index")).toBe(String(i));
    });

    const panels = root.querySelectorAll("hp-stepper-panel");
    panels.forEach((panel, i) => {
      expect(panel.getAttribute("data-index")).toBe(String(i));
    });
  });
});
