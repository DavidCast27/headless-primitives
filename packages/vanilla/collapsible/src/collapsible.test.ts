import { describe, it, expect, beforeEach } from "vitest";
import "./collapsible.js";

const raf = () => new Promise((r) => requestAnimationFrame(r));

function createCollapsible() {
  const collapsible = document.createElement("hp-collapsible") as any;
  const trigger = document.createElement("hp-collapsible-trigger");
  const content = document.createElement("hp-collapsible-content");
  collapsible.appendChild(trigger);
  collapsible.appendChild(content);
  document.body.appendChild(collapsible);
  return { collapsible, trigger, content };
}

describe("HeadlessCollapsible", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("should register custom elements", () => {
    expect(customElements.get("hp-collapsible")).toBeDefined();
    expect(customElements.get("hp-collapsible-trigger")).toBeDefined();
    expect(customElements.get("hp-collapsible-content")).toBeDefined();
  });

  it("should initialize with closed state by default", async () => {
    const { collapsible, trigger, content } = createCollapsible();
    await raf();
    expect(collapsible.open).toBe(false);
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(content.getAttribute("data-state")).toBe("closed");
  });

  it("should initialize with open state when attribute is present", async () => {
    const collapsible = document.createElement("hp-collapsible") as any;
    collapsible.setAttribute("open", "");
    const trigger = document.createElement("hp-collapsible-trigger");
    const content = document.createElement("hp-collapsible-content");
    collapsible.appendChild(trigger);
    collapsible.appendChild(content);
    document.body.appendChild(collapsible);
    await raf();
    expect(collapsible.open).toBe(true);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(content.getAttribute("data-state")).toBe("open");
  });

  it("should toggle open state when trigger is clicked", async () => {
    const { collapsible, trigger, content } = createCollapsible();
    await raf();
    expect(collapsible.open).toBe(false);
    trigger.click();
    expect(collapsible.open).toBe(true);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(content.getAttribute("data-state")).toBe("open");
    trigger.click();
    expect(collapsible.open).toBe(false);
    expect(content.getAttribute("data-state")).toBe("closed");
  });

  it("should emit events when state changes", async () => {
    const { collapsible, trigger } = createCollapsible();
    await raf();
    const openEvents: any[] = [];
    const closeEvents: any[] = [];
    const changeEvents: any[] = [];
    collapsible.addEventListener("hp-open", (e: any) => openEvents.push(e.detail));
    collapsible.addEventListener("hp-close", (e: any) => closeEvents.push(e.detail));
    collapsible.addEventListener("hp-change", (e: any) => changeEvents.push(e.detail));
    trigger.click();
    expect(openEvents).toHaveLength(1);
    expect(changeEvents[0]).toEqual({ open: true });
    trigger.click();
    expect(closeEvents).toHaveLength(1);
    expect(changeEvents[1]).toEqual({ open: false });
  });

  it("should handle keyboard interaction", async () => {
    const { collapsible, trigger } = createCollapsible();
    await raf();
    trigger.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    expect(collapsible.open).toBe(true);
    trigger.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
    expect(collapsible.open).toBe(false);
  });

  it("should handle disabled state", async () => {
    const collapsible = document.createElement("hp-collapsible") as any;
    collapsible.setAttribute("disabled", "");
    const trigger = document.createElement("hp-collapsible-trigger");
    const content = document.createElement("hp-collapsible-content");
    collapsible.appendChild(trigger);
    collapsible.appendChild(content);
    document.body.appendChild(collapsible);
    await raf();
    expect(collapsible.disabled).toBe(true);
    expect(trigger.hasAttribute("disabled")).toBe(true);
    trigger.click();
    expect(collapsible.open).toBe(false);
  });

  it("should set up proper ARIA relationships", async () => {
    const { trigger, content } = createCollapsible();
    await raf();
    expect(trigger.getAttribute("aria-controls")).toBe(content.getAttribute("id"));
    expect(content.getAttribute("aria-labelledby")).toBe(trigger.getAttribute("id"));
    expect(content.getAttribute("role")).toBe("region");
    expect(trigger.getAttribute("role")).toBe("button");
  });

  it("should allow programmatic control via properties", async () => {
    const { collapsible, trigger, content } = createCollapsible();
    await raf();
    collapsible.open = true;
    await collapsible.updateComplete;
    await raf();
    await raf();
    expect(collapsible.open).toBe(true);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(content.getAttribute("data-state")).toBe("open");
    collapsible.open = false;
    await collapsible.updateComplete;
    await raf();
    await raf();
    expect(content.getAttribute("data-state")).toBe("closed");
  });

  it("setting open syncs data-state synchronously", async () => {
    const { collapsible, content } = createCollapsible();
    await raf();
    collapsible.open = true;
    expect(content.getAttribute("data-state")).toBe("open");
    collapsible.open = false;
    expect(content.getAttribute("data-state")).toBe("closed");
  });

  it("should handle trigger disabled state independently", async () => {
    const { trigger } = createCollapsible();
    await raf();
    trigger.setAttribute("disabled", "");
    await (trigger as any).updateComplete;
    expect((trigger as any).disabled).toBe(true);
    expect(trigger.getAttribute("aria-disabled")).toBe("true");
    expect(trigger.hasAttribute("tabindex")).toBe(false);
  });
});

describe("HeadlessCollapsibleTrigger", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("should have proper button role and tabindex", () => {
    const trigger = document.createElement("hp-collapsible-trigger");
    document.body.appendChild(trigger);
    expect(trigger.getAttribute("role")).toBe("button");
    expect(trigger.getAttribute("tabindex")).toBe("0");
  });

  it("should remove tabindex when disabled", () => {
    const trigger = document.createElement("hp-collapsible-trigger");
    trigger.setAttribute("disabled", "");
    document.body.appendChild(trigger);
    expect(trigger.hasAttribute("tabindex")).toBe(false);
    expect(trigger.getAttribute("aria-disabled")).toBe("true");
  });
});

describe("disabled of hp-collapsible and of its trigger", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  // Lit reflects a property in a microtask
  const reflected = () => new Promise((resolve) => setTimeout(resolve));

  it("disables the trigger while the collapsible is disabled", async () => {
    const { collapsible, trigger } = createCollapsible();
    await raf();
    collapsible.disabled = true;
    expect((trigger as any).disabled).toBe(true);
    expect(trigger.getAttribute("aria-disabled")).toBe("true");
    expect(trigger.hasAttribute("tabindex")).toBe(false);
    await reflected();
    expect(trigger.hasAttribute("disabled")).toBe(true);

    collapsible.disabled = false;
    expect((trigger as any).disabled).toBe(false);
    expect(trigger.hasAttribute("aria-disabled")).toBe(false);
    expect(trigger.getAttribute("tabindex")).toBe("0");
    await reflected();
    expect(trigger.hasAttribute("disabled")).toBe(false);
  });

  it.each([
    ["attribute", (trigger: any) => trigger.setAttribute("disabled", "")],
    ["property", (trigger: any) => void (trigger.disabled = true)],
  ])("does not toggle from a trigger disabled by %s", async (_, disable) => {
    const { collapsible, trigger } = createCollapsible();
    await raf();
    disable(trigger);
    trigger.click();
    trigger.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    expect(collapsible.open).toBe(false);
    await raf();
    expect(trigger.getAttribute("aria-disabled")).toBe("true");
    expect(trigger.hasAttribute("disabled")).toBe(true);

    (trigger as any).disabled = false;
    trigger.click();
    expect(collapsible.open).toBe(true);
  });

  it.each([
    ["attribute", (trigger: any) => trigger.setAttribute("disabled", "")],
    ["property", (trigger: any) => void (trigger.disabled = true)],
  ])("keeps a trigger disabled by %s when the collapsible is enabled again", async (_, disable) => {
    const { collapsible, trigger } = createCollapsible();
    await raf();
    collapsible.disabled = true;
    await reflected();
    disable(trigger);
    collapsible.disabled = false;
    await reflected();
    expect((trigger as any).disabled).toBe(true);
    expect(trigger.hasAttribute("disabled")).toBe(true);
    expect(trigger.getAttribute("aria-disabled")).toBe("true");
    trigger.click();
    expect(collapsible.open).toBe(false);
  });

  it.each([
    ["attribute", (trigger: any) => trigger.removeAttribute("disabled")],
    ["property", (trigger: any) => void (trigger.disabled = false)],
  ])("keeps the trigger disabled when only the trigger is enabled by %s", async (_, enable) => {
    const { collapsible, trigger } = createCollapsible();
    trigger.setAttribute("disabled", "");
    collapsible.disabled = true;
    await raf();
    enable(trigger);
    await reflected();
    expect((trigger as any).disabled).toBe(true);
    expect(trigger.hasAttribute("disabled")).toBe(true);
    expect(trigger.getAttribute("aria-disabled")).toBe("true");

    collapsible.disabled = false;
    await reflected();
    expect((trigger as any).disabled).toBe(false);
    expect(trigger.hasAttribute("disabled")).toBe(false);
    expect(trigger.hasAttribute("aria-disabled")).toBe(false);
  });

  it("keeps a trigger disabled on its own when the collapsible opens from code", async () => {
    const { collapsible, trigger } = createCollapsible();
    trigger.setAttribute("disabled", "");
    await raf();
    collapsible.open = true;
    await raf();
    expect((trigger as any).disabled).toBe(true);
    expect(trigger.getAttribute("aria-disabled")).toBe("true");
    trigger.click();
    expect(collapsible.open).toBe(true);
  });

  it("enables every trigger of the collapsible, not only the first one", async () => {
    const { collapsible, trigger } = createCollapsible();
    const second = document.createElement("hp-collapsible-trigger");
    collapsible.appendChild(second);
    collapsible.disabled = true;
    await raf();
    expect((second as any).disabled).toBe(true);
    expect(second.getAttribute("aria-disabled")).toBe("true");

    collapsible.disabled = false;
    await reflected();
    for (const each of [trigger, second]) {
      expect((each as any).disabled).toBe(false);
      expect(each.hasAttribute("disabled")).toBe(false);
      expect(each.hasAttribute("aria-disabled")).toBe(false);
      expect(each.getAttribute("tabindex")).toBe("0");
    }
    second.click();
    expect(collapsible.open).toBe(true);
  });

  // The trigger of the outer collapsible comes after its content, so the first trigger
  // inside the outer one belongs to the inner one.
  function createNested(outerAttrs = "", innerAttrs = "") {
    const box = document.createElement("div");
    box.innerHTML = `
      <hp-collapsible id="outer" ${outerAttrs}>
        <hp-collapsible-content>
          <hp-collapsible id="inner" ${innerAttrs}>
            <hp-collapsible-trigger id="inner-trigger">Inner</hp-collapsible-trigger>
            <hp-collapsible-content>C</hp-collapsible-content>
          </hp-collapsible>
        </hp-collapsible-content>
        <hp-collapsible-trigger id="outer-trigger">Outer</hp-collapsible-trigger>
      </hp-collapsible>`;
    const outer = box.firstElementChild as any;
    document.body.appendChild(outer);
    return {
      outer,
      inner: outer.querySelector("#inner") as any,
      outerTrigger: outer.querySelector("#outer-trigger") as any,
      innerTrigger: outer.querySelector("#inner-trigger") as any,
    };
  }

  it("enables its own trigger when a nested collapsible comes first", async () => {
    const { outer, inner, outerTrigger, innerTrigger } = createNested("disabled");
    await raf();
    expect(outerTrigger.disabled).toBe(true);
    expect(innerTrigger.disabled).toBe(false);

    outer.disabled = false;
    await reflected();
    expect(outerTrigger.disabled).toBe(false);
    expect(outerTrigger.hasAttribute("aria-disabled")).toBe(false);
    expect(outerTrigger.getAttribute("tabindex")).toBe("0");
    expect(inner.open).toBe(false);
  });

  it("leaves the trigger of a disabled nested collapsible disabled", async () => {
    const { outer, innerTrigger } = createNested("", "disabled");
    await raf();
    expect(innerTrigger.getAttribute("aria-disabled")).toBe("true");

    outer.open = true;
    outer.disabled = true;
    await reflected();
    outer.disabled = false;
    await raf();
    expect(innerTrigger.disabled).toBe(true);
    expect(innerTrigger.hasAttribute("disabled")).toBe(true);
    expect(innerTrigger.getAttribute("aria-disabled")).toBe("true");
    expect(innerTrigger.hasAttribute("tabindex")).toBe(false);
  });

  it("enables a trigger that is moved out of a disabled collapsible", async () => {
    const { collapsible, trigger } = createCollapsible();
    collapsible.disabled = true;
    await raf();
    document.body.appendChild(trigger);
    await reflected();
    expect((trigger as any).disabled).toBe(false);
    expect(trigger.hasAttribute("disabled")).toBe(false);
    expect(trigger.hasAttribute("aria-disabled")).toBe(false);
    expect(trigger.getAttribute("tabindex")).toBe("0");
  });
});

describe("HeadlessCollapsibleContent", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("should have proper region role", () => {
    const content = document.createElement("hp-collapsible-content");
    document.body.appendChild(content);
    expect(content.getAttribute("role")).toBe("region");
  });
});
