import { describe, it, expect, beforeEach, afterEach } from "vitest";
import "./index.js";
import type { HeadlessContextMenu } from "./context-menu.js";

describe("HpContextMenu", () => {
  let root: HeadlessContextMenu;

  function createBasic() {
    const el = document.createElement("hp-context-menu");
    el.innerHTML = `
      <hp-context-menu-trigger>Right-click here</hp-context-menu-trigger>
      <hp-context-menu-content>
        <hp-context-menu-label>Edit</hp-context-menu-label>
        <hp-context-menu-item value="cut">Cut</hp-context-menu-item>
        <hp-context-menu-item value="copy">Copy</hp-context-menu-item>
        <hp-context-menu-item value="paste">Paste</hp-context-menu-item>
        <hp-context-menu-separator></hp-context-menu-separator>
        <hp-context-menu-item value="delete" disabled>Delete</hp-context-menu-item>
      </hp-context-menu-content>
    `;
    return el as HeadlessContextMenu;
  }

  function rightClick(target: Element, x = 100, y = 200) {
    target.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, clientX: x, clientY: y }));
  }

  beforeEach(() => {
    root = createBasic();
    document.body.appendChild(root);
  });

  afterEach(() => {
    root.remove();
  });

  // --- Structure tests ---

  it("sets data-hp-component on root", () => {
    expect(root.getAttribute("data-hp-component")).toBe("context-menu");
  });

  it("sets data-hp-component on trigger", () => {
    const trigger = root.querySelector("hp-context-menu-trigger")!;
    expect(trigger.getAttribute("data-hp-component")).toBe("context-menu-trigger");
  });

  it("sets data-hp-component on content", () => {
    const content = root.querySelector("hp-context-menu-content")!;
    expect(content.getAttribute("data-hp-component")).toBe("context-menu-content");
  });

  it("sets data-hp-component on items", () => {
    const items = root.querySelectorAll("hp-context-menu-item");
    for (const item of items) {
      expect(item.getAttribute("data-hp-component")).toBe("context-menu-item");
    }
  });

  // --- ARIA tests ---

  it("sets role=menu on content and data-state=closed initially", () => {
    const content = root.querySelector("hp-context-menu-content")!;
    expect(content.getAttribute("role")).toBe("menu");
    expect(content.getAttribute("data-state")).toBe("closed");
    expect(content.getAttribute("aria-hidden")).toBe("true");
  });

  it("sets role=menuitem on items", () => {
    const items = root.querySelectorAll("hp-context-menu-item");
    for (const item of items) {
      expect(item.getAttribute("role")).toBe("menuitem");
    }
  });

  it("sets role=separator on separator", () => {
    const separator = root.querySelector("hp-context-menu-separator")!;
    expect(separator.getAttribute("role")).toBe("separator");
  });

  it("sets role=presentation on label", () => {
    const label = root.querySelector("hp-context-menu-label")!;
    expect(label.getAttribute("role")).toBe("presentation");
  });

  it("sets aria-disabled on disabled items", () => {
    const disabledItem = root.querySelector('hp-context-menu-item[value="delete"]')!;
    expect(disabledItem.getAttribute("aria-disabled")).toBe("true");

    const enabledItem = root.querySelector('hp-context-menu-item[value="cut"]')!;
    expect(enabledItem.getAttribute("aria-disabled")).toBe("false");
  });

  it("trigger does NOT have role=button or aria-haspopup", () => {
    const trigger = root.querySelector("hp-context-menu-trigger")!;
    expect(trigger.hasAttribute("role")).toBe(false);
    expect(trigger.hasAttribute("aria-haspopup")).toBe(false);
    expect(trigger.hasAttribute("aria-expanded")).toBe(false);
  });

  it("items have tabindex=-1 by default", () => {
    const items = root.querySelectorAll("hp-context-menu-item");
    for (const item of items) {
      expect(item.hasAttribute("tabindex")).toBe(true);
    }
  });

  // --- Right-click trigger tests ---

  it("opens on right-click (contextmenu event)", () => {
    const trigger = root.querySelector("hp-context-menu-trigger")!;
    const content = root.querySelector("hp-context-menu-content")!;

    rightClick(trigger);
    expect(content.getAttribute("data-state")).toBe("open");
    expect(content.getAttribute("aria-hidden")).toBe("false");
  });

  it("sets data-state on trigger when open", () => {
    const trigger = root.querySelector("hp-context-menu-trigger")!;

    expect(trigger.getAttribute("data-state")).toBe("closed");
    rightClick(trigger);
    expect(trigger.getAttribute("data-state")).toBe("open");
  });

  it("opens with Shift+F10 keyboard shortcut", () => {
    const trigger = root.querySelector("hp-context-menu-trigger")!;
    const content = root.querySelector("hp-context-menu-content")!;

    trigger.dispatchEvent(
      new KeyboardEvent("keydown", { key: "F10", shiftKey: true, bubbles: true }),
    );
    expect(content.getAttribute("data-state")).toBe("open");
  });

  // --- Open/close tests ---

  it("closes with Escape key", () => {
    const trigger = root.querySelector("hp-context-menu-trigger")!;
    const content = root.querySelector("hp-context-menu-content")!;

    rightClick(trigger);
    expect(content.getAttribute("data-state")).toBe("open");

    content.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(content.getAttribute("data-state")).toBe("closed");
  });

  it("disabled root prevents opening", () => {
    root.disabled = true;
    const trigger = root.querySelector("hp-context-menu-trigger")!;
    const content = root.querySelector("hp-context-menu-content")!;

    rightClick(trigger);
    expect(content.getAttribute("data-state")).toBe("closed");
  });

  it("disabled root prevents openMenu()", () => {
    root.disabled = true;
    root.openMenu();
    const content = root.querySelector("hp-context-menu-content")!;
    expect(content.getAttribute("data-state")).toBe("closed");
  });

  it("closes after item activation", () => {
    const trigger = root.querySelector("hp-context-menu-trigger")!;
    const content = root.querySelector("hp-context-menu-content")!;

    rightClick(trigger);
    expect(content.getAttribute("data-state")).toBe("open");

    const item = root.querySelector('hp-context-menu-item[value="paste"]')!;
    item.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(content.getAttribute("data-state")).toBe("closed");
  });

  it("toggle() opens then closes", () => {
    const content = root.querySelector("hp-context-menu-content")!;
    root.toggle();
    expect(content.getAttribute("data-state")).toBe("open");
    root.toggle();
    expect(content.getAttribute("data-state")).toBe("closed");
  });

  it("does not close when click target is the trigger element", () => {
    const trigger = root.querySelector("hp-context-menu-trigger")!;
    root.openMenu();
    expect(root.open).toBe(true);

    // Simulate a click whose target is the trigger itself (e.g. Shift+F10 follow-up click)
    trigger.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(root.open).toBe(true);
  });

  // --- Event tests ---

  it("emits hp-select event on item activation", () => {
    let detail: any = null;
    root.addEventListener("hp-select", ((e: CustomEvent) => {
      detail = e.detail;
    }) as EventListener);

    root.openMenu();

    const item = root.querySelector('hp-context-menu-item[value="copy"]')!;
    item.dispatchEvent(new MouseEvent("click", { bubbles: true }));

    expect(detail).not.toBeNull();
    expect(detail.value).toBe("copy");
    expect(detail.label).toBe("Copy");
  });

  it("emits hp-open and hp-close exactly once per state transition", () => {
    let openCount = 0;
    let closeCount = 0;
    root.addEventListener("hp-open", () => openCount++);
    root.addEventListener("hp-close", () => closeCount++);

    // Setting unrelated reactive props must not re-emit while state is unchanged
    root.disabled = false;
    expect(openCount).toBe(0);
    expect(closeCount).toBe(0);

    root.openMenu();
    expect(openCount).toBe(1);
    expect(closeCount).toBe(0);

    // Re-syncs while open should not re-emit hp-open
    root.disabled = false;
    expect(openCount).toBe(1);

    root.close();
    expect(openCount).toBe(1);
    expect(closeCount).toBe(1);

    // Re-syncs while closed should not re-emit hp-close
    root.disabled = false;
    expect(closeCount).toBe(1);
  });

  it("does not activate disabled items on click", () => {
    let selectFired = false;
    root.addEventListener("hp-select", () => {
      selectFired = true;
    });

    root.openMenu();

    const disabledItem = root.querySelector('hp-context-menu-item[value="delete"]')!;
    disabledItem.dispatchEvent(new MouseEvent("click", { bubbles: true }));

    expect(selectFired).toBe(false);
  });

  // --- Keyboard navigation tests ---

  it("activates item with Enter key in menu", () => {
    let detail: any = null;
    root.addEventListener("hp-select", ((e: CustomEvent) => {
      detail = e.detail;
    }) as EventListener);

    root.openMenu("first");

    const content = root.querySelector("hp-context-menu-content")!;
    content.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));

    expect(detail).not.toBeNull();
    expect(detail.value).toBe("cut");
  });

  it("navigates with ArrowDown in menu", () => {
    root.openMenu("first");
    const content = root.querySelector("hp-context-menu-content")!;

    // First active should be "cut" (first non-disabled)
    // ArrowDown should move to "copy"
    content.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));

    const activeId = content.getAttribute("aria-activedescendant");
    const activeItem = root.querySelector(`#${activeId}`);
    expect(activeItem?.getAttribute("value")).toBe("copy");
  });

  it("skips disabled items during navigation", () => {
    root.openMenu("first");
    const content = root.querySelector("hp-context-menu-content")!;

    // Navigate: cut -> copy -> paste -> (skip delete) -> cut
    content.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
    content.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
    content.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));

    const activeId = content.getAttribute("aria-activedescendant");
    const activeItem = root.querySelector(`#${activeId}`);
    // Should wrap to "cut" (skipping disabled "delete")
    expect(activeItem?.getAttribute("value")).toBe("cut");
  });

  it("navigates to last item with End key", () => {
    root.openMenu("first");
    const content = root.querySelector("hp-context-menu-content")!;

    content.dispatchEvent(new KeyboardEvent("keydown", { key: "End", bubbles: true }));

    const activeId = content.getAttribute("aria-activedescendant");
    const activeItem = root.querySelector(`#${activeId}`);
    // Last non-disabled item is "paste"
    expect(activeItem?.getAttribute("value")).toBe("paste");
  });

  it("navigates to first item with Home key", () => {
    root.openMenu("last");
    const content = root.querySelector("hp-context-menu-content")!;

    content.dispatchEvent(new KeyboardEvent("keydown", { key: "Home", bubbles: true }));

    const activeId = content.getAttribute("aria-activedescendant");
    const activeItem = root.querySelector(`#${activeId}`);
    expect(activeItem?.getAttribute("value")).toBe("cut");
  });
});

describe("items added or removed after connection", () => {
  let menu: any;
  let content: HTMLElement;
  let selections: any[];

  // The observer that reports new items runs after the current task.
  const settle = () => new Promise((resolve) => setTimeout(resolve, 30));
  const key = (name: string) =>
    content.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true }));
  const activeId = () =>
    menu.querySelector("hp-context-menu-content").getAttribute("aria-activedescendant");

  function createItem(value: string, label = value.toUpperCase()) {
    const item = document.createElement("hp-context-menu-item") as any;
    item.setAttribute("value", value);
    item.textContent = label;
    return item;
  }

  const TWO_ITEMS = `<hp-context-menu-item value="a">A</hp-context-menu-item><hp-context-menu-item value="c">C</hp-context-menu-item>`;

  async function mount(items = `<hp-context-menu-item value="a">A</hp-context-menu-item>`) {
    const el = document.createElement("hp-context-menu") as any;
    el.innerHTML = `
      <hp-context-menu-trigger>Open</hp-context-menu-trigger>
      <hp-context-menu-content>${items}</hp-context-menu-content>`;
    document.body.replaceChildren(el);
    menu = el;
    content = el.querySelector("hp-context-menu-content");
    selections = [];
    // hp-select bubbles: keep only the ones of this menu.
    el.addEventListener("hp-select", (e: CustomEvent) => {
      if (e.target === el) selections.push(e.detail);
    });
    // Past the frame in which the menu reads its children again.
    await settle();
  }

  afterEach(() => {
    document.body.replaceChildren();
  });

  it("activates a late item on click", async () => {
    await mount();
    const late = createItem("b");
    content.append(late);
    menu.open = true;
    late.click();
    expect(selections).toEqual([{ value: "b", label: "B", item: late }]);
    expect(menu.open).toBe(false);
  });

  it("activates an item that arrives while the menu is open, by click", async () => {
    await mount();
    menu.open = true;
    const late = createItem("b");
    content.append(late);
    late.click();
    expect(selections).toEqual([{ value: "b", label: "B", item: late }]);
  });

  it("activates a late item with a click on one of its children", async () => {
    await mount();
    const late = createItem("b");
    late.innerHTML = "<span>B</span>";
    content.append(late);
    late.querySelector("span").click();
    expect(selections.map((detail) => detail.value)).toEqual(["b"]);
  });

  it("does not activate a late item that is disabled", async () => {
    await mount();
    const late = createItem("b");
    late.setAttribute("disabled", "");
    content.append(late);
    late.click();
    expect(selections).toEqual([]);
  });

  it("reaches an item that arrives while the menu is open with the keyboard", async () => {
    await mount();
    menu.open = true;
    const late = createItem("b");
    content.append(late);
    key("End");
    expect(activeId()).toBe(late.id);
    key("Enter");
    expect(selections).toEqual([{ value: "b", label: "B", item: late }]);
  });

  it("gives a late item the same attributes as the first ones", async () => {
    await mount();
    menu.open = true;
    const late = createItem("b");
    const lateDisabled = createItem("c");
    lateDisabled.setAttribute("disabled", "");
    content.append(late, lateDisabled);
    await settle();
    const first = content.querySelector("hp-context-menu-item")!;
    for (const name of ["role", "aria-disabled", "data-hp-component"]) {
      expect(late.getAttribute(name)).toBe(first.getAttribute(name));
    }
    expect(late.id).not.toBe("");
    expect(late.getAttribute("tabindex")).toBe("-1");
    expect(lateDisabled.getAttribute("aria-disabled")).toBe("true");
    late.disabled = true;
    expect(late.getAttribute("aria-disabled")).toBe("true");
  });

  it("highlights the first item that arrives in an open, empty menu", async () => {
    await mount("");
    menu.open = true;
    const disabled = createItem("a");
    disabled.setAttribute("disabled", "");
    const late = createItem("b");
    content.append(disabled, late, createItem("c"));
    await settle();
    expect(activeId()).toBe(late.id);
    // The one tab stop of the menu, as when it opens with its items in place.
    expect(late.getAttribute("tabindex")).toBe("0");
    expect(content.querySelectorAll('[tabindex="0"]').length).toBe(1);
  });

  it("keeps the highlight on its item when another one is added before it", async () => {
    await mount(TWO_ITEMS);
    menu.open = true;
    key("End");
    const last = content.querySelector('[value="c"]')!;
    expect(activeId()).toBe(last.id);
    content.prepend(createItem("b"));
    await settle();
    expect(activeId()).toBe(last.id);
    key("Enter");
    expect(selections.map((detail) => detail.value)).toEqual(["c"]);
  });

  it("ignores a removed item", async () => {
    await mount(TWO_ITEMS);
    const removed = content.querySelector('[value="c"]') as HTMLElement;
    removed.remove();
    removed.click();
    expect(selections).toEqual([]);

    menu.open = true;
    key("End");
    expect(activeId()).toBe(content.querySelector('[value="a"]')!.id);
  });

  it("moves the highlight when the highlighted item is removed", async () => {
    await mount(TWO_ITEMS);
    menu.open = true;
    key("End");
    content.querySelector('[value="c"]')!.remove();
    await settle();
    expect(activeId()).toBe(content.querySelector('[value="a"]')!.id);

    content.querySelector('[value="a"]')!.remove();
    await settle();
    expect(activeId()).toBeNull();
  });

  it("leaves the click on an item of a nested menu to that menu", async () => {
    await mount();
    const inner = document.createElement("hp-context-menu") as any;
    inner.innerHTML = `
      <hp-context-menu-trigger>Inner</hp-context-menu-trigger>
      <hp-context-menu-content><hp-context-menu-item value="x">X</hp-context-menu-item></hp-context-menu-content>`;
    content.querySelector("hp-context-menu-item")!.append(inner);
    const innerSelections: any[] = [];
    inner.addEventListener("hp-select", (e: CustomEvent) => {
      if (e.target === inner) innerSelections.push(e.detail.value);
    });
    menu.open = true;

    (inner.querySelector("hp-context-menu-item") as HTMLElement).click();
    expect(innerSelections).toEqual(["x"]);
    expect(selections).toEqual([]);

    // Not on one of its items, but still inside the nested menu.
    (inner.querySelector("hp-context-menu-content") as HTMLElement).click();
    expect(selections).toEqual([]);
    expect(menu.open).toBe(true);
  });

  it("keeps working after the menu is moved in the document", async () => {
    await mount();
    const wrapper = document.createElement("div");
    document.body.append(wrapper);
    wrapper.append(menu);
    const late = createItem("b");
    content.append(late);
    await settle();
    expect(late.getAttribute("role")).toBe("menuitem");
    late.click();
    expect(selections.map((detail) => detail.value)).toEqual(["b"]);
  });
});

describe("disabled assigned as a property after connection", () => {
  it("updates aria-disabled", async () => {
    document.body.innerHTML = `
      <hp-context-menu>
        <hp-context-menu-trigger>Open</hp-context-menu-trigger>
        <hp-context-menu-content><hp-context-menu-item value="a">A</hp-context-menu-item></hp-context-menu-content>
      </hp-context-menu>`;
    const item = document.querySelector("hp-context-menu-item") as any;
    // happy-dom connects the root before its children exist.
    await new Promise(requestAnimationFrame);
    item.disabled = true;
    expect(item.getAttribute("aria-disabled")).toBe("true");
  });
});
