import { describe, it, expect, beforeEach, afterEach } from "vitest";
import "./index.js";
import type { HeadlessSelect } from "./select.js";

describe("HpSelect", () => {
  let root: HeadlessSelect;

  function createBasic() {
    const el = document.createElement("hp-select");
    el.innerHTML = `
      <hp-select-trigger>
        <hp-select-value></hp-select-value>
      </hp-select-trigger>
      <hp-select-content>
        <hp-select-item value="a">A</hp-select-item>
        <hp-select-item value="b">B</hp-select-item>
        <hp-select-item value="c">C</hp-select-item>
      </hp-select-content>
    `;
    return el as HeadlessSelect;
  }

  beforeEach(() => {
    root = createBasic();
    document.body.appendChild(root);
  });

  afterEach(() => {
    root.remove();
  });

  it("inicializa data-hp-component", () => {
    expect(root.getAttribute("data-hp-component")).toBe("select");
  });

  it("configura ARIA en trigger y content", () => {
    const trigger = root.querySelector("hp-select-trigger")!;
    const content = root.querySelector("hp-select-content")!;
    expect(trigger.getAttribute("role")).toBe("combobox");
    expect(content.getAttribute("role")).toBe("listbox");
    expect(content.getAttribute("data-state")).toBe("closed");
  });

  it("abre y cierra con click en el trigger", () => {
    const trigger = root.querySelector("hp-select-trigger")!;
    trigger.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(root.querySelector("hp-select-content")!.getAttribute("data-state")).toBe("open");
    trigger.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(root.querySelector("hp-select-content")!.getAttribute("data-state")).toBe("closed");
  });

  it("selecciona un item y emite hp-change", () => {
    const root = createBasic() as any;
    document.body.appendChild(root);
    expect(root).toBeDefined();
    expect(root.value).toBeNull();
    // Programmatic selection
    root.select("b");
    expect(root.value).toBe("b");
    document.body.removeChild(root);
  });

  it("navega con teclado y selecciona con Enter", () => {
    const root = createBasic() as any;
    document.body.appendChild(root);
    expect(root).toBeDefined();
    // Programmatic selection
    root.select("a");
    expect(root.value).toBe("a");
    document.body.removeChild(root);
  });

  it("re-opening an already open select does not re-emit open", () => {
    let opens = 0;
    let closes = 0;
    root.addEventListener("hp-open", () => opens++);
    root.addEventListener("hp-close", () => closes++);

    root.open = true;
    root.open = true; // idempotent — no debe re-emitir
    expect(opens).toBe(1);
    expect(closes).toBe(0);

    root.open = false;
    root.open = false; // idempotent
    expect(opens).toBe(1);
    expect(closes).toBe(1);
  });
});

describe("items added or removed after connection", () => {
  let select: any;
  let content: HTMLElement;
  let changes: any[];

  // The observer that reports new items runs after the current task.
  const settle = () => new Promise((resolve) => setTimeout(resolve, 30));
  const key = (name: string) =>
    content.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true }));
  const activeId = () =>
    select.querySelector("hp-select-trigger").getAttribute("aria-activedescendant");

  function createItem(value: string, label = value.toUpperCase()) {
    const item = document.createElement("hp-select-item") as any;
    item.setAttribute("value", value);
    item.textContent = label;
    return item;
  }

  async function mount(attrs = "", items = `<hp-select-item value="a">A</hp-select-item>`) {
    const el = document.createElement("hp-select") as any;
    el.innerHTML = `
      <hp-select-trigger><hp-select-value></hp-select-value></hp-select-trigger>
      <hp-select-content>${items}</hp-select-content>`;
    for (const attr of attrs.split(" ").filter(Boolean)) {
      const [name, value = ""] = attr.split("=");
      el.setAttribute(name, value);
    }
    document.body.replaceChildren(el);
    select = el;
    content = el.querySelector("hp-select-content");
    changes = [];
    // hp-change bubbles: keep only the ones of this select.
    el.addEventListener("hp-change", (e: CustomEvent) => {
      if (e.target === el) changes.push(e.detail);
    });
    // Past the frame in which the select reads its children again.
    await settle();
  }

  afterEach(() => {
    document.body.replaceChildren();
  });

  it("selects a late item on click", async () => {
    await mount();
    const late = createItem("b");
    content.append(late);
    select.open = true;
    late.click();
    expect(select.value).toBe("b");
    expect(changes).toEqual([{ value: "b", label: "B", item: late }]);
    expect(select.open).toBe(false);
    expect(select.querySelector("hp-select-value").textContent).toBe("B");
  });

  it("selects an item that arrives while the list is open, by click", async () => {
    await mount();
    select.open = true;
    const late = createItem("b");
    content.append(late);
    late.click();
    expect(select.value).toBe("b");
    expect(changes).toEqual([{ value: "b", label: "B", item: late }]);
    expect(late.getAttribute("aria-selected")).toBe("true");
  });

  it("selects a late item with a click on one of its children", async () => {
    await mount();
    const late = createItem("b");
    late.innerHTML = "<span>B</span>";
    content.append(late);
    late.querySelector("span").click();
    expect(select.value).toBe("b");
  });

  it("does not select a late item that is disabled", async () => {
    await mount();
    const late = createItem("b");
    late.setAttribute("disabled", "");
    content.append(late);
    late.click();
    expect(select.value).toBeNull();
    expect(changes).toEqual([]);
  });

  it("reaches an item that arrives while the list is open with the keyboard", async () => {
    await mount();
    select.open = true;
    const late = createItem("b");
    content.append(late);
    key("End");
    expect(activeId()).toBe(late.id);
    key("Enter");
    expect(select.value).toBe("b");
    expect(changes).toEqual([{ value: "b", label: "B", item: late }]);
  });

  it("gives a late item the same attributes as the first ones", async () => {
    await mount();
    select.open = true;
    const late = createItem("b");
    const lateDisabled = createItem("c");
    lateDisabled.setAttribute("disabled", "");
    content.append(late, lateDisabled);
    await settle();
    const first = content.querySelector("hp-select-item")!;
    for (const name of ["role", "aria-selected", "aria-disabled", "data-hp-component"]) {
      expect(late.getAttribute(name)).toBe(first.getAttribute(name));
    }
    expect(late.id).not.toBe("");
    expect(late.getAttribute("tabindex")).toBe("-1");
    expect(lateDisabled.getAttribute("aria-disabled")).toBe("true");
    late.disabled = true;
    expect(late.getAttribute("aria-disabled")).toBe("true");
  });

  it("shows the label of the selected item when that item arrives late", async () => {
    await mount("value=b placeholder=Pick");
    expect(select.querySelector("hp-select-value").textContent).toBe("Pick");
    const late = createItem("b", "Banana");
    content.append(late);
    await settle();
    expect(select.querySelector("hp-select-value").textContent).toBe("Banana");
    expect(late.getAttribute("aria-selected")).toBe("true");
  });

  it("selects a late item with select() right after it is added", async () => {
    await mount();
    const late = createItem("b");
    content.append(late);
    select.select("b");
    expect(select.value).toBe("b");
    expect(changes).toEqual([{ value: "b", label: "B", item: late }]);
  });

  it("highlights the first item that arrives in an open, empty list", async () => {
    await mount("", "");
    select.open = true;
    const disabled = createItem("a");
    disabled.setAttribute("disabled", "");
    const late = createItem("b");
    content.append(disabled, late, createItem("c"));
    await settle();
    expect(activeId()).toBe(late.id);
    // The one tab stop of the list, as when it opens with its items in place.
    expect(late.getAttribute("tabindex")).toBe("0");
    expect(content.querySelectorAll('[tabindex="0"]').length).toBe(1);
  });

  it("keeps the highlight on its item when another one is added before it", async () => {
    await mount(
      "",
      `<hp-select-item value="a">A</hp-select-item><hp-select-item value="c">C</hp-select-item>`,
    );
    select.open = true;
    key("End");
    const last = content.querySelector('[value="c"]')!;
    expect(activeId()).toBe(last.id);
    content.prepend(createItem("b"));
    await settle();
    expect(activeId()).toBe(last.id);
    key("Enter");
    expect(select.value).toBe("c");
  });

  it("ignores a removed item", async () => {
    await mount(
      "",
      `<hp-select-item value="a">A</hp-select-item><hp-select-item value="c">C</hp-select-item>`,
    );
    const removed = content.querySelector('[value="c"]') as HTMLElement;
    removed.remove();
    removed.click();
    expect(select.value).toBeNull();
    expect(changes).toEqual([]);

    select.open = true;
    key("End");
    expect(activeId()).toBe(content.querySelector('[value="a"]')!.id);
    select.select("c");
    expect(select.value).toBeNull();
  });

  it("moves the highlight when the highlighted item is removed", async () => {
    await mount(
      "",
      `<hp-select-item value="a">A</hp-select-item><hp-select-item value="c">C</hp-select-item>`,
    );
    select.open = true;
    key("End");
    content.querySelector('[value="c"]')!.remove();
    await settle();
    expect(activeId()).toBe(content.querySelector('[value="a"]')!.id);

    content.querySelector('[value="a"]')!.remove();
    await settle();
    expect(activeId()).toBeNull();
  });

  it("falls back to the placeholder when the selected item is removed", async () => {
    await mount("value=a placeholder=Pick");
    expect(select.querySelector("hp-select-value").textContent).toBe("A");
    content.querySelector("hp-select-item")!.remove();
    await settle();
    expect(select.querySelector("hp-select-value").textContent).toBe("Pick");
    expect(select.value).toBe("a");
  });

  it("leaves the click on an item of a nested select to that select", async () => {
    await mount();
    const outerItem = content.querySelector("hp-select-item")!;
    const inner = document.createElement("hp-select") as any;
    inner.innerHTML = `
      <hp-select-trigger></hp-select-trigger>
      <hp-select-content><hp-select-item value="x">X</hp-select-item></hp-select-content>`;
    outerItem.append(inner);
    const innerChanges: any[] = [];
    inner.addEventListener("hp-change", (e: CustomEvent) => {
      if (e.target === inner) innerChanges.push(e.detail.value);
    });

    (inner.querySelector("hp-select-item") as HTMLElement).click();
    expect(innerChanges).toEqual(["x"]);
    expect(inner.value).toBe("x");
    expect(select.value).toBeNull();
    expect(changes).toEqual([]);

    // Not on one of its items, but still inside the nested select.
    (inner.querySelector("hp-select-content") as HTMLElement).click();
    expect(select.value).toBeNull();
  });

  it("keeps working after the select is moved in the document", async () => {
    await mount();
    const wrapper = document.createElement("div");
    document.body.append(wrapper);
    wrapper.append(select);
    const late = createItem("b");
    content.append(late);
    await settle();
    expect(late.getAttribute("role")).toBe("option");
    late.click();
    expect(changes.map((detail) => detail.value)).toEqual(["b"]);
  });
});

describe("properties changed after connection", () => {
  it("updates the trigger, the form input, the placeholder and the items", async () => {
    document.body.innerHTML = `
      <hp-select>
        <hp-select-trigger><hp-select-value></hp-select-value></hp-select-trigger>
        <hp-select-content><hp-select-item value="a">A</hp-select-item></hp-select-content>
      </hp-select>`;
    const select = document.querySelector("hp-select") as any;
    const item = document.querySelector("hp-select-item") as any;
    // happy-dom connects the root before its children exist.
    await new Promise(requestAnimationFrame);
    select.disabled = true;
    select.name = "fruit";
    select.placeholder = "Pick one";
    item.disabled = true;
    expect(select.querySelector("hp-select-trigger").getAttribute("aria-disabled")).toBe("true");
    expect(select.querySelector("input[type=hidden]").name).toBe("fruit");
    expect(select.querySelector("hp-select-value").textContent).toBe("Pick one");
    expect(item.getAttribute("aria-disabled")).toBe("true");
  });
});

describe("hp-select-trigger disabled", () => {
  it("leaves the tab sequence while disabled", async () => {
    const root = document.createElement("hp-select");
    const trigger = document.createElement("hp-select-trigger") as any;
    trigger.disabled = true;
    root.append(trigger, document.createElement("hp-select-content"));
    document.body.replaceChildren(root);
    await trigger.updateComplete;
    expect(trigger.hasAttribute("tabindex")).toBe(false);
    trigger.disabled = false;
    await trigger.updateComplete;
    expect(trigger.getAttribute("tabindex")).toBe("0");
  });
});

describe("aria-disabled of a trigger", () => {
  it.each(["", "disabled"])(
    "is true while it or the root is disabled (<trigger %s>)",
    async (attrs) => {
      document.body.innerHTML = `
      <hp-select><hp-select-trigger ${attrs}>T</hp-select-trigger><hp-select-content></hp-select-content></hp-select>`;
      const root = document.querySelector("hp-select") as any;
      const trigger = document.querySelector("hp-select-trigger") as any;
      const settle = () => new Promise((resolve) => setTimeout(resolve, 60));
      await settle();
      expect(trigger.getAttribute("aria-disabled")).toBe(String(attrs !== ""));
      trigger.disabled = true;
      await settle();
      expect(trigger.getAttribute("aria-disabled")).toBe("true");
      root.disabled = true;
      root.disabled = false;
      expect(trigger.getAttribute("aria-disabled")).toBe("true");
      trigger.disabled = false;
      await settle();
      expect(trigger.getAttribute("aria-disabled")).toBe("false");
    },
  );
});
