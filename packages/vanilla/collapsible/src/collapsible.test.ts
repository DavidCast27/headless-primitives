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
    expect(content(id).id).not.toBe("");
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
    expect([trigger.id, content.id]).not.toContain("");
    expect(attributes(trigger)).toEqual({
      "data-hp-component": "collapsible-trigger",
      role: "button",
      tabindex: "0",
      id: trigger.id,
      "aria-expanded": "false",
      "aria-controls": content.id,
    });
    expect(attributes(content)).toEqual({
      "data-hp-component": "collapsible-content",
      role: "region",
      id: content.id,
      "aria-labelledby": trigger.id,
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
    const [generated] = ids();
    expect(generated).not.toBe("");
    expect(ids()).toEqual([generated, ""]);
    expect(content.getAttribute("aria-labelledby")).toBe(generated);

    root.open = true;
    await raf();
    expect(ids()).toEqual([generated, ""]);
    expect(
      Array.from(root.querySelectorAll("hp-collapsible-trigger"), (each: any) =>
        each.getAttribute("aria-expanded"),
      ),
    ).toEqual(["true", "true"]);
  });

  it("labels each content with its own trigger after one moves into a nested collapsible", async () => {
    document.body.innerHTML = collapsible(
      "outer",
      `<hp-collapsible-trigger data-trigger="1"></hp-collapsible-trigger>
       <hp-collapsible-content data-content="outer">${collapsible("inner")}</hp-collapsible-content>
       <hp-collapsible-trigger data-trigger="2"></hp-collapsible-trigger>`,
    );
    await raf();
    const [first, second] = Array.from(document.querySelectorAll<HTMLElement>("[data-trigger]"));
    expect(content("outer").getAttribute("aria-labelledby")).toBe(first.id);
    expect(second.id).toBe("");

    get("inner").prepend(first);
    expect(second.id).not.toBe("");
    expect(second.id).not.toBe(first.id);
    get("outer").open = true;
    expect(content("outer").getAttribute("aria-labelledby")).toBe(second.id);

    get("inner").open = true;
    expect(content("inner").getAttribute("aria-labelledby")).toBe(first.id);
    expect(get("inner-trigger").getAttribute("aria-expanded")).toBe("true");
  });

  it("labels the content with a trigger added before the one that did it", async () => {
    document.body.innerHTML = collapsible(
      "root",
      `<hp-collapsible-trigger></hp-collapsible-trigger>
       <hp-collapsible-content data-content="root"></hp-collapsible-content>`,
    );
    await raf();
    const root = get("root");
    const ids = () =>
      Array.from(root.querySelectorAll("hp-collapsible-trigger"), (each: any) => each.id);
    const [old] = ids();
    expect(content("root").getAttribute("aria-labelledby")).toBe(old);

    root.prepend(document.createElement("hp-collapsible-trigger"));
    root.open = true;
    expect(ids()).toEqual([expect.stringMatching(/./), old]);
    expect(ids()[0]).not.toBe(old);
    expect(content("root").getAttribute("aria-labelledby")).toBe(ids()[0]);

    // An id that the author wrote over the generated one stays.
    root.firstElementChild.id = "mine";
    root.prepend(document.createElement("hp-collapsible-trigger"));
    root.open = false;
    expect(ids().slice(1)).toEqual(["mine", old]);
    expect(content("root").getAttribute("aria-labelledby")).toBe(ids()[0]);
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

    // Later than the frame after connection.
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
    expect(innerTrigger.getAttribute("aria-controls")).toBe(
      inner.querySelector("hp-collapsible-content").id,
    );
  });

  describe("with an id of the author on the content", () => {
    /** The id that the content has, which is not one of the author. */
    const generated = (id: string) => {
      expect(["", "first", "second", "late", "new"]).not.toContain(content(id).id);
      return content(id).id;
    };
    const withId = (id: string, contentId: string, nested = "") => `
      <hp-collapsible-trigger id="${id}-trigger"></hp-collapsible-trigger>
      <hp-collapsible-content data-content="${id}" id="${contentId}">${nested}</hp-collapsible-content>`;

    /** Fails unless the content of `id` has `contentId`, and its trigger and it name each other. */
    function expectLinked(id: string, contentId: string) {
      expect(content(id).id).toBe(contentId);
      expect(attr(`${id}-trigger`, "aria-controls")).toBe(contentId);
      expect(get(contentId)).toBe(content(id));
      expect(content(id).getAttribute("aria-labelledby")).toBe(`${id}-trigger`);
    }

    it("names that id in every trigger, closed and open", async () => {
      document.body.innerHTML = collapsible(
        "root",
        `${withId("root", "details")}<hp-collapsible-trigger id="second"></hp-collapsible-trigger>`,
      );
      await raf();
      for (const open of [false, true, false]) {
        get("root").open = open;
        expectLinked("root", "details");
        expect(attr("second", "aria-controls")).toBe("details");
      }
    });

    it("follows an id that is set, changed or removed later, on the next sync", async () => {
      document.body.innerHTML = collapsible("root");
      await raf();
      expectLinked("root", generated("root"));

      content("root").id = "first";
      get("root").open = true;
      expectLinked("root", "first");

      content("root").id = "second";
      get("root").disabled = true;
      expectLinked("root", "second");

      content("root").removeAttribute("id");
      get("root").open = false;
      expectLinked("root", generated("root"));
    });

    it("names the content that arrives late and the one that replaces it", async () => {
      document.body.innerHTML = collapsible(
        "root",
        `<hp-collapsible-trigger id="root-trigger"></hp-collapsible-trigger>`,
      );
      await raf();
      expect(get("root-trigger").hasAttribute("aria-controls")).toBe(false);

      get("root").insertAdjacentHTML(
        "beforeend",
        `<hp-collapsible-content data-content="root" id="late"></hp-collapsible-content>`,
      );
      get("root").open = true;
      expectLinked("root", "late");

      content("root").outerHTML =
        `<hp-collapsible-content data-content="root" id="new"></hp-collapsible-content>`;
      get("root").open = false;
      expectLinked("root", "new");

      content("root").outerHTML =
        `<hp-collapsible-content data-content="root"></hp-collapsible-content>`;
      get("root").open = true;
      expectLinked("root", generated("root"));
    });

    it("names its own content when collapsibles are nested", async () => {
      document.body.innerHTML = collapsible(
        "outer",
        withId("outer", "outer-details", collapsible("inner", withId("inner", "inner-details"))),
      );
      await raf();
      expectLinked("outer", "outer-details");
      expectLinked("inner", "inner-details");

      get("inner").open = true;
      get("outer").open = true;
      expectLinked("outer", "outer-details");
      expectLinked("inner", "inner-details");
    });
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

describe("hp-collapsible with a component nested in its content", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  const get = (id: string) => document.getElementById(id) as any;
  const part = (kind: string, id: string) =>
    `<hp-collapsible-${kind} id="${id}"></hp-collapsible-${kind}>`;
  const nested = (innerParts = part("trigger", "inner-trigger")) => `
    <hp-collapsible id="outer" open>
      ${part("trigger", "outer-trigger")}
      <hp-collapsible-content id="outer-content">
        <hp-collapsible id="inner">${innerParts}${part("content", "inner-content")}</hp-collapsible>
      </hp-collapsible-content>
    </hp-collapsible>`;
  const open = () => [get("outer").open, get("inner").open];

  /** Records the id of the element that each hp-open, hp-close and hp-change comes from. */
  function emitted() {
    const seen: string[] = [];
    for (const type of ["hp-open", "hp-close", "hp-change"]) {
      document.body.addEventListener(type, (e) => seen.push(`${type} ${(e.target as Element).id}`));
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

  it.each(["click", "Enter", " "])("toggles only the nested collapsible (%s)", async (how) => {
    document.body.innerHTML = nested();
    await raf();
    const seen = emitted();
    const use = (id: string) => (how === "click" ? get(id).click() : press(get(id), how));

    use("inner-trigger");
    expect(open()).toEqual([true, true]);
    expect(get("outer-content").getAttribute("data-state")).toBe("open");
    expect(get("inner-content").getAttribute("data-state")).toBe("open");
    expect(seen).toEqual(["hp-open inner", "hp-change inner"]);

    use("inner-trigger");
    expect(open()).toEqual([true, false]);
    expect(seen.slice(2)).toEqual(["hp-close inner", "hp-change inner"]);
  });

  it("toggles only the outer collapsible from its own trigger", async () => {
    document.body.innerHTML = nested();
    await raf();
    const seen = emitted();
    get("outer-trigger").click();
    expect(open()).toEqual([false, false]);
    expect(seen).toEqual(["hp-close outer", "hp-change outer"]);
  });

  it("stays as it was when the trigger of a nested accordion item is used", async () => {
    // hp-accordion is not registered here: this is the event that its trigger emits.
    document.body.innerHTML = `
      <hp-collapsible id="outer" open>
        ${part("trigger", "outer-trigger")}
        <hp-collapsible-content><hp-accordion><hp-accordion-item>
          <hp-accordion-trigger id="item-trigger"></hp-accordion-trigger>
        </hp-accordion-item></hp-accordion></hp-collapsible-content>
      </hp-collapsible>`;
    await raf();
    const seen = emitted();
    get("item-trigger").dispatchEvent(
      new CustomEvent("hp-trigger-click", { bubbles: true, composed: true }),
    );
    expect(get("outer").open).toBe(true);
    expect(seen).toEqual([]);
  });

  it("stays as it was when the nested trigger is in the shadow root of a wrapper", async () => {
    document.body.innerHTML = nested(`<div id="host"></div>`);
    const root = get("host").attachShadow({ mode: "open" });
    root.innerHTML = part("trigger", "shadow-trigger");
    await raf();
    const seen = emitted();
    (root.querySelector("hp-collapsible-trigger") as HTMLElement).click();
    expect(open()).toEqual([true, true]);
    expect(seen).toEqual(["hp-open inner", "hp-change inner"]);
  });

  it("stays as it was when the nested collapsible is in the shadow root of a wrapper", async () => {
    document.body.innerHTML = `
      <hp-collapsible id="outer" open>
        ${part("trigger", "outer-trigger")}
        <hp-collapsible-content><div id="host"></div></hp-collapsible-content>
      </hp-collapsible>`;
    const root = get("host").attachShadow({ mode: "open" });
    root.innerHTML = `<hp-collapsible>${part("trigger", "t")}${part("content", "c")}</hp-collapsible>`;
    await raf();
    (root.querySelector("hp-collapsible-trigger") as HTMLElement).click();
    expect((root.querySelector("hp-collapsible") as any).open).toBe(true);
    expect(get("outer").open).toBe(true);
  });

  it("stays as it was when a listener replaces the nested trigger", async () => {
    document.body.innerHTML = nested();
    await raf();
    // Like a framework that renders the parts again when the state changes
    get("inner").addEventListener("hp-change", () => {
      get("inner").innerHTML = part("trigger", "inner-trigger") + part("content", "inner-content");
    });
    const seen = emitted();
    get("inner-trigger").click();
    expect(open()).toEqual([true, true]);
    expect(seen).toEqual(["hp-open inner", "hp-change inner"]);
  });

  it("stays as it was when a listener removes the nested collapsible", async () => {
    document.body.innerHTML = nested();
    await raf();
    const inner = get("inner");
    inner.addEventListener("hp-change", () => inner.remove());
    const seen = emitted();
    get("inner-trigger").click();
    expect(inner.open).toBe(true);
    expect(get("outer").open).toBe(true);
    expect(seen).toEqual(["hp-open inner", "hp-change inner"]);
  });

  it("toggles from a second trigger of its own inside a nested accordion item", async () => {
    // hp-accordion is not registered here: its item is only an element around the trigger.
    document.body.innerHTML = `
      <hp-collapsible id="outer" open>
        ${part("trigger", "outer-trigger")}
        <hp-collapsible-content><hp-accordion><hp-accordion-item id="item">
          <hp-accordion-content>${part("trigger", "second-trigger")}</hp-accordion-content>
        </hp-accordion-item></hp-accordion></hp-collapsible-content>
      </hp-collapsible>`;
    await raf();
    const seen = emitted();
    get("second-trigger").click();
    expect(get("outer").open).toBe(false);
    expect(seen).toEqual(["hp-close outer", "hp-change outer"]);
  });

  it("toggles the nested collapsible when a listener moves its trigger to the outer one", async () => {
    document.body.innerHTML = nested();
    await raf();
    // On the trigger: it runs before the event reaches either collapsible.
    get("inner-trigger").addEventListener("hp-trigger-click", () => {
      get("outer").prepend(get("inner-trigger"));
    });
    const seen = emitted();
    get("inner-trigger").click();
    expect(open()).toEqual([true, true]);
    expect(seen).toEqual(["hp-open inner", "hp-change inner"]);
  });

  it("toggles from its own trigger when a wrapper slots it into another collapsible", async () => {
    document.body.innerHTML = `
      <hp-collapsible id="outer">
        <div id="host">${part("trigger", "outer-trigger")}</div>
        ${part("content", "outer-content")}
      </hp-collapsible>`;
    const root = get("host").attachShadow({ mode: "open" });
    root.innerHTML = `<hp-collapsible open><hp-collapsible-content><slot></slot></hp-collapsible-content></hp-collapsible>`;
    await raf();
    routeThroughSlot("hp-trigger-click", get("outer-trigger"), root.querySelector("slot")!);
    get("outer-trigger").click();
    expect(get("outer").open).toBe(true);
  });

  it("stays as it was when a nested accordion item has its trigger in a closed shadow root", async () => {
    // hp-accordion is not registered here: this is the event that its trigger emits.
    document.body.innerHTML = `
      <hp-collapsible id="outer" open>
        ${part("trigger", "outer-trigger")}
        <hp-collapsible-content><hp-accordion><hp-accordion-item>
          <div id="host"></div>
        </hp-accordion-item></hp-accordion></hp-collapsible-content>
      </hp-collapsible>`;
    const root = get("host").attachShadow({ mode: "closed" });
    root.innerHTML = "<hp-accordion-trigger></hp-accordion-trigger>";
    await raf();
    hideShadowTree("hp-trigger-click", get("host"));
    const seen = emitted();
    root.firstElementChild.dispatchEvent(
      new CustomEvent("hp-trigger-click", { bubbles: true, composed: true }),
    );
    expect(get("outer").open).toBe(true);
    expect(seen).toEqual([]);
  });

  it("toggles only the nested collapsible from a trigger in a closed shadow root", async () => {
    document.body.innerHTML = nested(`<div id="host"></div>`);
    const root = get("host").attachShadow({ mode: "closed" });
    root.innerHTML = part("trigger", "shadow-trigger");
    await raf();
    hideShadowTree("hp-trigger-click", get("host"));
    (root.firstElementChild as HTMLElement).click();
    expect(open()).toEqual([true, true]);
  });
});

describe("hp-collapsible that is not nested", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("still toggles from a trigger wrapped in other elements", async () => {
    document.body.innerHTML = `
      <hp-collapsible id="single">
        <div><x-wrapper><hp-collapsible-trigger></hp-collapsible-trigger></x-wrapper></div>
        <hp-collapsible-content></hp-collapsible-content>
      </hp-collapsible>`;
    await raf();
    (document.querySelector("hp-collapsible-trigger") as HTMLElement).click();
    expect((document.getElementById("single") as any).open).toBe(true);
  });

  it("still toggles from a trigger in the shadow root of a wrapper", async () => {
    document.body.innerHTML = `
      <hp-collapsible id="single">
        <div id="host"></div>
        <hp-collapsible-content></hp-collapsible-content>
      </hp-collapsible>`;
    const root = document.getElementById("host")!.attachShadow({ mode: "open" });
    root.innerHTML = "<hp-collapsible-trigger></hp-collapsible-trigger>";
    await raf();
    const single = document.getElementById("single") as any;
    const seen: string[] = [];
    single.addEventListener("hp-change", (e: Event) => seen.push((e.target as Element).id));
    (root.querySelector("hp-collapsible-trigger") as HTMLElement).click();
    expect(single.open).toBe(true);
    expect(seen).toEqual(["single"]);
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
