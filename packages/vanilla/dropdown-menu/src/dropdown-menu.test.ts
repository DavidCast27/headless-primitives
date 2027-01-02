import { describe, it, expect, beforeEach, afterEach, onTestFinished, vi } from "vitest";
import "./index.js";
import type { HeadlessDropdownMenu } from "./dropdown-menu.js";

// The tests of a press outside send only its start: the next test does not begin in the middle.
afterEach(() => void window.dispatchEvent(new Event("pointercancel")));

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

  // Focus moves to the items from code, so none of them is a tab stop. hp-toolbar makes the
  // focused one its own tab stop, and a closed panel is still rendered while it fades out:
  // without a reset, that item would be the next tab stop after the trigger. happy-dom has no
  // Tab key and applies no CSS: where focus goes is checked in a browser.
  describe("tab order", () => {
    const tabStops = () => root.querySelectorAll('hp-dropdown-menu-item[tabindex="0"]');
    const press = (target: Element, key: string) =>
      target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
    /** What hp-toolbar does with the item that gets focus. */
    const makeTabStop = () => document.activeElement!.setAttribute("tabindex", "0");

    it("has no item in the tab order while the menu is open: the focused one has focus", () => {
      press(root.querySelector("hp-dropdown-menu-trigger")!, "Enter");

      expect(document.activeElement).toBe(
        root.querySelector('hp-dropdown-menu-item[value="copy"]'),
      );
      expect(tabStops().length).toBe(0);
    });

    it("leaves no item in the tab order when Escape closes the menu", () => {
      const trigger = root.querySelector("hp-dropdown-menu-trigger")!;
      press(trigger, "Enter");
      makeTabStop();
      press(document.activeElement!, "Escape");

      expect(root.open).toBe(false);
      expect(tabStops().length).toBe(0);
    });

    it("leaves no item in the tab order when Enter on an item closes the menu", () => {
      const selected: string[] = [];
      root.addEventListener("hp-select", (e) => selected.push((e as CustomEvent).detail.value));
      press(root.querySelector("hp-dropdown-menu-trigger")!, "Enter");
      makeTabStop();
      press(document.activeElement!, "Enter");

      expect(selected).toEqual(["copy"]);
      expect(root.open).toBe(false);
      expect(tabStops().length).toBe(0);
    });

    it("leaves no item in the tab order when a click on an item closes the menu", () => {
      root.open = true;
      makeTabStop();
      root
        .querySelector('hp-dropdown-menu-item[value="paste"]')!
        .dispatchEvent(new MouseEvent("click", { bubbles: true }));

      expect(root.open).toBe(false);
      expect(tabStops().length).toBe(0);
    });

    it("leaves no item in the tab order when the menu is closed from code", () => {
      root.open = true;
      makeTabStop();
      root.open = false;

      expect(tabStops().length).toBe(0);
    });

    // With base.css, the items of a content that is marked as closed can no longer keep
    // focus: an item whose tabindex changes after that loses it at once, before the trigger
    // takes it, and a `focusout` listener sees focus leave the page. happy-dom applies no
    // CSS, so the order of the two writes is what is checked here.
    it("takes the items out of the tab order before the content is marked as closed", () => {
      root.open = true;
      makeTabStop();
      const observer = new MutationObserver(() => {});
      observer.observe(root, {
        attributes: true,
        subtree: true,
        attributeFilter: ["tabindex", "data-state"],
      });
      root.open = false;
      const content = root.querySelector("hp-dropdown-menu-content");
      const writes = observer
        .takeRecords()
        .filter(({ target, attributeName }) => target !== content || attributeName !== "tabindex")
        .map((record) => record.attributeName);
      observer.disconnect();

      expect(writes).toContain("tabindex");
      expect(writes.lastIndexOf("tabindex")).toBeLessThan(writes.indexOf("data-state"));
    });

    it("focuses an item again when the menu opens again", () => {
      root.open = true;
      root.open = false;
      root.open = true;

      expect(document.activeElement).toBe(
        root.querySelector('hp-dropdown-menu-item[value="copy"]'),
      );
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

    document.activeElement!.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
    );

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
    const press = (key: string) =>
      document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));

    // First active should be "copy" (first non-disabled)
    press("ArrowDown");
    expect(document.activeElement?.getAttribute("value")).toBe("paste");
    press("ArrowUp");
    expect(document.activeElement?.getAttribute("value")).toBe("copy");
  });

  // The items get focus, so the keys are sent to the focused element, as a browser does.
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

    /** The item that has focus, which must be the only highlighted one. */
    function activeValue() {
      const active = document.activeElement!;
      expect([...root.querySelectorAll("[data-highlighted]")]).toEqual([active]);
      expect(trigger.hasAttribute("aria-activedescendant")).toBe(false);
      return active.getAttribute("value");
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
      document.activeElement!.setAttribute("tabindex", "0"); // as hp-toolbar does

      press("Tab");
      expect(root.querySelectorAll('hp-dropdown-menu-item[tabindex="0"]').length).toBe(0);
    });

    // Written later, in a panel that is closed already, the tabindex of a focused
    // item makes the browser take focus from it.
    it("takes the items out of the tab order before the content is marked closed", () => {
      press("Enter");
      document.activeElement!.setAttribute("tabindex", "0"); // as hp-toolbar does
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

      it.each(["Enter", " ", "ArrowDown", "ArrowUp"])(
        "keeps the key that opens the menu to itself: %j",
        (key) => {
          expect(press(key).defaultPrevented).toBe(true);
          expect(root.open).toBe(true);
          expect(seen).toEqual([]);
        },
      );

      it("cancels the Escape that closes it, for the elements around, and lets Tab through", () => {
        trigger.click();
        const used: boolean[] = [];
        document.body.addEventListener("keydown", (e) => used.push(e.defaultPrevented), {
          once: true,
        });
        press("Escape");
        expect(root.open).toBe(false);
        expect(used).toEqual([true]);

        seen.length = 0;
        trigger.click();
        press("Tab");
        expect(seen).toEqual(["Tab"]);
      });

      it("lets Escape through while the menu is closed", () => {
        press("Escape");
        expect(seen).toEqual(["Escape"]);
      });

      it("keeps a character, which is a search, and lets other keys through", () => {
        trigger.click();
        press("d");
        expect(activeValue()).toBe("d");
        press("F5");

        expect(seen).toEqual(["F5"]);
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
  // The second timer comes after the ones that the component has set by then, also when the
  // machine is so busy that all of them are late.
  const settle = () => new Promise((resolve) => setTimeout(() => setTimeout(resolve), 30));
  const key = (name: string) =>
    document.activeElement!.dispatchEvent(
      new KeyboardEvent("keydown", { key: name, bubbles: true }),
    );
  /** The item that has focus, or null. */
  const activeId = () => {
    const active = document.activeElement!;
    return active.localName === "hp-dropdown-menu-item" ? active.id : null;
  };

  // In a browser the records of a change reach the component in a microtask of the task that
  // made it, also between two listeners of a click. happy-dom delivers them in a later task,
  // so the tests that depend on the task hand them over themselves.
  const deliver = () => {
    const records = menu["_itemObserver"].takeRecords();
    if (records.length) menu["_onMutations"](records);
  };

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
    menu.open = true;
    await settle();
    late.querySelector("span").click();
    expect(selections.map((detail) => detail.value)).toEqual(["b"]);
  });

  it("does not activate a late item that is disabled", async () => {
    await mount();
    const late = createItem("b");
    late.setAttribute("disabled", "");
    content.append(late);
    menu.open = true;
    late.click();
    expect(selections).toEqual([]);
  });

  it("reaches an item that arrives while the menu is open with the keyboard", async () => {
    await mount();
    menu.open = true;
    const late = createItem("b");
    content.append(late);
    await settle();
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

  it("focuses the first item that arrives in an open, empty menu", async () => {
    await mount("");
    menu.open = true;
    const disabled = createItem("a");
    disabled.setAttribute("disabled", "");
    const late = createItem("b");
    content.append(disabled, late, createItem("c"));
    await settle();
    expect(activeId()).toBe(late.id);
    expect(late.hasAttribute("data-highlighted")).toBe(true);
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
    menu.open = true;
    removed.remove();
    removed.click();
    expect(selections).toEqual([]);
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
    // The panel keeps the keyboard, so Escape still works.
    expect(document.activeElement).toBe(content);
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
    await settle();
    menu.open = true;
    inner.open = true;

    (inner.querySelector("hp-dropdown-menu-item") as HTMLElement).click();
    expect(innerSelections).toEqual(["x"]);
    expect(selections).toEqual([]);

    // Not on one of its items, but still inside the nested menu.
    inner.open = true;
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
    menu.open = true;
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
      menu.open = true;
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
          deliver();
        });
      });
      click(item);
      expect(selections).toEqual([{ value: "c", label: "C", item }]);
    });
  });

  it("does not activate when a button inside the item stops the click", async () => {
    await mount(TWO_ITEMS);
    menu.open = true;
    const item = content.querySelector('[value="c"]')!;
    item.innerHTML = "<button>Delete</button> C";
    const button = item.querySelector("button")!;
    button.addEventListener("click", (e) => e.stopPropagation());
    button.click();
    expect(selections).toEqual([]);
  });

  describe("one hp-select per click", () => {
    const click = (item: HTMLElement) => {
      menu.open = true;
      item.click();
    };
    const values = () => selections.map((detail) => detail.value);

    it("however often the list changes", async () => {
      await mount(TWO_ITEMS);
      const first = content.querySelector('[value="a"]') as HTMLElement;
      const late = createItem("b");
      content.append(late);
      await settle();
      content.prepend(late);
      await settle();
      content.append(createItem("d"));
      menu.open = true;
      await settle();
      content.querySelector('[value="d"]')!.remove();
      menu.open = false;
      await settle();

      click(first);
      click(late);
      expect(values()).toEqual(["a", "b"]);
    });

    it("after the menu leaves the document and comes back", async () => {
      await mount(TWO_ITEMS);
      menu.remove();
      await settle();
      const wrapper = document.createElement("div");
      wrapper.append(menu);
      document.body.append(wrapper);
      await settle();
      const late = createItem("b");
      content.append(late);
      await settle();

      click(content.querySelector('[value="a"]') as HTMLElement);
      click(late);
      expect(values()).toEqual(["a", "b"]);
    });

    it("from the menu that an item moved to, and none from the one it left", async () => {
      await mount(TWO_ITEMS);
      const moved = content.querySelector('[value="c"]') as HTMLElement;
      const other = document.createElement("hp-dropdown-menu") as any;
      other.innerHTML = `<hp-dropdown-menu-trigger></hp-dropdown-menu-trigger><hp-dropdown-menu-content></hp-dropdown-menu-content>`;
      document.body.append(other);
      await settle();
      const otherSelections: any[] = [];
      other.addEventListener("hp-select", (e: CustomEvent) => otherSelections.push(e.detail.value));

      moved.remove();
      other.querySelector("hp-dropdown-menu-content").append(moved);
      await settle();
      other.open = true;
      moved.click();
      expect(otherSelections).toEqual(["c"]);
      expect(selections).toEqual([]);
    });

    it("and none from an item that was removed", async () => {
      await mount(TWO_ITEMS);
      const removed = content.querySelector('[value="a"]') as HTMLElement;
      removed.remove();
      await settle();
      click(removed);
      expect(selections).toEqual([]);
    });

    it("and none from an item that was removed while the menu was out of the document", async () => {
      await mount(TWO_ITEMS);
      const removed = content.querySelector('[value="c"]') as HTMLElement;
      menu.remove();
      removed.remove();
      await settle();
      document.body.append(menu);
      await settle();
      click(removed);
      expect(selections).toEqual([]);

      key("End");
      expect(activeId()).toBe(content.querySelector('[value="a"]')!.id);
      click(content.querySelector('[value="a"]') as HTMLElement);
      expect(values()).toEqual(["a"]);
    });

    it("from an item that its own click listener removes", async () => {
      await mount(TWO_ITEMS);
      const item = content.querySelector('[value="c"]') as HTMLElement;
      item.addEventListener("click", () => {
        item.remove();
        deliver();
      });
      click(item);
      expect(values()).toEqual(["c"]);
    });

    it("from the items of a nested menu, also the ones that arrive later", async () => {
      await mount(TWO_ITEMS);
      const inner = document.createElement("hp-dropdown-menu") as any;
      inner.innerHTML = `<hp-dropdown-menu-trigger></hp-dropdown-menu-trigger><hp-dropdown-menu-content></hp-dropdown-menu-content>`;
      const innerContent = inner.querySelector("hp-dropdown-menu-content");
      innerContent.append(createItem("x"));
      content.querySelector("hp-dropdown-menu-item")!.append(inner);
      await settle();
      innerContent.append(createItem("y"));
      await settle();
      const innerSelections: any[] = [];
      inner.addEventListener("hp-select", (e: CustomEvent) => innerSelections.push(e.detail.value));

      menu.open = true;
      for (const value of ["x", "y"]) {
        inner.open = true;
        innerContent.querySelector(`[value="${value}"]`).click();
      }
      expect(innerSelections).toEqual(["x", "y"]);
      expect(selections).toEqual([]);
      expect(menu.open).toBe(true);
    });
  });

  describe("data-highlighted", () => {
    const THREE_ITEMS = `<hp-dropdown-menu-item value="a">A</hp-dropdown-menu-item><hp-dropdown-menu-item value="b">B</hp-dropdown-menu-item><hp-dropdown-menu-item value="c">C</hp-dropdown-menu-item>`;
    const trigger = () => menu.querySelector("hp-dropdown-menu-trigger") as HTMLElement;
    const item = (value: string) => content.querySelector(`[value="${value}"]`) as HTMLElement;
    const highlighted = () => Array.from(menu.querySelectorAll("[data-highlighted]"));
    // Only the item that has focus has it.
    const expectHighlight = (value: string) => {
      expect(highlighted()).toEqual([item(value)]);
      expect(activeId()).toBe(item(value).id);
    };
    const open = () => {
      trigger().focus();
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
      expect(document.activeElement).toBe(content);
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

    it.each([
      ["the same value", "a"],
      ["another value", "p"],
    ])("does not scroll the page to a new item with %s in view", async (_, value) => {
      await mount(TWO_ITEMS);
      menu.open = true;
      const item = createItem(value);
      const focus = vi.spyOn(item, "focus");
      content.replaceChildren(item);
      await settle();
      expect(activeId()).toBe(item.id);
      expect(focus.mock.calls).toEqual([[{ preventScroll: true }]]);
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

    // happy-dom 20 keeps the answer of a query on the root until the new child has connected, so
    // the child does not find itself in the root, as it does in a browser. Any other change in
    // the root first, like the white space of the markup, drops that answer.
    const appendTo = (root: HTMLElement, part: HTMLElement) => root.append("\n", part);

    const mountOther = () => {
      other = document.createElement("hp-dropdown-menu");
      document.body.append(other);
    };

    const move = (part: HTMLElement) => {
      appendTo(other, part);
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
      appendTo(other, trigger);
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

    it("releases a content that moves to another root", () => {
      mountRootFirst();
      mountOther();
      menu.open = true;
      move(content);
      other.open = true;
      content.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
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
    const restores = ["click", "pointerdown"].map(retarget);
    restore = () => restores.forEach((undo) => undo());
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

  const pressOn = (target: HTMLElement) =>
    target.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, composed: true }));

  it("stays open on a press inside the content", () => {
    pressOn(text);
    expect(content.getAttribute("data-state")).toBe("open");
  });

  it("closes on a press outside it in the same shadow root", () => {
    pressOn(sibling);
    expect(content.getAttribute("data-state")).toBe("closed");
  });

  it("closes on a press in the page", () => {
    pressOn(inPage);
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

describe("focus and dismissal", () => {
  let menu: HeadlessDropdownMenu;
  let trigger: HTMLElement;
  let content: HTMLElement;
  let outside: HTMLButtonElement;
  let events: string[];

  const item = (value: string) => menu.querySelector<HTMLElement>(`[value="${value}"]`)!;
  const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
  const pressOn = (target: Element) =>
    target.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, composed: true }));
  const press = (key: string) =>
    document.activeElement!.dispatchEvent(
      new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
    );

  const ITEMS = `
    <hp-dropdown-menu-label>File</hp-dropdown-menu-label>
    <hp-dropdown-menu-item value="a">A</hp-dropdown-menu-item>
    <hp-dropdown-menu-item value="b">B</hp-dropdown-menu-item>`;

  function mount(items = ITEMS, attributes = "") {
    const host = document.createElement("div");
    host.innerHTML = `
      <div id="scroller" style="overflow: auto">
        <hp-dropdown-menu ${attributes}>
          <hp-dropdown-menu-trigger>Menu</hp-dropdown-menu-trigger>
          <hp-dropdown-menu-content>${items}</hp-dropdown-menu-content>
        </hp-dropdown-menu>
      </div>
      <button>Outside</button>`;
    menu = host.querySelector("hp-dropdown-menu")!;
    trigger = host.querySelector("hp-dropdown-menu-trigger")!;
    content = host.querySelector("hp-dropdown-menu-content")!;
    outside = host.querySelector("button:last-child")!;
    events = [];
    for (const type of ["hp-open", "hp-close", "hp-select", "hp-highlight"]) {
      host.addEventListener(type, (e) => {
        if (e.target === menu) events.push(type);
      });
    }
    document.body.replaceChildren(host);
  }

  beforeEach(() => mount());
  afterEach(() => document.body.replaceChildren());

  it("sets no aria-activedescendant", () => {
    menu.openMenu();
    press("ArrowDown");
    expect(document.querySelector("[aria-activedescendant]")).toBeNull();
  });

  it("reports the highlight before hp-open, and only the last item with openMenu('last')", () => {
    const values: string[] = [];
    menu.addEventListener("hp-highlight", (e) => values.push((e as CustomEvent).detail.value));
    menu.openMenu("last");
    expect(values).toEqual(["b"]);
    expect(events).toEqual(["hp-highlight", "hp-open"]);
  });

  it("reports nothing when a handler of hp-highlight closes the menu that opens", () => {
    menu.addEventListener("hp-highlight", () => menu.close(), { once: true });
    menu.openMenu();
    expect(menu.open).toBe(false);
    expect(content.getAttribute("data-state")).toBe("closed");
    expect(events).toEqual(["hp-highlight"]);
  });

  it("highlights and focuses the item under the pointer", () => {
    menu.openMenu();
    item("b").dispatchEvent(new MouseEvent("pointermove", { bubbles: true }));
    expect(document.activeElement).toBe(item("b"));
    expect(item("b").hasAttribute("data-highlighted")).toBe(true);
  });

  it("finds an item by the start of its text", () => {
    menu.openMenu();
    press("b");
    expect(document.activeElement).toBe(item("b"));
  });

  it("does not take focus from the page when it is open from the start", async () => {
    mount(ITEMS, "open");
    await nextFrame();
    expect(menu.open).toBe(true);
    expect(content.getAttribute("data-state")).toBe("open");
    expect(document.activeElement).toBe(document.body);

    // The trigger leads into it.
    trigger.focus();
    press("ArrowDown");
    expect(document.activeElement).toBe(item("a"));
  });

  describe("keyboard without a focused item", () => {
    it("focuses the panel when no item is enabled", () => {
      mount(`<hp-dropdown-menu-item value="a" disabled>A</hp-dropdown-menu-item>`);
      menu.openMenu();
      expect(document.activeElement).toBe(content);
      press("Escape");
      expect(menu.open).toBe(false);
      expect(document.activeElement).toBe(trigger);
    });

    it("moves into the items after a press on a label moved focus to the panel", () => {
      menu.openMenu();
      content.focus(); // what the browser does on that press
      expect(content.querySelector("[data-highlighted]")).toBeNull();
      press("ArrowDown");
      expect(document.activeElement).toBe(item("a"));
    });

    it("recovers when another focused element of the panel is removed", async () => {
      mount(`<button>Hint</button>${ITEMS}`);
      await nextFrame();
      menu.openMenu();
      const hint = content.querySelector("button")!;
      hint.focus();
      hint.remove();
      await vi.waitFor(() => expect(document.activeElement).toBe(item("a")));
    });

    it("moves into a content that replaces the open one", async () => {
      menu.openMenu();
      const next = document.createElement("hp-dropdown-menu-content");
      next.innerHTML = `<hp-dropdown-menu-item value="z">Z</hp-dropdown-menu-item>`;
      content.replaceWith(next);
      await vi.waitFor(() => expect(document.activeElement).toBe(item("z")));
      expect(menu.open).toBe(true);
    });

    it("keeps focus and the keyboard when the trigger is replaced", () => {
      menu.openMenu();
      const next = document.createElement("hp-dropdown-menu-trigger");
      trigger.replaceWith(next);
      expect(document.activeElement).toBe(item("a"));
      press("ArrowDown");
      press("Enter");
      expect(events.at(-1)).toBe("hp-close");
      expect(document.activeElement).toBe(next);
    });

    describe("on a focused item that is hidden", () => {
      // The browser then moves focus to the page, without an event that names another element.
      const hide = (element: HTMLElement) => {
        element.checkVisibility = () => false;
        element.blur();
      };
      const pressOnPage = (key: string) => {
        const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
        document.body.dispatchEvent(event);
        return event;
      };

      it.each([
        ["ArrowDown", "b"],
        ["Home", "b"],
        ["ArrowUp", "c"],
        ["End", "c"],
      ])("goes back into the menu with %s", (key, value) => {
        mount(`${ITEMS}<hp-dropdown-menu-item value="c">C</hp-dropdown-menu-item>`);
        menu.openMenu();
        hide(item("a"));
        expect(pressOnPage(key).defaultPrevented).toBe(true);
        expect(document.activeElement).toBe(item(value));
      });

      it("leaves the keys to the page when focus was never in the menu", () => {
        mount(ITEMS, "open");
        expect(pressOnPage("ArrowDown").defaultPrevented).toBe(false);
        expect(document.activeElement).toBe(document.body);
      });

      it("closes the innermost open menu alone with Escape", () => {
        mount(`
          <hp-dropdown-menu-item value="a">A
            <hp-dropdown-menu>
              <hp-dropdown-menu-trigger>Inner</hp-dropdown-menu-trigger>
              <hp-dropdown-menu-content>
                <hp-dropdown-menu-item value="x">X</hp-dropdown-menu-item>
              </hp-dropdown-menu-content>
            </hp-dropdown-menu>
          </hp-dropdown-menu-item>`);
        const inner = item("a").querySelector<HeadlessDropdownMenu>("hp-dropdown-menu")!;
        menu.openMenu();
        inner.openMenu();
        hide(item("x"));
        pressOnPage("Escape");
        expect(inner.open).toBe(false);
        expect(menu.open).toBe(true);
        expect(document.activeElement).toBe(inner.querySelector("hp-dropdown-menu-trigger"));
      });

      it("goes back into the innermost open menu", async () => {
        mount(`
          <hp-dropdown-menu-item value="a">A
            <hp-dropdown-menu>
              <hp-dropdown-menu-trigger>Inner</hp-dropdown-menu-trigger>
              <hp-dropdown-menu-content>
                <hp-dropdown-menu-item value="x">X</hp-dropdown-menu-item>
                <hp-dropdown-menu-item value="y">Y</hp-dropdown-menu-item>
              </hp-dropdown-menu-content>
            </hp-dropdown-menu>
          </hp-dropdown-menu-item>`);
        const inner = item("a").querySelector<HeadlessDropdownMenu>("hp-dropdown-menu")!;
        menu.openMenu();
        inner.openMenu();
        hide(item("x"));
        pressOnPage("ArrowDown");
        expect(document.activeElement).toBe(item("y"));
        expect(inner.open).toBe(true);
      });
    });

    describe("in a menu whose content arrives after it opened", () => {
      let late: HTMLElement;

      beforeEach(() => {
        late = content;
        late.remove();
        trigger.focus();
      });

      it.each([
        ["Enter", "a"],
        ["ArrowUp", "b"],
      ])("starts on the item that %s asked for", async (key, value) => {
        press(key);
        expect(menu.open).toBe(true);
        menu.append(late);
        await vi.waitFor(() => expect(document.activeElement).toBe(item(value)));
        expect(item(value).hasAttribute("data-highlighted")).toBe(true);
        press("Enter");
        expect(events).toContain("hp-select");
      });

      it("starts on the last item also when the items come later than the content", async () => {
        const items = [...late.children];
        late.replaceChildren();
        press("ArrowUp");
        menu.append(late);
        expect(document.activeElement).toBe(late);
        late.append(...items);
        await vi.waitFor(() => expect(document.activeElement).toBe(item("b")));
      });

      it("starts on the item of the last key pressed before the content arrived", async () => {
        press("Enter");
        press("ArrowUp");
        menu.append(late);
        await vi.waitFor(() => expect(document.activeElement).toBe(item("b")));
      });

      it("takes no focus that has left the trigger", () => {
        press("Enter");
        outside.focus();
        menu.append(late);
        expect(document.activeElement).toBe(outside);
      });

      it("forgets it when the menu closes", () => {
        press("Enter");
        menu.open = false;
        menu.append(late);
        expect(document.activeElement).toBe(trigger);
        press("ArrowUp");
        menu.close();
        press("Enter");
        expect(document.activeElement).toBe(item("a"));
      });
    });

    // CSS with a transition of `visibility` keeps the panel hidden in its first frames.
    it("tries again while the panel cannot take focus yet", async () => {
      const targets = [content, item("a"), item("b")];
      for (const target of targets) target.focus = () => {};
      trigger.focus();
      const start = performance.now();
      const clock = vi.spyOn(performance, "now").mockReturnValue(start);
      onTestFinished(() => void clock.mockRestore());
      menu.openMenu();
      expect(document.activeElement).toBe(trigger);
      // Longer than a common delay, whatever the refresh rate of the screen.
      clock.mockReturnValue(start + 300);
      await nextFrame();
      await nextFrame();
      for (const target of targets) delete (target as Partial<HTMLElement>).focus;
      await vi.waitFor(() => expect(document.activeElement).toBe(item("a")));
    });

    it("goes to the item of the last key pressed while the panel cannot take focus", async () => {
      const targets = [content, item("a"), item("b")];
      for (const target of targets) target.focus = () => {};
      trigger.focus();
      press("Enter");
      press("ArrowUp");
      for (const target of targets) delete (target as Partial<HTMLElement>).focus;
      await vi.waitFor(() => expect(document.activeElement).toBe(item("b")));
    });
  });

  describe("focus return", () => {
    it.each<[string, () => void]>([
      ["Escape", () => press("Escape")],
      ["Tab", () => press("Tab")],
      ["Enter on an item", () => press("Enter")],
      ["a click on an item", () => item("b").click()],
      ["close()", () => menu.close()],
      ["toggle()", () => menu.toggle()],
      ["open set to false", () => void (menu.open = false)],
    ])("goes to the trigger with %s, before hp-close", (_, close) => {
      menu.openMenu();
      let focused: Element | null = null;
      menu.addEventListener("hp-close", () => (focused = document.activeElement));
      close();
      expect(focused).toBe(trigger);
      expect(document.activeElement).toBe(trigger);
    });

    it("is on the trigger in hp-select, which comes before hp-close", () => {
      menu.openMenu();
      events = [];
      let focused: Element | null = null;
      menu.addEventListener("hp-select", () => (focused = document.activeElement));
      press("Enter");
      expect(focused).toBe(trigger);
      expect(events).toEqual(["hp-select", "hp-close"]);
    });

    it.each(["hp-select", "hp-close"])("leaves focus where a handler of %s puts it", (type) => {
      menu.addEventListener(type, () => outside.focus());
      menu.openMenu();
      press("Enter");
      expect(menu.open).toBe(false);
      expect(document.activeElement).toBe(outside);
      expect(events.filter((name) => name === "hp-close")).toHaveLength(1);
    });

    it("does not move focus that is elsewhere when open is set to false", () => {
      mount(ITEMS, "open");
      outside.focus();
      menu.open = false;
      expect(document.activeElement).toBe(outside);
    });
  });

  describe("outside dismissal", () => {
    it("closes on a press outside and leaves focus alone", () => {
      menu.openMenu();
      pressOn(outside);
      expect(menu.open).toBe(false);
      expect(events.at(-1)).toBe("hp-close");
      expect(document.activeElement).toBe(document.body);
    });

    it("stays open on a press on the trigger or on the panel", () => {
      menu.openMenu();
      pressOn(trigger);
      pressOn(content.querySelector("hp-dropdown-menu-label")!);
      expect(menu.open).toBe(true);
    });

    it("stays open after the click of a button outside that opens it", () => {
      outside.addEventListener("click", () => menu.openMenu());
      pressOn(outside);
      outside.click();
      expect(menu.open).toBe(true);
    });

    it("closes when focus moves out of the menu and does not take it back", () => {
      menu.openMenu();
      outside.focus();
      expect(menu.open).toBe(false);
      expect(document.activeElement).toBe(outside);
    });

    it("closes on Escape with focus outside the menu", () => {
      mount(ITEMS, "open");
      document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      expect(menu.open).toBe(false);
    });

    it("focuses the trigger with Escape only if the focus would be lost", () => {
      mount(ITEMS, "open");
      press("Escape");
      expect(document.activeElement, "nothing had it").toBe(trigger);
      menu.open = true;
      const field = document.createElement("input");
      document.body.append(field);
      field.focus();
      expect(menu.open, "the focus went out").toBe(false);
      mount(ITEMS, "open");
      outside.focus();
      press("Escape");
      expect(menu.open).toBe(false);
      expect(document.activeElement).toBe(outside);
    });

    it("stays open with an Escape that something inside used", () => {
      menu.openMenu();
      item("a").addEventListener("keydown", (event) => event.preventDefault());
      press("Escape");
      expect(menu.open).toBe(true);
    });

    it("closes with Escape on the trigger before it has a content", () => {
      content.remove();
      menu.openMenu();
      trigger.focus();
      press("Escape");
      expect(menu.open).toBe(false);
    });

    it("closes on a click outside that has no press", () => {
      menu.openMenu();
      outside.click();
      expect(menu.open).toBe(false);
      expect(events.filter((type) => type === "hp-close")).toHaveLength(1);
    });

    it("focuses the trigger when a click with no press closes it", () => {
      menu.openMenu();
      outside.click();
      expect(document.activeElement).toBe(trigger);
    });

    it.each<[string, () => void]>([
      ["moves the focus", () => outside.focus()],
      ["clicks an element outside", () => outside.click()],
    ])("sends hp-close after hp-select when a listener %s", (_, act) => {
      menu.openMenu();
      menu.addEventListener("hp-select", act, { capture: true });
      menu.addEventListener("hp-select", () => events.push("last listener"));
      events.length = 0;
      press("Enter");
      expect(events).toEqual(["last listener", "hp-select", "hp-close"]);
    });

    it.each([
      ["with a press", 1],
      ["with no press before the click", 0],
    ])("closes with a button outside that calls toggle(), %s", async (_, detail) => {
      outside.addEventListener("click", () => menu.toggle());
      const pressButton = async () => {
        if (detail) pressOn(outside);
        outside.dispatchEvent(new MouseEvent("click", { bubbles: true, composed: true, detail }));
        await new Promise((resolve) => setTimeout(resolve));
        return menu.open;
      };
      const states = [await pressButton(), await pressButton(), await pressButton()];
      expect(states).toEqual([true, false, true]);
      expect(events.filter((type) => /open|close/.test(type))).toEqual([
        "hp-open",
        "hp-close",
        "hp-open",
      ]);
    });

    it("opens with openMenu() in the click of the press that closed it", () => {
      menu.openMenu();
      outside.addEventListener("click", () => menu.openMenu());
      pressOn(outside);
      expect(menu.open).toBe(false);
      outside.click();
      expect(menu.open).toBe(true);
    });

    it("closes when it is disabled, and reports it once", async () => {
      menu.openMenu();
      menu.disabled = true;
      await nextFrame();
      expect(menu.open).toBe(false);
      expect(events.filter((type) => type === "hp-close")).toHaveLength(1);
      expect(document.activeElement).toBe(trigger);
    });
  });

  describe("scroll and resize", () => {
    it.each<[string, () => EventTarget, string]>([
      ["a scroll of the page", () => window, "scroll"],
      ["a scroll of a container", () => document.querySelector("#scroller")!, "scroll"],
      ["a resize of the window", () => window, "resize"],
    ])("closes on %s and returns focus without scrolling", async (_, target, type) => {
      menu.openMenu();
      // Until then, a scroll can come from the focus of the item.
      await nextFrame();
      await nextFrame();
      const focus = vi.spyOn(trigger, "focus");
      target().dispatchEvent(new Event(type));
      expect(menu.open).toBe(false);
      expect(document.activeElement).toBe(trigger);
      expect(focus.mock.calls).toEqual([[{ preventScroll: true }]]);
    });

    it("stays open on the scroll that brings the focused item into view", async () => {
      // Where no scroll of the panel can show them.
      for (const item of menu.querySelectorAll("hp-dropdown-menu-item")) {
        item.getBoundingClientRect = () => new DOMRect(0, 5000, 80, 20);
      }
      menu.openMenu();
      window.dispatchEvent(new Event("scroll"));
      expect(menu.open).toBe(true);

      await nextFrame();
      press("ArrowDown");
      window.dispatchEvent(new Event("scroll"));
      expect(menu.open).toBe(true);
    });
  });

  describe("nested menu", () => {
    let inner: HeadlessDropdownMenu;
    let innerTrigger: HTMLElement;

    beforeEach(() => {
      mount(`
        <hp-dropdown-menu-item value="a">A</hp-dropdown-menu-item>
        <hp-dropdown-menu-item value="b">B
          <hp-dropdown-menu>
            <hp-dropdown-menu-trigger>Inner</hp-dropdown-menu-trigger>
            <hp-dropdown-menu-content>
              <hp-dropdown-menu-item value="x">X</hp-dropdown-menu-item>
              <hp-dropdown-menu-item value="y">Y</hp-dropdown-menu-item>
            </hp-dropdown-menu-content>
          </hp-dropdown-menu>
        </hp-dropdown-menu-item>`);
      inner = item("b").querySelector("hp-dropdown-menu")!;
      innerTrigger = inner.querySelector("hp-dropdown-menu-trigger")!;
      menu.openMenu();
    });

    const selected = () => events.includes("hp-select");

    it.each<[string, () => void]>([
      ["its trigger is disabled", () => innerTrigger.setAttribute("disabled", "")],
      ["it is disabled", () => void (inner.disabled = true)],
    ])("does not activate the item around it when %s", (_, disable) => {
      // A disabled trigger takes no focus, but an element of the page in it can. The menu
      // leaves the keys of a button alone, so this is not one.
      innerTrigger.innerHTML = `<span tabindex="0">Inner</span>`;
      const focusable = innerTrigger.querySelector("span")!;
      disable();
      innerTrigger.click();
      // The CSS of a disabled trigger lets the pointer through to the menu.
      inner.click();
      focusable.focus();
      expect(document.activeElement).toBe(focusable);
      press("Enter");
      press(" ");
      expect(selected()).toBe(false);
      expect(inner.open).toBe(false);
      expect(menu.open).toBe(true);
    });

    it("opens with the keys of its trigger, which the menu around it does not get", () => {
      for (const [key, value] of [
        ["Enter", "x"],
        ["ArrowDown", "x"],
        ["ArrowUp", "y"],
      ]) {
        innerTrigger.focus();
        press(key);
        expect(document.activeElement, key).toBe(item(value));
        inner.close();
      }
      expect(selected()).toBe(false);
    });

    it("closes alone with Escape", () => {
      innerTrigger.click();
      press("Escape");
      expect(inner.open).toBe(false);
      expect(menu.open).toBe(true);
      expect(document.activeElement).toBe(innerTrigger);
      press("Escape");
      expect(menu.open).toBe(false);
    });

    it("stays open while the pointer crosses the menu around it", () => {
      innerTrigger.click();
      for (const target of [innerTrigger, item("b"), item("a")]) {
        target.dispatchEvent(new MouseEvent("pointermove", { bubbles: true }));
      }
      expect(inner.open).toBe(true);
      item("y").dispatchEvent(new MouseEvent("pointermove", { bubbles: true }));
      expect(document.activeElement).toBe(item("y"));
    });
  });
});
