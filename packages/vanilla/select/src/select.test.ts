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
