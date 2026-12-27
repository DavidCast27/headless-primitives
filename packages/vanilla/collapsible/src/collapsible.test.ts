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

describe("ARIA of the triggers and the content that a collapsible owns", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  const get = (id: string) => document.getElementById(id) as any;
  const attr = (id: string, name: string) => get(id).getAttribute(name);
  const expanded = (...ids: string[]) => ids.map((id) => attr(id, "aria-expanded"));
  // The contents get their id from the collapsible, which is what aria-controls names.
  const content = (id: string) => document.querySelector(`[data-content="${id}"]`) as HTMLElement;
  const parts = (id: string) => `
    <hp-collapsible-content data-content="${id}"></hp-collapsible-content>
    <hp-collapsible-trigger id="${id}-trigger"></hp-collapsible-trigger>`;
  const collapsible = (id: string, inside = parts(id), attrs = "") =>
    `<hp-collapsible id="${id}" ${attrs}>${inside}</hp-collapsible>`;
  /** A collapsible whose trigger comes after a content that holds `nested`. */
  const around = (id: string, nested: string, attrs = "") =>
    collapsible(
      id,
      `<hp-collapsible-content data-content="${id}">${nested}</hp-collapsible-content>
       <hp-collapsible-trigger id="${id}-trigger"></hp-collapsible-trigger>`,
      attrs,
    );

  /** Fails unless the trigger and the content of `id` name each other and carry its state. */
  function expectOwnParts(id: string, open: boolean) {
    expect(expanded(`${id}-trigger`), `aria-expanded of ${id}-trigger`).toEqual([String(open)]);
    expect(content(id).id).toBe(`hp-collapsible-content-${get(id).hpId}`);
    expect(attr(`${id}-trigger`, "aria-controls")).toBe(content(id).id);
    expect(content(id).getAttribute("aria-labelledby")).toBe(`${id}-trigger`);
    expect(content(id).getAttribute("data-state")).toBe(open ? "open" : "closed");
  }

  it("leaves one trigger before the content with the attributes it had", async () => {
    document.body.innerHTML = `
      <hp-collapsible>
        <hp-collapsible-trigger>T</hp-collapsible-trigger>
        <hp-collapsible-content>C</hp-collapsible-content>
      </hp-collapsible>`;
    await raf();
    const root = document.querySelector("hp-collapsible") as any;
    const [trigger, content] = Array.from(root.children) as HTMLElement[];
    const attributes = (el: Element) =>
      Object.fromEntries(Array.from(el.attributes, (each) => [each.name, each.value]));
    expect(attributes(root)).toEqual({ "data-hp-component": "collapsible" });
    expect(attributes(trigger)).toEqual({
      "data-hp-component": "collapsible-trigger",
      role: "button",
      tabindex: "0",
      id: `hp-collapsible-trigger-${root.hpId}`,
      "aria-expanded": "false",
      "aria-controls": `hp-collapsible-content-${root.hpId}`,
    });
    expect(attributes(content)).toEqual({
      "data-hp-component": "collapsible-content",
      role: "region",
      id: `hp-collapsible-content-${root.hpId}`,
      "aria-labelledby": `hp-collapsible-trigger-${root.hpId}`,
      "data-hp-panel": "",
      "data-state": "closed",
    });

    trigger.click();
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(content.getAttribute("data-state")).toBe("open");
  });

  it("gives its state to every trigger, wherever it is placed around the content", async () => {
    document.body.innerHTML = collapsible(
      "root",
      `<hp-collapsible-trigger id="t1"></hp-collapsible-trigger>
       <hp-collapsible-content data-content="root">
         <hp-collapsible-trigger id="t2"></hp-collapsible-trigger>
       </hp-collapsible-content>
       <div><hp-collapsible-trigger id="t3"></hp-collapsible-trigger></div>`,
    );
    await raf();
    expect(expanded("t1", "t2", "t3")).toEqual(["false", "false", "false"]);
    expect(content("root").id).not.toBe("");
    for (const id of ["t1", "t2", "t3"]) expect(attr(id, "aria-controls")).toBe(content("root").id);
    expect(content("root").getAttribute("aria-labelledby")).toBe("t1");

    get("t3").click();
    expect(get("root").open).toBe(true);
    expect(expanded("t1", "t2", "t3")).toEqual(["true", "true", "true"]);
    get("root").open = false;
    expect(expanded("t1", "t2", "t3")).toEqual(["false", "false", "false"]);
  });

  it("gives the generated id to the first trigger only, which labels the content", async () => {
    document.body.innerHTML = `
      <hp-collapsible>
        <hp-collapsible-trigger></hp-collapsible-trigger>
        <hp-collapsible-content></hp-collapsible-content>
        <hp-collapsible-trigger></hp-collapsible-trigger>
      </hp-collapsible>`;
    await raf();
    const root = document.querySelector("hp-collapsible") as any;
    const content = root.querySelector("hp-collapsible-content") as HTMLElement;
    const ids = () =>
      Array.from(root.querySelectorAll("hp-collapsible-trigger"), (each: any) => each.id);
    expect(ids()).toEqual([`hp-collapsible-trigger-${root.hpId}`, ""]);
    expect(content.getAttribute("aria-labelledby")).toBe(`hp-collapsible-trigger-${root.hpId}`);

    root.open = true;
    await raf();
    expect(ids()).toEqual([`hp-collapsible-trigger-${root.hpId}`, ""]);
    expect(
      Array.from(root.querySelectorAll("hp-collapsible-trigger"), (each: any) =>
        each.getAttribute("aria-expanded"),
      ),
    ).toEqual(["true", "true"]);
  });

  it("takes the generated id back from a trigger that moved into a nested collapsible", async () => {
    document.body.innerHTML = collapsible(
      "outer",
      `<hp-collapsible-trigger data-trigger="1"></hp-collapsible-trigger>
       <hp-collapsible-content data-content="outer">${collapsible("inner")}</hp-collapsible-content>
       <hp-collapsible-trigger data-trigger="2"></hp-collapsible-trigger>`,
    );
    await raf();
    const [first, second] = Array.from(document.querySelectorAll<HTMLElement>("[data-trigger]"));
    const generated = `hp-collapsible-trigger-${get("outer").hpId}`;
    expect([first.id, second.id]).toEqual([generated, ""]);

    get("inner").prepend(first);
    get("outer").open = true;
    expect([first.id, second.id]).toEqual(["", generated]);
    expect(content("outer").getAttribute("aria-labelledby")).toBe(generated);

    get("inner").open = true;
    expect(first.id).toBe(`hp-collapsible-trigger-${get("inner").hpId}`);
    expect(content("inner").getAttribute("aria-labelledby")).toBe(first.id);
    expect(get("inner-trigger").getAttribute("aria-expanded")).toBe("true");
  });

  it("moves the generated id to a trigger added before the one that had it", async () => {
    document.body.innerHTML = collapsible(
      "root",
      `<hp-collapsible-trigger></hp-collapsible-trigger>
       <hp-collapsible-content data-content="root"></hp-collapsible-content>`,
    );
    await raf();
    const root = get("root");
    const generated = `hp-collapsible-trigger-${root.hpId}`;
    const ids = () =>
      Array.from(root.querySelectorAll("hp-collapsible-trigger"), (each: any) => each.id);
    expect(ids()).toEqual([generated]);

    root.prepend(document.createElement("hp-collapsible-trigger"));
    root.open = true;
    expect(ids()).toEqual([generated, ""]);
    expect(content("root").getAttribute("aria-labelledby")).toBe(generated);

    // An id that the author wrote over the generated one stays.
    root.firstElementChild.id = "mine";
    root.prepend(document.createElement("hp-collapsible-trigger"));
    root.open = false;
    expect(ids()).toEqual([generated, "mine", ""]);
  });

  it("writes to its own trigger when a nested collapsible comes first", async () => {
    document.body.innerHTML = around("outer", collapsible("inner"));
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

  it("writes to its own parts when a nested collapsible comes after its trigger", async () => {
    document.body.innerHTML = collapsible(
      "outer",
      `<hp-collapsible-trigger id="outer-trigger"></hp-collapsible-trigger>
       <hp-collapsible-content data-content="outer">${collapsible("inner")}</hp-collapsible-content>`,
      "open",
    );
    await raf();
    expectOwnParts("outer", true);
    expectOwnParts("inner", false);

    get("inner").open = true;
    get("outer").open = false;
    expectOwnParts("outer", false);
    expectOwnParts("inner", true);
  });

  it("leaves the content of a collapsible nested before its own content", async () => {
    document.body.innerHTML = collapsible(
      "outer",
      `<hp-collapsible-trigger id="outer-trigger"></hp-collapsible-trigger>
       <div>${collapsible("inner", parts("inner"), "open")}</div>
       <hp-collapsible-content data-content="outer"></hp-collapsible-content>`,
    );
    await raf();
    expectOwnParts("outer", false);
    expectOwnParts("inner", true);

    get("outer").open = true;
    get("inner").open = false;
    get("outer").disabled = true;
    await raf();
    expectOwnParts("outer", true);
    expectOwnParts("inner", false);
  });

  it("keeps three levels apart", async () => {
    document.body.innerHTML = around("a", around("b", collapsible("c")));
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

  it("owns a trigger that is inside an accordion item, and not the parts of that item", async () => {
    // hp-accordion is not registered here: only the tag names matter.
    document.body.innerHTML = collapsible(
      "outer",
      `<hp-collapsible-content data-content="outer">
         <hp-accordion><hp-accordion-item id="item">
           <hp-accordion-trigger id="item-trigger"></hp-accordion-trigger>
           <hp-accordion-content id="item-content">
             <hp-collapsible-trigger id="close"></hp-collapsible-trigger>
             ${collapsible("inner")}
           </hp-accordion-content>
         </hp-accordion-item></hp-accordion>
       </hp-collapsible-content>
       <hp-collapsible-trigger id="outer-trigger"></hp-collapsible-trigger>`,
    );
    await raf();
    get("outer").open = true;
    expect(expanded("close", "outer-trigger", "inner-trigger")).toEqual(["true", "true", "false"]);
    expect(attr("close", "aria-controls")).toBe(content("outer").id);
    expect(content("outer").getAttribute("aria-labelledby")).toBe("close");
    expectOwnParts("inner", false);
    for (const id of ["item", "item-trigger", "item-content"]) {
      expect(get(id).getAttributeNames(), id).toEqual(["id"]);
    }
  });

  it("syncs the parts that arrive after it connected", async () => {
    const outer = document.createElement("hp-collapsible") as any;
    outer.id = "outer";
    document.body.appendChild(outer);
    outer.innerHTML = `
      <hp-collapsible-content data-content="outer">${collapsible("inner")}</hp-collapsible-content>
      <hp-collapsible-trigger id="outer-trigger"></hp-collapsible-trigger>`;
    await raf();
    expectOwnParts("outer", false);
    expectOwnParts("inner", false);

    // Later than the frame after connection, they are synced with the next change of state.
    content("outer").insertAdjacentHTML("afterbegin", collapsible("late", parts("late"), "open"));
    outer.insertAdjacentHTML(
      "beforeend",
      `<hp-collapsible-trigger id="second"></hp-collapsible-trigger>`,
    );
    outer.open = true;
    await raf();
    expectOwnParts("outer", true);
    expect(expanded("second")).toEqual(["true"]);
    expect(attr("second", "aria-controls")).toBe(content("outer").id);
    expectOwnParts("late", true);
    expectOwnParts("inner", false);
  });

  it("stays in sync when the nested collapsible is moved out, back in or removed", async () => {
    document.body.innerHTML = around("outer", collapsible("inner"));
    await raf();
    const inner = get("inner");

    document.body.appendChild(inner);
    expectOwnParts("outer", false);
    expectOwnParts("inner", false);
    get("outer").open = true;
    inner.open = true;
    inner.open = false;
    expectOwnParts("outer", true);
    expectOwnParts("inner", false);

    content("outer").appendChild(inner);
    await raf();
    get("outer").open = false;
    inner.open = true;
    expectOwnParts("outer", false);
    expectOwnParts("inner", true);

    const innerTrigger = get("inner-trigger");
    inner.remove();
    get("outer-trigger").click();
    expectOwnParts("outer", true);
    expect(innerTrigger.getAttribute("aria-expanded")).toBe("true");
    expect(innerTrigger.getAttribute("aria-controls")).toBe(`hp-collapsible-content-${inner.hpId}`);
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
