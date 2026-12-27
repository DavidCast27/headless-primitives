import { describe, it, expect, beforeEach, afterEach } from "vitest";
import "./index.js";
import type { HeadlessDropdownMenu } from "./dropdown-menu.js";

describe("HpDropdownMenu", () => {
  let root: HeadlessDropdownMenu;

  function createBasic() {
    const el = document.createElement("hp-dropdown-menu");
    el.innerHTML = `
      <hp-dropdown-menu-trigger>Actions</hp-dropdown-menu-trigger>
      <hp-dropdown-menu-content>
        <hp-dropdown-menu-label>File</hp-dropdown-menu-label>
        <hp-dropdown-menu-item value="copy">Copy</hp-dropdown-menu-item>
        <hp-dropdown-menu-item value="paste">Paste</hp-dropdown-menu-item>
        <hp-dropdown-menu-separator></hp-dropdown-menu-separator>
        <hp-dropdown-menu-item value="delete" disabled>Delete</hp-dropdown-menu-item>
      </hp-dropdown-menu-content>
    `;
    return el as HeadlessDropdownMenu;
  }

  beforeEach(() => {
    root = createBasic();
    document.body.appendChild(root);
  });

  afterEach(() => {
    root.remove();
  });

  it("sets data-hp-component on root", () => {
    expect(root.getAttribute("data-hp-component")).toBe("dropdown-menu");
  });

  it("sets data-hp-component on trigger", () => {
    const trigger = root.querySelector("hp-dropdown-menu-trigger")!;
    expect(trigger.getAttribute("data-hp-component")).toBe("dropdown-menu-trigger");
  });

  it("sets data-hp-component on content", () => {
    const content = root.querySelector("hp-dropdown-menu-content")!;
    expect(content.getAttribute("data-hp-component")).toBe("dropdown-menu-content");
  });

  it("sets data-hp-component on items", () => {
    const items = root.querySelectorAll("hp-dropdown-menu-item");
    for (const item of items) {
      expect(item.getAttribute("data-hp-component")).toBe("dropdown-menu-item");
    }
  });

  it("sets ARIA on trigger (role=button, aria-haspopup=menu)", () => {
    const trigger = root.querySelector("hp-dropdown-menu-trigger")!;
    expect(trigger.getAttribute("role")).toBe("button");
    expect(trigger.getAttribute("aria-haspopup")).toBe("menu");
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
  });

  it("sets ARIA on content (role=menu, data-state=closed)", () => {
    const content = root.querySelector("hp-dropdown-menu-content")!;
    expect(content.getAttribute("role")).toBe("menu");
    expect(content.getAttribute("data-state")).toBe("closed");
    expect(content.getAttribute("aria-hidden")).toBe("true");
  });

  it("sets role=menuitem on items", () => {
    const items = root.querySelectorAll("hp-dropdown-menu-item");
    for (const item of items) {
      expect(item.getAttribute("role")).toBe("menuitem");
    }
  });

  it("sets role=separator on separator", () => {
    const separator = root.querySelector("hp-dropdown-menu-separator")!;
    expect(separator.getAttribute("role")).toBe("separator");
  });

  it("sets role=presentation on label", () => {
    const label = root.querySelector("hp-dropdown-menu-label")!;
    expect(label.getAttribute("role")).toBe("presentation");
  });

  it("opens and closes with click on trigger", () => {
    const trigger = root.querySelector("hp-dropdown-menu-trigger")!;
    const content = root.querySelector("hp-dropdown-menu-content")!;

    trigger.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(content.getAttribute("data-state")).toBe("open");
    expect(content.getAttribute("aria-hidden")).toBe("false");

    trigger.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(content.getAttribute("data-state")).toBe("closed");
    expect(content.getAttribute("aria-hidden")).toBe("true");
  });

  it("emits hp-select event on item activation", () => {
    let detail: any = null;
    root.addEventListener("hp-select", ((e: CustomEvent) => {
      detail = e.detail;
    }) as EventListener);

    // Open the menu
    root.openMenu();

    // Click item
    const item = root.querySelector('hp-dropdown-menu-item[value="copy"]')!;
    item.dispatchEvent(new MouseEvent("click", { bubbles: true }));

    expect(detail).not.toBeNull();
    expect(detail.value).toBe("copy");
    expect(detail.label).toBe("Copy");
  });

  it("does not activate disabled items on click", () => {
    let selectFired = false;
    root.addEventListener("hp-select", () => {
      selectFired = true;
    });

    root.openMenu();

    const disabledItem = root.querySelector('hp-dropdown-menu-item[value="delete"]')!;
    disabledItem.dispatchEvent(new MouseEvent("click", { bubbles: true }));

    expect(selectFired).toBe(false);
  });

  it("sets aria-disabled on disabled items", () => {
    const disabledItem = root.querySelector('hp-dropdown-menu-item[value="delete"]')!;
    expect(disabledItem.getAttribute("aria-disabled")).toBe("true");

    const enabledItem = root.querySelector('hp-dropdown-menu-item[value="copy"]')!;
    expect(enabledItem.getAttribute("aria-disabled")).toBe("false");
  });

  it("opens with Enter key on trigger", () => {
    const trigger = root.querySelector("hp-dropdown-menu-trigger")!;
    const content = root.querySelector("hp-dropdown-menu-content")!;

    trigger.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    expect(content.getAttribute("data-state")).toBe("open");
  });

  it("opens with Space key on trigger", () => {
    const trigger = root.querySelector("hp-dropdown-menu-trigger")!;
    const content = root.querySelector("hp-dropdown-menu-content")!;

    trigger.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
    expect(content.getAttribute("data-state")).toBe("open");
  });

  it("closes with Escape key", () => {
    const trigger = root.querySelector("hp-dropdown-menu-trigger")!;
    const content = root.querySelector("hp-dropdown-menu-content")!;

    root.openMenu();
    expect(content.getAttribute("data-state")).toBe("open");

    trigger.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(content.getAttribute("data-state")).toBe("closed");
  });

  it("disabled root prevents opening", () => {
    root.disabled = true;
    const trigger = root.querySelector("hp-dropdown-menu-trigger")!;
    const content = root.querySelector("hp-dropdown-menu-content")!;

    trigger.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(content.getAttribute("data-state")).toBe("closed");
  });

  it("disabled root prevents openMenu()", () => {
    root.disabled = true;
    root.openMenu();
    const content = root.querySelector("hp-dropdown-menu-content")!;
    expect(content.getAttribute("data-state")).toBe("closed");
  });

  it("closes after item activation", () => {
    root.openMenu();
    const content = root.querySelector("hp-dropdown-menu-content")!;
    expect(content.getAttribute("data-state")).toBe("open");

    const item = root.querySelector('hp-dropdown-menu-item[value="paste"]')!;
    item.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(content.getAttribute("data-state")).toBe("closed");
  });

  it("trigger has tabindex=0", () => {
    const trigger = root.querySelector("hp-dropdown-menu-trigger")!;
    expect(trigger.getAttribute("tabindex")).toBe("0");
  });

  it("items have tabindex=-1 by default", () => {
    const items = root.querySelectorAll("hp-dropdown-menu-item");
    for (const item of items) {
      expect(item.hasAttribute("tabindex")).toBe(true);
    }
  });

  // A closed panel is still rendered while it fades out, so an item left with tabindex="0"
  // would be the next tab stop after the trigger. happy-dom has no Tab key and applies no
  // CSS: where focus goes is checked in a browser.
  describe("tab order after the menu closes", () => {
    const tabStops = () => root.querySelectorAll('hp-dropdown-menu-item[tabindex="0"]');
    const press = (target: Element, key: string) =>
      target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));

    it("has one item in the tab order while the menu is open", () => {
      press(root.querySelector("hp-dropdown-menu-trigger")!, "Enter");

      expect(Array.from(tabStops())).toEqual([
        root.querySelector('hp-dropdown-menu-item[value="copy"]'),
      ]);
    });

    it("leaves no item in the tab order when Escape closes the menu", () => {
      const trigger = root.querySelector("hp-dropdown-menu-trigger")!;
      press(trigger, "Enter");
      press(trigger, "Escape");

      expect(root.open).toBe(false);
      expect(tabStops().length).toBe(0);
    });

    it("leaves no item in the tab order when Enter on an item closes the menu", () => {
      const selected: string[] = [];
      root.addEventListener("hp-select", (e) => selected.push((e as CustomEvent).detail.value));
      press(root.querySelector("hp-dropdown-menu-trigger")!, "Enter");
      press(tabStops()[0], "Enter");

      expect(selected).toEqual(["copy"]);
      expect(root.open).toBe(false);
      expect(tabStops().length).toBe(0);
    });

    it("leaves no item in the tab order when a click on an item closes the menu", () => {
      root.open = true;
      root
        .querySelector('hp-dropdown-menu-item[value="paste"]')!
        .dispatchEvent(new MouseEvent("click", { bubbles: true }));

      expect(root.open).toBe(false);
      expect(tabStops().length).toBe(0);
    });

    it("leaves no item in the tab order when the menu is closed from code", () => {
      root.open = true;
      root.open = false;

      expect(tabStops().length).toBe(0);
    });

    // With base.css, the items of a content that is marked as closed can no longer keep
    // focus: an item whose tabindex changes after that loses it at once, before the trigger
    // takes it, and a `focusout` listener sees focus leave the page. happy-dom applies no
    // CSS, so the order of the two writes is what is checked here.
    it("takes the items out of the tab order before the content is marked as closed", () => {
      root.open = true;
      const observer = new MutationObserver(() => {});
      observer.observe(root, {
        attributes: true,
        subtree: true,
        attributeFilter: ["tabindex", "data-state"],
      });
      root.open = false;
      const writes = observer.takeRecords().map((record) => record.attributeName);
      observer.disconnect();

      expect(writes).toContain("tabindex");
      expect(writes.lastIndexOf("tabindex")).toBeLessThan(writes.indexOf("data-state"));
    });

    it("puts an item back in the tab order when the menu opens again", () => {
      root.open = true;
      root.open = false;
      root.open = true;

      expect(tabStops().length).toBe(1);
    });
  });

  it("trigger has aria-controls pointing to content id", () => {
    const trigger = root.querySelector("hp-dropdown-menu-trigger")!;
    const content = root.querySelector("hp-dropdown-menu-content")!;
    expect(trigger.getAttribute("aria-controls")).toBe(content.id);
  });

  it("toggle() opens then closes", () => {
    const content = root.querySelector("hp-dropdown-menu-content")!;
    root.toggle();
    expect(content.getAttribute("data-state")).toBe("open");
    root.toggle();
    expect(content.getAttribute("data-state")).toBe("closed");
  });

  it("activates item with Enter key in menu", () => {
    let detail: any = null;
    root.addEventListener("hp-select", ((e: CustomEvent) => {
      detail = e.detail;
    }) as EventListener);

    root.openMenu("first");

    const content = root.querySelector("hp-dropdown-menu-content")!;
    content.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));

    expect(detail).not.toBeNull();
    expect(detail.value).toBe("copy");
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

  it("navigates with ArrowDown and ArrowUp in menu", () => {
    root.openMenu("first");
    const content = root.querySelector("hp-dropdown-menu-content")!;
    const trigger = root.querySelector("hp-dropdown-menu-trigger")!;

    // First active should be "copy" (first non-disabled)
    // ArrowDown should move to "paste"
    content.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));

    const activeId = trigger.getAttribute("aria-activedescendant");
    const activeItem = root.querySelector(`#${activeId}`);
    expect(activeItem?.getAttribute("value")).toBe("paste");
  });

  // Focus stays on the trigger while the menu is open, so the keys are sent to
  // the focused element, as a browser does.
  describe("keys sent to the focused element", () => {
    let trigger: HTMLElement;
    let selected: string[];
    let highlighted: string[];

    function press(key: string, init: KeyboardEventInit = {}) {
      const event = new KeyboardEvent("keydown", {
        key,
        bubbles: true,
        cancelable: true,
        ...init,
      });
      document.activeElement!.dispatchEvent(event);
      return event;
    }

    function activeValue() {
      const id = trigger.getAttribute("aria-activedescendant");
      return id ? root.querySelector(`#${id}`)?.getAttribute("value") : null;
    }

    beforeEach(() => {
      root.remove();
      root = document.createElement("hp-dropdown-menu") as HeadlessDropdownMenu;
      root.innerHTML = `
        <hp-dropdown-menu-trigger>Actions</hp-dropdown-menu-trigger>
        <hp-dropdown-menu-content>
          <hp-dropdown-menu-item value="a">A</hp-dropdown-menu-item>
          <hp-dropdown-menu-item value="b">B</hp-dropdown-menu-item>
          <hp-dropdown-menu-item value="c" disabled>C</hp-dropdown-menu-item>
          <hp-dropdown-menu-item value="d">D</hp-dropdown-menu-item>
        </hp-dropdown-menu-content>
      `;
      document.body.appendChild(root);
      trigger = root.querySelector<HTMLElement>("hp-dropdown-menu-trigger")!;
      selected = [];
      highlighted = [];
      root.addEventListener("hp-select", (e) => selected.push((e as CustomEvent).detail.value));
      root.addEventListener("hp-highlight", (e) =>
        highlighted.push((e as CustomEvent).detail.value),
      );
      trigger.focus();
    });

    const openers: [string, () => void][] = [
      ["a click on the trigger", () => trigger.click()],
      ["Enter on the trigger", () => press("Enter")],
      ["Space on the trigger", () => press(" ")],
      ["ArrowDown on the trigger", () => press("ArrowDown")],
      ["openMenu()", () => root.openMenu()],
    ];

    for (const [name, open] of openers) {
      it(`moves the highlight and selects after ${name}`, () => {
        open();
        expect(root.open).toBe(true);
        expect(document.activeElement).toBe(trigger);
        expect(activeValue()).toBe("a");

        press("ArrowDown");
        expect(activeValue()).toBe("b");
        press("Enter");

        expect(selected).toEqual(["b"]);
        expect(root.open).toBe(false);
        expect(document.activeElement).toBe(trigger);
      });
    }

    it("moves with ArrowDown, ArrowUp, Home and End, over the disabled item", () => {
      press("Enter");

      press("ArrowDown");
      expect(activeValue()).toBe("b");
      press("ArrowDown");
      expect(activeValue()).toBe("d");
      press("ArrowUp");
      expect(activeValue()).toBe("b");
      press("End");
      expect(activeValue()).toBe("d");
      press("Home");
      expect(activeValue()).toBe("a");
      expect(root.open).toBe(true);
      expect(selected).toEqual([]);
    });

    it("reports each move of the highlight once", () => {
      press("Enter");
      highlighted = [];

      press("ArrowDown");
      press("End");

      expect(highlighted).toEqual(["b", "d"]);
    });

    it("keeps the page from handling the keys of the open menu", () => {
      press("Enter");

      for (const key of ["ArrowDown", "ArrowUp", "Home", "End", "Enter"]) {
        expect(press(key).defaultPrevented).toBe(true);
      }
    });

    it("selects the highlighted item with Space", () => {
      press("ArrowDown");
      press("End");
      press(" ");

      expect(selected).toEqual(["d"]);
      expect(root.open).toBe(false);
    });

    it("opens on the last item with ArrowUp and moves from there", () => {
      press("ArrowUp");
      expect(activeValue()).toBe("d");

      press("ArrowUp");
      expect(activeValue()).toBe("b");
    });

    it("closes with Escape and with Tab, and selects nothing", () => {
      press("Enter");
      press("Escape");
      expect(root.open).toBe(false);
      expect(document.activeElement).toBe(trigger);

      press("Enter");
      const tab = press("Tab");
      expect(root.open).toBe(false);
      expect(tab.defaultPrevented).toBe(false);
      expect(selected).toEqual([]);
    });

    it("leaves no item in the tab order when Tab closes the menu", () => {
      press("Enter");
      expect(root.querySelectorAll('hp-dropdown-menu-item[tabindex="0"]').length).toBe(1);

      press("Tab");
      expect(root.querySelectorAll('hp-dropdown-menu-item[tabindex="0"]').length).toBe(0);
    });

    // Written later, in a panel that is closed already, the tabindex of a focused
    // item makes the browser take focus from it.
    it("takes the items out of the tab order before the content is marked closed", () => {
      press("Enter");
      const content = root.querySelector("hp-dropdown-menu-content")!;
      const setAttribute = content.setAttribute.bind(content);
      let stopsWhenClosed = -1;
      content.setAttribute = (name: string, value: string) => {
        if (name === "data-state" && value === "closed") {
          stopsWhenClosed = root.querySelectorAll('hp-dropdown-menu-item[tabindex="0"]').length;
        }
        setAttribute(name, value);
      };

      press("Escape");
      expect(root.open).toBe(false);
      expect(stopsWhenClosed).toBe(0);
    });

    describe.each([
      ["Enter", "Enter"],
      ["Space", " "],
    ])("with %s held down", (_, key) => {
      it("only opens the menu from the closed trigger", () => {
        let opened = 0;
        root.addEventListener("hp-open", () => opened++);

        press(key);
        const repeated = press(key, { repeat: true });
        press(key, { repeat: true });

        expect(root.open).toBe(true);
        expect(opened).toBe(1);
        expect(selected).toEqual([]);
        expect(repeated.defaultPrevented).toBe(true);
      });

      it("selects once in the open menu and does not open it again", () => {
        trigger.click();

        press(key);
        press(key, { repeat: true });
        press(key, { repeat: true });

        expect(selected).toEqual(["a"]);
        expect(root.open).toBe(false);
      });
    });

    it("keeps moving the highlight while an arrow key is held down", () => {
      press("Enter");

      press("ArrowDown");
      expect(activeValue()).toBe("b");
      press("ArrowDown", { repeat: true });
      expect(activeValue()).toBe("d");
      press("ArrowDown", { repeat: true });
      expect(activeValue()).toBe("a");
    });

    // hp-toolbar has the trigger as an item and moves focus with the same keys.
    describe("with a keydown listener around the menu", () => {
      let seen: string[];
      const onKeyDown = (e: Event) => seen.push((e as KeyboardEvent).key);

      beforeEach(() => {
        seen = [];
        document.body.addEventListener("keydown", onKeyDown);
      });

      afterEach(() => document.body.removeEventListener("keydown", onKeyDown));

      it("keeps the keys that the open menu handles to itself", () => {
        trigger.click();

        for (const key of ["ArrowDown", "ArrowRight", "ArrowUp", "ArrowLeft", "Home", "End"]) {
          press(key);
        }
        press(" ");

        expect(seen).toEqual([]);
        expect(selected).toEqual(["d"]);
      });

      it("lets the keys that open the menu through", () => {
        press("ArrowDown");
        expect(root.open).toBe(true);
        expect(seen).toEqual(["ArrowDown"]);
      });

      it("lets Escape and Tab through", () => {
        trigger.click();
        press("Escape");
        trigger.click();
        press("Tab");

        expect(seen).toEqual(["Escape", "Tab"]);
      });

      it("lets a key that the open menu does not handle through", () => {
        trigger.click();
        press("a");

        expect(seen).toEqual(["a"]);
      });
    });
  });
});

describe("items added or removed after connection", () => {
  let menu: any;
  let content: HTMLElement;
  let selections: any[];

  // The observer that reports new items runs after the current task. A real click
  // cannot come before it, so the tests wait for it before they click.
  const settle = () => new Promise((resolve) => setTimeout(resolve, 30));
  const key = (name: string) =>
    content.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true }));
  const activeId = () =>
    menu.querySelector("hp-dropdown-menu-trigger").getAttribute("aria-activedescendant");

  function createItem(value: string, label = value.toUpperCase()) {
    const item = document.createElement("hp-dropdown-menu-item") as any;
    item.setAttribute("value", value);
    item.textContent = label;
    return item;
  }

  const TWO_ITEMS = `<hp-dropdown-menu-item value="a">A</hp-dropdown-menu-item><hp-dropdown-menu-item value="c">C</hp-dropdown-menu-item>`;

  // Not in the document yet, so that a test can prepare it before it connects.
  function build(items = `<hp-dropdown-menu-item value="a">A</hp-dropdown-menu-item>`) {
    const el = document.createElement("hp-dropdown-menu") as any;
    el.innerHTML = `
      <hp-dropdown-menu-trigger>Open</hp-dropdown-menu-trigger>
      <hp-dropdown-menu-content>${items}</hp-dropdown-menu-content>`;
    menu = el;
    content = el.querySelector("hp-dropdown-menu-content");
    selections = [];
    // hp-select bubbles: keep only the ones of this menu.
    el.addEventListener("hp-select", (e: CustomEvent) => {
      if (e.target === el) selections.push(e.detail);
    });
  }

  async function attach() {
    document.body.replaceChildren(menu);
    // Past the frame in which the menu reads its children again.
    await settle();
  }

  async function mount(...args: Parameters<typeof build>) {
    build(...args);
    await attach();
  }

  afterEach(() => {
    document.body.replaceChildren();
  });

  it("activates a late item on click", async () => {
    await mount();
    const late = createItem("b");
    content.append(late);
    await settle();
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
    await settle();
    late.click();
    expect(selections).toEqual([{ value: "b", label: "B", item: late }]);
  });

  it("activates a late item with a click on one of its children", async () => {
    await mount();
    const late = createItem("b");
    late.innerHTML = "<span>B</span>";
    content.append(late);
    await settle();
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
    const first = content.querySelector("hp-dropdown-menu-item")!;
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
    const inner = document.createElement("hp-dropdown-menu") as any;
    inner.innerHTML = `
      <hp-dropdown-menu-trigger>Inner</hp-dropdown-menu-trigger>
      <hp-dropdown-menu-content><hp-dropdown-menu-item value="x">X</hp-dropdown-menu-item></hp-dropdown-menu-content>`;
    content.querySelector("hp-dropdown-menu-item")!.append(inner);
    const innerSelections: any[] = [];
    inner.addEventListener("hp-select", (e: CustomEvent) => {
      if (e.target === inner) innerSelections.push(e.detail.value);
    });
    menu.open = true;

    (inner.querySelector("hp-dropdown-menu-item") as HTMLElement).click();
    expect(innerSelections).toEqual(["x"]);
    expect(selections).toEqual([]);

    // Not on one of its items, but still inside the nested menu.
    (inner.querySelector("hp-dropdown-menu-content") as HTMLElement).click();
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
  // Listeners that the page adds for the same click, before or after the menu
  // adds its own.
  describe.each(["before", "after"])("with a listener of the page added %s", (when) => {
    // A browser fixes the path of an event when it is dispatched. happy-dom builds
    // it when it is asked for, which is too late once a listener detached the target.
    function click(target: HTMLElement) {
      const event = new MouseEvent("click", { bubbles: true, composed: true });
      const path: EventTarget[] = [];
      for (let node: Node | null = target; node; node = node.parentNode) path.push(node);
      event.composedPath = () => path;
      target.dispatchEvent(event);
    }

    async function mountWith(listen: (item: HTMLElement) => void) {
      build(TWO_ITEMS);
      const item = content.querySelector('[value="c"]') as HTMLElement;
      if (when === "before") listen(item);
      await attach();
      if (when === "after") listen(item);
      return item;
    }

    it("activates when a listener on the item stops the click", async () => {
      const item = await mountWith((el) => {
        el.addEventListener("click", (e) => e.stopPropagation());
      });
      click(item);
      expect(selections).toEqual([{ value: "c", label: "C", item }]);
    });

    it("activates when a listener on the content stops the click", async () => {
      const item = await mountWith(() => {
        content.addEventListener("click", (e) => e.stopPropagation());
      });
      click(item);
      expect(selections).toEqual([{ value: "c", label: "C", item }]);
    });

    it("activates when a listener on the item replaces the child that was clicked", async () => {
      const item = await mountWith((el) => {
        el.innerHTML = "<b>off</b> C";
        el.addEventListener("click", () => {
          el.innerHTML = "<b>on</b> C";
        });
      });
      click(item.querySelector("b") as HTMLElement);
      expect(selections.map((detail) => detail.value)).toEqual(["c"]);
    });

    it("activates when a listener on the item removes it", async () => {
      const item = await mountWith((el) => {
        el.addEventListener("click", () => {
          el.remove();
          // A browser delivers the mutation records between two listeners of a
          // click. happy-dom waits for a frame; a key press makes the menu ask.
          key("Shift");
        });
      });
      menu.open = true;
      click(item);
      expect(selections).toEqual([{ value: "c", label: "C", item }]);
    });
  });

  it("does not activate when a button inside the item stops the click", async () => {
    await mount(TWO_ITEMS);
    const item = content.querySelector('[value="c"]')!;
    item.innerHTML = "<button>Delete</button> C";
    const button = item.querySelector("button")!;
    button.addEventListener("click", (e) => e.stopPropagation());
    button.click();
    expect(selections).toEqual([]);
  });

  describe("click listeners on the items", () => {
    // Counts like the DOM does: the same function added twice is one listener.
    function track(el: any) {
      const listeners = new Set<unknown>();
      const { addEventListener, removeEventListener } = el;
      el.addEventListener = function (type: string, listener: unknown, ...rest: unknown[]) {
        if (type === "click") listeners.add(listener);
        return addEventListener.call(this, type, listener, ...rest);
      };
      el.removeEventListener = function (type: string, listener: unknown, ...rest: unknown[]) {
        if (type === "click") listeners.delete(listener);
        return removeEventListener.call(this, type, listener, ...rest);
      };
      return listeners;
    }

    it("is one on each item, however often the list changes", async () => {
      build(TWO_ITEMS);
      const first = track(content.querySelector('[value="a"]'));
      await attach();
      expect(first.size).toBe(1);

      const lateItem = createItem("b");
      const late = track(lateItem);
      content.append(lateItem);
      await settle();
      expect(late.size).toBe(1);

      content.prepend(lateItem);
      await settle();
      content.append(createItem("d"));
      menu.open = true;
      await settle();
      content.querySelector('[value="d"]')!.remove();
      menu.open = false;
      await settle();
      expect(first.size).toBe(1);
      expect(late.size).toBe(1);
    });

    it("is still one after the menu leaves the document and comes back", async () => {
      build(TWO_ITEMS);
      const first = track(content.querySelector('[value="a"]'));
      await attach();
      menu.remove();
      await settle();
      const wrapper = document.createElement("div");
      wrapper.append(menu);
      document.body.append(wrapper);
      await settle();
      const lateItem = createItem("b");
      const late = track(lateItem);
      content.append(lateItem);
      await settle();
      expect(first.size).toBe(1);
      expect(late.size).toBe(1);
    });

    it("is one on an item that moves to another menu, which then owns it", async () => {
      build(TWO_ITEMS);
      const moved = content.querySelector('[value="c"]') as HTMLElement;
      const listeners = track(moved);
      await attach();
      const other = document.createElement("hp-dropdown-menu") as any;
      other.innerHTML = `<hp-dropdown-menu-trigger></hp-dropdown-menu-trigger><hp-dropdown-menu-content></hp-dropdown-menu-content>`;
      document.body.append(other);
      await settle();
      const otherSelections: any[] = [];
      other.addEventListener("hp-select", (e: CustomEvent) => otherSelections.push(e.detail.value));

      // In a browser the append alone tells the first menu that the item left;
      // happy-dom only reports a removal that is explicit.
      moved.remove();
      other.querySelector("hp-dropdown-menu-content").append(moved);
      await settle();
      expect(listeners.size).toBe(1);
      moved.click();
      expect(otherSelections).toEqual(["c"]);
      expect(selections).toEqual([]);
    });

    it("is none on an item that was removed", async () => {
      build(TWO_ITEMS);
      const first = content.querySelector('[value="a"]') as HTMLElement;
      const last = content.querySelector('[value="c"]') as HTMLElement;
      const firstListeners = track(first);
      const lastListeners = track(last);
      await attach();
      first.remove();
      await settle();
      expect(firstListeners.size).toBe(0);

      // Also while the menu itself is out of the document.
      menu.remove();
      last.remove();
      await settle();
      expect(lastListeners.size).toBe(0);
    });

    it("stays on an item until the click that removed it is over", async () => {
      build(TWO_ITEMS);
      const item = content.querySelector('[value="c"]') as HTMLElement;
      const listeners = track(item);
      const duringClick: number[] = [];
      // Added before the menu connects, so it runs before the listener of the menu.
      item.addEventListener("click", () => {
        item.remove();
        // A browser delivers the mutation records between two listeners of a
        // click, and skips a listener that was removed meanwhile.
        key("Shift");
        duringClick.push(listeners.size);
      });
      await attach();
      menu.open = true;
      item.click();
      // Its own listener and the one of the menu.
      expect(duringClick).toEqual([2]);
      await settle();
      expect(listeners.size).toBe(1);
    });

    it("is one on the items of a nested menu", async () => {
      await mount(TWO_ITEMS);
      const inner = document.createElement("hp-dropdown-menu") as any;
      inner.innerHTML = `<hp-dropdown-menu-trigger></hp-dropdown-menu-trigger><hp-dropdown-menu-content></hp-dropdown-menu-content>`;
      const innerItem = createItem("x");
      const listeners = track(innerItem);
      inner.querySelector("hp-dropdown-menu-content").append(innerItem);
      content.querySelector("hp-dropdown-menu-item")!.append(inner);
      await settle();
      expect(listeners.size).toBe(1);
      inner.querySelector("hp-dropdown-menu-content").append(createItem("y"));
      await settle();
      expect(listeners.size).toBe(1);
    });
  });

  describe("data-highlighted", () => {
    const THREE_ITEMS = `<hp-dropdown-menu-item value="a">A</hp-dropdown-menu-item><hp-dropdown-menu-item value="b">B</hp-dropdown-menu-item><hp-dropdown-menu-item value="c">C</hp-dropdown-menu-item>`;
    const trigger = () => menu.querySelector("hp-dropdown-menu-trigger") as HTMLElement;
    const item = (value: string) => content.querySelector(`[value="${value}"]`) as HTMLElement;
    const highlighted = () => Array.from(menu.querySelectorAll("[data-highlighted]"));
    // Only the item that aria-activedescendant names has it.
    const expectHighlight = (value: string) => {
      expect(highlighted()).toEqual([item(value)]);
      expect(activeId()).toBe(item(value).id);
    };
    const open = () => {
      trigger().dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    };

    it("is on no item before the menu opens", async () => {
      await mount(THREE_ITEMS);
      expect(highlighted()).toEqual([]);
    });

    it("is on the item that is highlighted when the menu opens", async () => {
      await mount(THREE_ITEMS);
      open();
      expectHighlight("a");
    });

    it("starts on the last item when ArrowUp opens the menu", async () => {
      await mount(THREE_ITEMS);
      trigger().dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }));
      expectHighlight("c");
    });

    it("follows the arrow keys, Home and End", async () => {
      await mount(THREE_ITEMS);
      open();
      key("ArrowDown");
      expectHighlight("b");
      key("End");
      expectHighlight("c");
      key("ArrowUp");
      expectHighlight("b");
      key("Home");
      expectHighlight("a");
    });

    it("skips a disabled item with the highlight", async () => {
      await mount(
        `<hp-dropdown-menu-item value="a">A</hp-dropdown-menu-item><hp-dropdown-menu-item value="b" disabled>B</hp-dropdown-menu-item><hp-dropdown-menu-item value="c">C</hp-dropdown-menu-item>`,
      );
      open();
      key("ArrowDown");
      expectHighlight("c");
    });

    it("is on the item by the time hp-highlight is reported", async () => {
      await mount(THREE_ITEMS);
      const seen: boolean[] = [];
      menu.addEventListener("hp-highlight", (e: CustomEvent) => {
        seen.push(e.detail.item.hasAttribute("data-highlighted") && highlighted().length === 1);
      });
      menu.open = true;
      key("ArrowDown");
      expect(seen).toEqual([true, true]);
    });

    it.each([
      ["Escape", () => key("Escape")],
      ["Tab", () => key("Tab")],
      ["an activation with Enter", () => key("Enter")],
      ["a click on an item", () => item("c").click()],
      ["close()", () => menu.close()],
      ["open set to false", () => (menu.open = false)],
    ])("is removed when the menu closes with %s", async (_how, close) => {
      await mount(THREE_ITEMS);
      open();
      key("ArrowDown");
      expectHighlight("b");
      close();
      expect(menu.open).toBe(false);
      expect(highlighted()).toEqual([]);
    });

    it("is back on the first item when the menu opens again", async () => {
      await mount(THREE_ITEMS);
      open();
      key("End");
      menu.open = false;
      open();
      expectHighlight("a");
    });

    it("leaves an item that is removed and goes to the one that takes over", async () => {
      await mount(THREE_ITEMS);
      open();
      key("End");
      const removed = item("c");
      removed.remove();
      await settle();
      expect(removed.hasAttribute("data-highlighted")).toBe(false);
      expectHighlight("a");
    });

    it("is on no item when the last one is removed", async () => {
      await mount();
      open();
      expectHighlight("a");
      const removed = item("a");
      removed.remove();
      await settle();
      expect(removed.hasAttribute("data-highlighted")).toBe(false);
      expect(highlighted()).toEqual([]);
      expect(activeId()).toBeNull();
    });

    it("stays on its item when another one is added before it", async () => {
      await mount(THREE_ITEMS);
      open();
      key("End");
      content.prepend(createItem("z"));
      await settle();
      expectHighlight("c");
    });

    it("is not left on an item that is removed while the menu is closed", async () => {
      await mount(THREE_ITEMS);
      open();
      key("End");
      expectHighlight("c");
      menu.open = false;
      const removed = item("c");
      removed.remove();
      await settle();
      expect(removed.hasAttribute("data-highlighted")).toBe(false);
      expect(highlighted()).toEqual([]);
    });
  });

  describe("highlight when the list changes", () => {
    let highlights: any[];

    function watch() {
      highlights = [];
      menu.addEventListener("hp-highlight", (e: CustomEvent) => {
        if (e.target === menu) highlights.push(e.detail);
      });
    }
    const values = () => highlights.map((detail) => detail.value);
    const open = () => {
      menu.open = true;
    };

    // In a browser the records of a change reach the component in a microtask of
    // the task that made it. happy-dom delivers them in a later task, so the tests
    // that depend on the task hand them over themselves: a key press reads them.
    const deliver = () => key("Shift");

    describe.each([
      ["in the handler", (render: () => void) => render()],
      ["in a microtask", (render: () => void) => queueMicrotask(render)],
    ])("with a hp-highlight handler that renders the list again %s", (_when, schedule) => {
      it("does not loop", async () => {
        await mount(TWO_ITEMS);
        let calls = 0;
        menu.addEventListener("hp-highlight", () => {
          // The cap makes a regression fail here instead of hanging the run.
          if (++calls > 50) return;
          schedule(() => {
            content.innerHTML = TWO_ITEMS;
            queueMicrotask(deliver);
          });
        });
        open();
        for (let i = 0; i < 10; i++) await settle();
        expect(calls).toBe(2);
        expect(activeId()).toBe(content.querySelector('[value="a"]')!.id);
      });

      it("does not loop either with other items every time", async () => {
        await mount(TWO_ITEMS);
        let calls = 0;
        menu.addEventListener("hp-highlight", () => {
          if (++calls > 50) return;
          schedule(() => {
            content.replaceChildren(createItem(`x${calls}`), createItem(`y${calls}`));
            queueMicrotask(deliver);
          });
        });
        open();
        for (let i = 0; i < 10; i++) await settle();
        expect(calls).toBe(2);
        expect(activeId()).toBe(content.querySelector("hp-dropdown-menu-item")!.id);
      });
    });

    it("reports each round when the handler renders other items in a later task", async () => {
      await mount(TWO_ITEMS);
      menu.open = true;
      watch();
      let rounds = 0;
      menu.addEventListener("hp-highlight", () => {
        // The loop is the handler's own, one round per task. The cap ends it.
        if (rounds === 5) return;
        setTimeout(() => {
          rounds++;
          content.replaceChildren(createItem(`x${rounds}`), createItem(`y${rounds}`));
          queueMicrotask(deliver);
        });
      });
      key("End");
      for (let i = 0; i < 10; i++) await settle();
      expect(values()).toEqual(["c", "x1", "x2", "x3", "x4", "x5"]);
      expect(activeId()).toBe(content.querySelector('[value="x5"]')!.id);
    });

    it("stays on the item with the same value when the list is rendered again", async () => {
      await mount(TWO_ITEMS);
      menu.open = true;
      key("End");
      watch();
      content.innerHTML = `<hp-dropdown-menu-item value="x">X</hp-dropdown-menu-item>${TWO_ITEMS}`;
      await settle();
      const item = content.querySelector('[value="c"]')!;
      expect(activeId()).toBe(item.id);
      expect(highlights).toEqual([{ value: "c", label: "C", item }]);
      key("Enter");
      expect(selections.map((detail) => detail.value)).toEqual(["c"]);
    });

    it("reports every change of the list made in a task of its own", async () => {
      await mount(TWO_ITEMS);
      menu.open = true;
      watch();
      const expected: string[] = [];
      for (const value of ["p", "r", "t"]) {
        content.replaceChildren(createItem(value), createItem(`${value}2`));
        await settle();
        const item = content.querySelector(`[value="${value}"]`)!;
        expected.push(value);
        expect(values()).toEqual(expected);
        expect(highlights.at(-1).item).toBe(item);
        expect(activeId()).toBe(item.id);
      }
      key("Enter");
      expect(selections.map((detail) => detail.value)).toEqual(["t"]);
    });

    it("reports the new item when the list is rendered again with the same values", async () => {
      await mount(TWO_ITEMS);
      menu.open = true;
      watch();
      for (const count of [1, 2]) {
        content.innerHTML = TWO_ITEMS;
        await settle();
        const item = content.querySelector('[value="a"]')!;
        expect(highlights.length).toBe(count);
        expect(highlights.at(-1)).toEqual({ value: "a", label: "A", item });
        expect(activeId()).toBe(item.id);
      }
    });

    it("reports only the first of two changes made in one task", async () => {
      await mount(TWO_ITEMS);
      menu.open = true;
      watch();
      content.replaceChildren(createItem("p"));
      deliver();
      content.replaceChildren(createItem("r"));
      deliver();
      expect(values()).toEqual(["p"]);
      expect(activeId()).toBe(content.querySelector('[value="r"]')!.id);

      await settle();
      content.replaceChildren(createItem("t"));
      await settle();
      expect(values()).toEqual(["p", "t"]);
    });

    it("reports it again the next time the menu is open", async () => {
      await mount("");
      menu.open = true;
      watch();
      content.innerHTML = TWO_ITEMS;
      await settle();
      expect(values()).toEqual(["a"]);

      menu.open = false;
      content.replaceChildren();
      menu.open = true;
      content.innerHTML = TWO_ITEMS;
      await settle();
      expect(values()).toEqual(["a", "a"]);
    });
  });
});

describe("trigger and content that connect after the root", () => {
  let menu: any;
  let trigger: any;
  let content: any;
  let opens: number;

  const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));

  function createItem(value: string) {
    const item = document.createElement("hp-dropdown-menu-item");
    item.setAttribute("value", value);
    item.textContent = value.toUpperCase();
    return item;
  }

  // The order of the parser when the definitions are loaded before the markup:
  // the root connects with no children, then each element connects before its own children.
  function mountRootFirst() {
    menu = document.createElement("hp-dropdown-menu");
    trigger = document.createElement("hp-dropdown-menu-trigger");
    content = document.createElement("hp-dropdown-menu-content");
    opens = 0;
    menu.addEventListener("hp-open", () => opens++);
    document.body.replaceChildren(menu);
    menu.append(trigger);
    menu.append(content);
    content.append(createItem("a"));
    content.append(createItem("b"));
  }

  afterEach(() => {
    document.body.replaceChildren();
  });

  it("writes the roles and the state as the parts connect", () => {
    mountRootFirst();
    expect(trigger.getAttribute("role")).toBe("button");
    expect(trigger.getAttribute("aria-haspopup")).toBe("menu");
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(trigger.getAttribute("aria-controls")).toBe(content.id);
    expect(content.getAttribute("role")).toBe("menu");
    expect(content.getAttribute("data-state")).toBe("closed");
    expect(content.getAttribute("aria-hidden")).toBe("true");
  });

  it("opens on a click on the trigger", () => {
    mountRootFirst();
    trigger.click();
    expect(menu.open).toBe(true);
    expect(content.getAttribute("data-state")).toBe("open");
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
  });

  it("opens with Enter on the trigger", () => {
    mountRootFirst();
    trigger.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    expect(menu.open).toBe(true);
  });

  it("handles the keys of the content", () => {
    mountRootFirst();
    menu.open = true;
    content.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
    expect(menu.open).toBe(false);
  });

  it("toggles once per click after a later frame and after the root connects again", async () => {
    mountRootFirst();
    await nextFrame();
    menu.remove();
    document.body.append(menu);
    trigger.click();
    expect(menu.open).toBe(true);
    expect(opens).toBe(1);
    trigger.click();
    expect(menu.open).toBe(false);
  });

  it("follows a trigger that replaces the first one", () => {
    mountRootFirst();
    const next = document.createElement("hp-dropdown-menu-trigger");
    trigger.replaceWith(next);
    expect(next.getAttribute("aria-haspopup")).toBe("menu");
    next.click();
    expect(menu.open).toBe(true);
    trigger.click();
    expect(menu.open).toBe(true);
  });

  it("handles the keys of a content that replaces the first one", () => {
    mountRootFirst();
    const next = document.createElement("hp-dropdown-menu-content");
    content.replaceWith(next);
    next.append(createItem("c"));
    trigger.click();
    content.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
    expect(menu.open).toBe(true);
    next.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
    expect(menu.open).toBe(false);
  });

  describe("parts that move to another root", () => {
    let other: any;

    const mountOther = () => {
      other = document.createElement("hp-dropdown-menu");
      document.body.append(other);
    };

    // A browser disconnects and connects an element that moves; happy-dom reports nothing.
    const move = (part: HTMLElement) => {
      part.remove();
      other.append(part);
    };

    it("releases a trigger that moves to another root", () => {
      mountRootFirst();
      mountOther();
      move(trigger);
      trigger.click();
      expect(other.open).toBe(true);
      expect(menu.open).toBe(false);
      expect(opens).toBe(0);
    });

    it("releases a trigger that leaves a root that is out of the document", () => {
      mountRootFirst();
      mountOther();
      menu.remove();
      other.append(trigger);
      trigger.click();
      expect(other.open).toBe(true);
      expect(opens).toBe(0);
    });

    // Read from the calls: happy-dom keeps a listener whose signal was aborted, so an
    // Escape on the document cannot tell whether the root registered its listeners again.
    it("registers nothing on the page for an open root that is out of the document", () => {
      mountRootFirst();
      mountOther();
      menu.open = true;
      menu.remove();
      const added: string[] = [];
      (document as any).addEventListener = (type: string, ...rest: unknown[]) => {
        added.push(type);
        (Document.prototype.addEventListener as any).call(document, type, ...rest);
      };
      try {
        other.append(trigger);
      } finally {
        delete (document as any).addEventListener;
      }
      expect(added).toEqual([]);
      expect(menu.open).toBe(true);
    });

    // Not bubbling: Escape on the document closes every open one.
    it("releases a content that moves to another root", () => {
      mountRootFirst();
      mountOther();
      menu.open = true;
      move(content);
      other.open = true;
      content.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
      expect(other.open).toBe(false);
      expect(menu.open).toBe(true);
    });
  });
});

describe("disabled assigned as a property after connection", () => {
  it("updates aria-disabled", async () => {
    document.body.innerHTML = `
      <hp-dropdown-menu>
        <hp-dropdown-menu-trigger>Open</hp-dropdown-menu-trigger>
        <hp-dropdown-menu-content><hp-dropdown-menu-item value="a">A</hp-dropdown-menu-item></hp-dropdown-menu-content>
      </hp-dropdown-menu>`;
    const item = document.querySelector("hp-dropdown-menu-item") as any;
    // happy-dom connects the root before its children exist.
    await new Promise(requestAnimationFrame);
    item.disabled = true;
    expect(item.getAttribute("aria-disabled")).toBe("true");
    (document.querySelector("hp-dropdown-menu") as any).disabled = true;
    const trigger = document.querySelector("hp-dropdown-menu-trigger")!;
    expect(trigger.getAttribute("aria-disabled")).toBe("true");
  });
});

describe("hp-dropdown-menu in a shadow root", () => {
  let shadow: ShadowRoot;
  let menu: HeadlessDropdownMenu;
  let content: HTMLElement;
  let text: HTMLElement;
  let sibling: HTMLButtonElement;
  let inPage: HTMLButtonElement;
  let restore: () => void;

  // A browser retargets an event that crosses a shadow root: a listener on the document
  // sees the host as `target`, and the clicked element only in composedPath(). happy-dom
  // leaves `target` alone, so the tests retarget it.
  function retarget(type: string) {
    const listener = (event: Event) => {
      const target = event.target as Node;
      if (!shadow.contains(target)) return;
      Object.defineProperty(event, "target", {
        get: () => (shadow.contains(event.currentTarget as Node) ? target : shadow.host),
      });
    };
    document.addEventListener(type, listener, { capture: true });
    return () => document.removeEventListener(type, listener, { capture: true });
  }

  beforeEach(() => {
    const host = document.createElement("div");
    shadow = host.attachShadow({ mode: "open" });
    menu = document.createElement("hp-dropdown-menu") as HeadlessDropdownMenu;
    menu.innerHTML = `
      <hp-dropdown-menu-trigger>Actions</hp-dropdown-menu-trigger>
      <hp-dropdown-menu-content>
        <hp-dropdown-menu-label>File</hp-dropdown-menu-label>
        <hp-dropdown-menu-item value="copy">Copy</hp-dropdown-menu-item>
      </hp-dropdown-menu-content>`;
    content = menu.querySelector("hp-dropdown-menu-content")!;
    text = menu.querySelector("hp-dropdown-menu-label")!;
    sibling = document.createElement("button");
    inPage = document.createElement("button");
    shadow.append(menu, sibling);
    document.body.replaceChildren(host, inPage);
    restore = retarget("click");
    menu.openMenu();
  });

  afterEach(() => {
    restore();
    document.body.replaceChildren();
  });

  it("stays open on a click inside the content", () => {
    text.click();
    expect(content.getAttribute("data-state")).toBe("open");
  });

  it("activates the item that is clicked", () => {
    const selected: unknown[] = [];
    menu.addEventListener("hp-select", (e) => selected.push((e as CustomEvent).detail.value));
    (menu.querySelector('[value="copy"]') as HTMLElement).click();
    expect(selected).toEqual(["copy"]);
    expect(content.getAttribute("data-state")).toBe("closed");
  });

  it("closes on a click outside it in the same shadow root", () => {
    sibling.click();
    expect(content.getAttribute("data-state")).toBe("closed");
  });

  it("closes on a click in the page", () => {
    inPage.click();
    expect(content.getAttribute("data-state")).toBe("closed");
  });
});

describe("hp-dropdown-menu with an element in the content that its click handler removes", () => {
  // A browser fixes the path of an event when it is dispatched. happy-dom builds
  // it when it is asked for, which is too late once a listener detached the target.
  function click(target: HTMLElement) {
    const event = new MouseEvent("click", { bubbles: true, composed: true });
    const path: EventTarget[] = [];
    for (let node: Node | null = target; node; node = node.parentNode) path.push(node);
    event.composedPath = () => path;
    target.dispatchEvent(event);
  }

  afterEach(() => {
    document.body.replaceChildren();
  });

  it("stays open on a click on that element", () => {
    const menu = document.createElement("hp-dropdown-menu") as HeadlessDropdownMenu;
    menu.innerHTML = `
      <hp-dropdown-menu-trigger>Actions</hp-dropdown-menu-trigger>
      <hp-dropdown-menu-content>
        <button>Dismiss the hint</button>
        <hp-dropdown-menu-item value="copy">Copy</hp-dropdown-menu-item>
      </hp-dropdown-menu-content>`;
    const content = menu.querySelector("hp-dropdown-menu-content")!;
    const button = menu.querySelector("button")!;
    button.addEventListener("click", () => button.remove());
    document.body.replaceChildren(menu);
    menu.openMenu();
    click(button);
    expect(button.isConnected).toBe(false);
    expect(content.getAttribute("data-state")).toBe("open");
  });
});

describe("hp-dropdown-menu-trigger disabled", () => {
  it("leaves the tab sequence while disabled", async () => {
    const root = document.createElement("hp-dropdown-menu");
    const trigger = document.createElement("hp-dropdown-menu-trigger") as any;
    trigger.disabled = true;
    root.append(trigger, document.createElement("hp-dropdown-menu-content"));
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
      <hp-dropdown-menu><hp-dropdown-menu-trigger ${attrs}>T</hp-dropdown-menu-trigger><hp-dropdown-menu-content></hp-dropdown-menu-content></hp-dropdown-menu>`;
      const root = document.querySelector("hp-dropdown-menu") as any;
      const trigger = document.querySelector("hp-dropdown-menu-trigger") as any;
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
