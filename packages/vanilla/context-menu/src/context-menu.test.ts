import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import "./index.js";
import type { HeadlessContextMenu } from "./context-menu.js";

// A browser sends the keys to the focused element
function pressKey(key: string, init: KeyboardEventInit = {}) {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init });
  document.activeElement!.dispatchEvent(event);
  return event;
}

// The item that has focus, which is the one highlighted, or null
function focusedItem(from: DocumentOrShadowRoot = document) {
  const active = from.activeElement;
  return active?.matches("hp-context-menu-item[data-highlighted]") ? active : null;
}

const pressOutside = (target: Element = document.body) =>
  target.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, composed: true }));

// The tests of a press outside send only its start: the next test does not begin in the middle.
afterEach(() => void window.dispatchEvent(new Event("pointercancel")));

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

  it("items have tabindex=-1, also while the menu is open", () => {
    const tabIndexes = () =>
      [...root.querySelectorAll("hp-context-menu-item")].map((i) => i.getAttribute("tabindex"));
    expect(tabIndexes()).toEqual(["-1", "-1", "-1", "-1"]);
    root.openMenu();
    expect(tabIndexes()).toEqual(["-1", "-1", "-1", "-1"]);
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

  describe("in a shadow root", () => {
    let shadow: ShadowRoot;
    let content: HTMLElement;
    let text: HTMLElement;
    let sibling: HTMLButtonElement;
    let inPage: HTMLButtonElement;
    let restore: Array<() => void>;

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
      content = root.querySelector("hp-context-menu-content")!;
      text = root.querySelector("hp-context-menu-label")!;
      sibling = document.createElement("button");
      inPage = document.createElement("button");
      shadow.append(root, sibling);
      document.body.append(host, inPage);
      restore = [retarget("click"), retarget("pointerdown")];
      root.openMenu();
    });

    afterEach(() => {
      for (const stop of restore) stop();
      shadow.host.remove();
      inPage.remove();
    });

    it("stays open on a click inside the content", () => {
      text.click();
      expect(content.getAttribute("data-state")).toBe("open");
    });

    it("stays open on a press inside the content", () => {
      pressOutside(text);
      expect(content.getAttribute("data-state")).toBe("open");
    });

    it("activates the item that is clicked", () => {
      const selected: unknown[] = [];
      root.addEventListener("hp-select", (e) => selected.push((e as CustomEvent).detail.value));
      (root.querySelector('[value="copy"]') as HTMLElement).click();
      expect(selected).toEqual(["copy"]);
      expect(content.getAttribute("data-state")).toBe("closed");
    });

    it("closes on a press outside it in the same shadow root", () => {
      pressOutside(sibling);
      expect(content.getAttribute("data-state")).toBe("closed");
    });

    it("closes on a press in the page", () => {
      pressOutside(inPage);
      expect(content.getAttribute("data-state")).toBe("closed");
    });
  });

  it("stays open on a click on an element in the content that its click handler removes", () => {
    // A browser fixes the path of an event when it is dispatched. happy-dom builds
    // it when it is asked for, which is too late once a listener detached the target.
    function click(target: HTMLElement) {
      const event = new MouseEvent("click", { bubbles: true, composed: true });
      const path: EventTarget[] = [];
      for (let node: Node | null = target; node; node = node.parentNode) path.push(node);
      event.composedPath = () => path;
      target.dispatchEvent(event);
    }
    const content = root.querySelector("hp-context-menu-content")!;
    const button = document.createElement("button");
    button.addEventListener("click", () => button.remove());
    content.prepend(button);
    root.openMenu();
    click(button);
    expect(button.isConnected).toBe(false);
    expect(content.getAttribute("data-state")).toBe("open");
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
    pressKey("Enter");

    expect(detail).not.toBeNull();
    expect(detail.value).toBe("cut");
  });

  it("navigates with ArrowDown in menu", () => {
    root.openMenu("first");
    pressKey("ArrowDown");
    expect(focusedItem()?.getAttribute("value")).toBe("copy");
  });

  it("skips disabled items during navigation", () => {
    root.openMenu("first");
    // cut -> copy -> paste -> (skip delete) -> cut
    for (let i = 0; i < 3; i++) pressKey("ArrowDown");
    expect(focusedItem()?.getAttribute("value")).toBe("cut");
  });

  it("navigates to last item with End key", () => {
    root.openMenu("first");
    pressKey("End");
    // Last non-disabled item is "paste"
    expect(focusedItem()?.getAttribute("value")).toBe("paste");
  });

  it("navigates to first item with Home key", () => {
    root.openMenu("last");
    expect(focusedItem()?.getAttribute("value")).toBe("paste");
    pressKey("Home");
    expect(focusedItem()?.getAttribute("value")).toBe("cut");
  });

  // The keys are sent to the focused element, as a browser does.
  describe("keys sent to the focused element", () => {
    let trigger: HTMLElement;
    let content: HTMLElement;
    let button: HTMLButtonElement;
    let selected: string[];

    const press = pressKey;
    const itemOf = (value: string) => root.querySelector<HTMLElement>(`[value="${value}"]`)!;
    const activeValue = () => focusedItem()?.getAttribute("value");

    beforeEach(() => {
      trigger = root.querySelector<HTMLElement>("hp-context-menu-trigger")!;
      content = root.querySelector<HTMLElement>("hp-context-menu-content")!;
      button = document.createElement("button");
      trigger.append(button);
      selected = [];
      root.addEventListener("hp-select", (e) => selected.push((e as CustomEvent).detail.value));
      (document.activeElement as HTMLElement | null)?.blur();
    });

    const openers: [string, () => void, () => Element][] = [
      ["a right click, with focus on the page", () => rightClick(trigger), () => document.body],
      [
        "a right click, with focus in the trigger",
        () => {
          button.focus();
          rightClick(button);
        },
        () => button,
      ],
      [
        "Shift+F10",
        () => {
          button.focus();
          press("F10", { shiftKey: true });
        },
        () => button,
      ],
      [
        "the ContextMenu key",
        () => {
          button.focus();
          press("ContextMenu");
        },
        () => button,
      ],
      [
        "openMenu()",
        () => {
          button.focus();
          root.openMenu();
        },
        () => button,
      ],
      [
        "the open property",
        () => {
          button.focus();
          root.open = true;
        },
        () => button,
      ],
    ];

    for (const [name, open, focusBefore] of openers) {
      it(`moves the highlight and selects after ${name}`, () => {
        open();
        expect(root.open).toBe(true);
        expect(activeValue()).toBe("cut");

        press("ArrowDown");
        expect(activeValue()).toBe("copy");
        press("Enter");

        expect(selected).toEqual(["copy"]);
        expect(root.open).toBe(false);
        expect(document.activeElement).toBe(focusBefore());
      });
    }

    it("puts focus on the highlighted item, and names it nowhere else", () => {
      rightClick(trigger);

      expect(document.activeElement).toBe(itemOf("cut"));
      expect(itemOf("cut").hasAttribute("data-highlighted")).toBe(true);
      expect(content.hasAttribute("aria-activedescendant")).toBe(false);
    });

    it("does nothing with ArrowLeft and ArrowRight, and keeps them from the page", () => {
      rightClick(trigger);
      press("ArrowDown");

      for (const key of ["ArrowLeft", "ArrowRight"]) {
        expect(press(key).defaultPrevented).toBe(true);
        expect(activeValue()).toBe("copy");
      }
    });

    it("finds an item by the start of its text", () => {
      rightClick(trigger);
      press("p");
      expect(activeValue()).toBe("paste");
    });

    it("highlights the item under the pointer and reports it", () => {
      const highlights: string[] = [];
      root.addEventListener("hp-highlight", (e) =>
        highlights.push((e as CustomEvent).detail.value),
      );
      rightClick(trigger);
      itemOf("paste").dispatchEvent(new MouseEvent("pointermove", { bubbles: true }));

      expect(activeValue()).toBe("paste");
      expect(highlights).toEqual(["cut", "paste"]);
    });

    it("takes the keys while no item has focus", () => {
      for (const item of root.querySelectorAll<any>("hp-context-menu-item")) item.disabled = true;
      button.focus();
      rightClick(button);
      expect(content.getAttribute("tabindex")).toBe("-1");
      expect(document.activeElement).toBe(content);

      press("Escape");
      expect(root.open).toBe(false);
      expect(document.activeElement).toBe(button);
    });

    it("keeps the keys after a press on a label", () => {
      rightClick(trigger);
      // The browser focuses the nearest element around it that can take focus
      content.focus();
      expect(root.querySelector("[data-highlighted]")).toBe(null);

      press("ArrowDown");
      expect(activeValue()).toBe("cut");
    });

    it.each([
      ["ArrowDown", "cut"],
      ["Home", "cut"],
      ["ArrowUp", "paste"],
      ["End", "paste"],
    ])("takes focus back with %s when focus is nowhere", (name, value) => {
      rightClick(trigger);
      // What a browser does when the focused item is hidden
      (document.activeElement as HTMLElement).blur();

      expect(press(name).defaultPrevented).toBe(true);
      expect(activeValue()).toBe(value);
    });

    describe("a text field in the panel", () => {
      let field: HTMLInputElement;

      beforeEach(() => {
        field = document.createElement("input");
        content.prepend(field);
        button.focus();
        rightClick(button);
        field.focus();
      });

      it("keeps the characters, the caret keys and Enter", () => {
        for (const name of ["p", " ", "Home", "End", "ArrowLeft", "ArrowRight", "Enter"]) {
          expect(press(name).defaultPrevented, name).toBe(false);
          expect(document.activeElement, name).toBe(field);
        }
        expect(root.open).toBe(true);
        expect(selected).toEqual([]);
      });

      it("leaves ArrowDown and Escape to the menu", () => {
        press("ArrowDown");
        expect(activeValue()).toBe("cut");

        field.focus();
        press("Escape");
        expect(root.open).toBe(false);
        expect(document.activeElement).toBe(button);
      });

      it("keeps focus while the pointer moves over the items", () => {
        itemOf("paste").dispatchEvent(new MouseEvent("pointermove", { bubbles: true }));
        expect(document.activeElement).toBe(field);
        expect(root.querySelector("[data-highlighted]")).toBe(null);
      });
    });

    it("closes with Escape while focus is not in the menu", () => {
      rightClick(trigger);
      (document.activeElement as HTMLElement).blur();
      expect(root.open).toBe(true);
      press("Escape");
      expect(root.open).toBe(false);
    });

    it("moves the highlight again when openMenu() is called on an open menu", () => {
      root.openMenu();
      root.openMenu("last");
      expect(activeValue()).toBe("paste");
    });

    it("moves with ArrowDown, ArrowUp, Home and End", () => {
      rightClick(trigger);

      press("ArrowDown");
      expect(activeValue()).toBe("copy");
      press("ArrowUp");
      expect(activeValue()).toBe("cut");
      press("End");
      expect(activeValue()).toBe("paste");
      press("Home");
      expect(activeValue()).toBe("cut");
      expect(root.open).toBe(true);
      expect(selected).toEqual([]);
    });

    it("selects the highlighted item with Space", () => {
      rightClick(trigger);
      press("End");
      press(" ");

      expect(selected).toEqual(["paste"]);
      expect(root.open).toBe(false);
    });

    for (const key of ["Escape", "Tab"]) {
      it(`gives focus back when ${key} closes the menu`, () => {
        button.focus();
        rightClick(button);
        press(key);

        expect(root.open).toBe(false);
        expect(document.activeElement).toBe(button);
        expect(selected).toEqual([]);
      });
    }

    it("leaves no item in the tab order when Tab closes the menu", () => {
      rightClick(trigger);
      const tab = press("Tab");
      expect(tab.defaultPrevented).toBe(false);
      expect(root.querySelectorAll('hp-context-menu-item[tabindex="0"]').length).toBe(0);
    });

    // The browser takes focus from an element that gets hidden, and focus would be lost
    it("has no focus and no tab stop in the content by the time it is marked closed", () => {
      rightClick(trigger);
      const setAttribute = content.setAttribute.bind(content);
      let stopsWhenClosed = -1;
      let hadFocus = true;
      content.setAttribute = (name: string, value: string) => {
        if (name === "data-state" && value === "closed") {
          stopsWhenClosed = root.querySelectorAll('hp-context-menu-item[tabindex="0"]').length;
          hadFocus = content.contains(document.activeElement);
        }
        setAttribute(name, value);
      };

      press("Escape");
      expect(root.open).toBe(false);
      expect(stopsWhenClosed).toBe(0);
      expect(hadFocus).toBe(false);
    });

    it("does not select with the Enter or Space that is still held after opening from code", () => {
      button.focus();
      root.openMenu();

      for (const key of ["Enter", " "]) {
        expect(press(key, { repeat: true }).defaultPrevented).toBe(true);
      }
      expect(root.open).toBe(true);
      expect(selected).toEqual([]);

      press("Enter");
      expect(selected).toEqual(["cut"]);
    });

    it("keeps moving the highlight while an arrow key is held down", () => {
      rightClick(trigger);

      press("ArrowDown");
      press("ArrowDown", { repeat: true });
      expect(activeValue()).toBe("paste");
    });

    describe("inside a shadow root", () => {
      let host: HTMLElement;
      let shadow: ShadowRoot;

      const pressInShadow = (key: string, init: KeyboardEventInit = {}) =>
        shadow.activeElement!.dispatchEvent(
          // As every key of a browser, it leaves the shadow root.
          new KeyboardEvent("keydown", {
            key,
            bubbles: true,
            cancelable: true,
            composed: true,
            ...init,
          }),
        );

      beforeEach(() => {
        root.remove();
        root = createBasic();
        root.addEventListener("hp-select", (e) => selected.push((e as CustomEvent).detail.value));
        host = document.createElement("div");
        document.body.append(host);
        shadow = host.attachShadow({ mode: "open" });
        shadow.append(root);
        trigger = root.querySelector<HTMLElement>("hp-context-menu-trigger")!;
        content = root.querySelector<HTMLElement>("hp-context-menu-content")!;
        button = document.createElement("button");
        trigger.append(button);
      });

      afterEach(() => host.remove());

      it("puts focus on the first item and gives it back to the element that had it", () => {
        button.focus();
        pressInShadow("F10", { shiftKey: true });
        expect(root.open).toBe(true);
        expect(focusedItem(shadow)).toBe(itemOf("cut"));

        pressInShadow("Escape");
        expect(root.open).toBe(false);
        expect(shadow.activeElement).toBe(button);
      });

      it("gives focus back after an item is chosen", () => {
        button.focus();
        rightClick(button);
        pressInShadow("ArrowDown");
        pressInShadow("Enter");

        expect(selected).toEqual(["copy"]);
        expect(shadow.activeElement).toBe(button);
      });

      it("does not leave focus in the closed menu when nothing had it before", () => {
        rightClick(trigger);
        expect(focusedItem(shadow)).toBe(itemOf("cut"));

        pressInShadow("Escape");
        expect(shadow.activeElement).toBe(null);
      });
    });

    it("gives focus back when the menu is closed from code", () => {
      button.focus();
      root.openMenu();
      root.open = false;
      expect(document.activeElement).toBe(button);

      root.toggle();
      root.toggle();
      expect(document.activeElement).toBe(button);
    });

    it("keeps the keys after a second right click while the menu is open", () => {
      button.focus();
      rightClick(button);
      // A press on the trigger takes focus away from the menu
      button.focus();
      rightClick(button);
      expect(activeValue()).toBe("cut");

      press("ArrowDown");
      press("Enter");

      expect(selected).toEqual(["copy"]);
      expect(document.activeElement).toBe(button);
    });

    it("gives focus back after a second right click that left it in the menu", () => {
      button.focus();
      rightClick(button);
      rightClick(trigger);
      press("Enter");

      expect(document.activeElement).toBe(button);
    });

    describe("focus before the press that opens the menu", () => {
      let input: HTMLInputElement;
      let other: HTMLButtonElement;

      // What a browser does: the press moves focus, to the focusable element under the
      // pointer or to the page, and only then is `contextmenu` fired.
      function pressRightButton(target: HTMLElement, init: MouseEventInit = { button: 2 }) {
        target.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, ...init }));
        target.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, ...init }));
        if (target instanceof HTMLButtonElement) target.focus();
        else (document.activeElement as HTMLElement | null)?.blur();
        rightClick(target);
      }

      function clickOutside(target: HTMLElement) {
        pressOutside(target);
        if (target instanceof HTMLButtonElement) target.focus();
        else (document.activeElement as HTMLElement | null)?.blur();
        target.click();
      }

      beforeEach(() => {
        input = document.createElement("input");
        other = document.createElement("button");
        document.body.append(input, other);
      });

      afterEach(() => {
        input.remove();
        other.remove();
      });

      const closers: [string, () => void][] = [
        ["Escape", () => press("Escape")],
        ["Enter on an item", () => press("Enter")],
        ["a click on an item", () => root.querySelector<HTMLElement>("[value='copy']")!.click()],
      ];

      for (const [name, close] of closers) {
        it(`gets focus back after ${name}`, () => {
          input.focus();
          pressRightButton(trigger);
          expect(activeValue()).toBe("cut");
          close();

          expect(root.open).toBe(false);
          expect(document.activeElement).toBe(input);
        });
      }

      it("gets focus back after Control and a click, which opens the menu on macOS", () => {
        input.focus();
        pressRightButton(trigger, { button: 0, ctrlKey: true });
        press("Escape");

        expect(document.activeElement).toBe(input);
      });

      it("gets focus back when the press was on a focusable element of the trigger", () => {
        input.focus();
        pressRightButton(button);
        press("Escape");

        expect(document.activeElement).toBe(input);
      });

      it("leaves focus on the element that was pressed when nothing had it before", () => {
        pressRightButton(button);
        press("Escape");

        expect(document.activeElement).toBe(button);
      });

      it("is not scrolled to when it gets focus back", () => {
        input.focus();
        pressRightButton(trigger);
        const focus = vi.spyOn(input, "focus");
        press("Escape");

        expect(focus).toHaveBeenCalledWith({ preventScroll: true });
      });

      it("is on the page after a press there, but was back when hp-close was emitted", () => {
        let focused: Element | null = null;
        root.addEventListener("hp-close", () => (focused = document.activeElement));
        input.focus();
        pressRightButton(trigger);
        clickOutside(document.body);

        expect(root.open).toBe(false);
        expect(focused).toBe(input);
        expect(document.activeElement).toBe(document.body);
      });

      it("does not take focus from an element that gets it from code, and closes", () => {
        let closes = 0;
        root.addEventListener("hp-close", () => closes++);
        input.focus();
        pressRightButton(trigger);
        other.focus();

        expect(root.open).toBe(false);
        expect(closes).toBe(1);
        expect(document.activeElement).toBe(other);
      });

      it("does not take focus from an element clicked outside", () => {
        button.focus();
        pressRightButton(button);
        clickOutside(other);

        expect(root.open).toBe(false);
        expect(document.activeElement).toBe(other);
      });

      it("does not take focus from where a listener of hp-select put it", () => {
        root.addEventListener("hp-select", () => other.focus());
        input.focus();
        pressRightButton(trigger);
        press("Enter");

        expect(document.activeElement).toBe(other);
      });

      it("does not close the menu before hp-select when it gets focus back", () => {
        const events: string[] = [];
        for (const type of ["hp-open", "hp-select", "hp-close"]) {
          root.addEventListener(type, () => events.push(type));
        }
        input.focus();
        pressRightButton(trigger);
        press("Enter");

        expect(events).toEqual(["hp-open", "hp-select", "hp-close"]);
      });

      // A dialog opened there gives focus back to the element it finds focused.
      for (const event of ["hp-select", "hp-close"]) {
        it(`has focus again when ${event} is emitted`, () => {
          let focused: Element | null = null;
          root.addEventListener(event, () => (focused = document.activeElement));
          input.focus();
          pressRightButton(trigger);
          press("Enter");

          expect(focused).toBe(input);
        });
      }

      it("leaves focus on the page when the element was removed or disabled meanwhile", () => {
        input.focus();
        pressRightButton(trigger);
        input.remove();
        press("Escape");
        expect(document.activeElement).toBe(document.body);

        other.focus();
        pressRightButton(trigger);
        other.disabled = true;
        press("Escape");
        expect(content.contains(document.activeElement)).toBe(false);
      });

      describe("when `contextmenu` does not reach the menu", () => {
        // Opens the menu without a press, with focus on another element
        function expectFocusBackOnOther() {
          other.focus();
          rightClick(trigger);
          expect(root.open).toBe(true);
          press("Escape");
          expect(document.activeElement).toBe(other);
        }

        it("is forgotten after a press on a nested menu", () => {
          const nested = createBasic();
          trigger.append(nested);
          input.focus();
          pressRightButton(nested.querySelector<HTMLElement>("hp-context-menu-trigger")!);
          expect(nested.open).toBe(true);
          expect(root.open).toBe(false);
          press("Escape");
          expect(document.activeElement).toBe(input);

          expectFocusBackOnOther();
        });

        it("is forgotten after a listener of the page stops the event", () => {
          button.addEventListener("contextmenu", (e) => e.stopPropagation());
          input.focus();
          pressRightButton(button);
          expect(root.open).toBe(false);

          expectFocusBackOnOther();
        });

        const nextInputs: [string, () => void][] = [
          ["a key press", () => press("a")],
          [
            "a press elsewhere",
            () => document.body.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true })),
          ],
          ["a focus move", () => (other.focus(), other.blur())],
        ];
        for (const [name, next] of nextInputs) {
          it(`is forgotten after ${name}`, () => {
            input.focus();
            trigger.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, button: 2 }));
            input.blur();
            next();
            rightClick(trigger);
            press("Escape");

            expect(document.activeElement).toBe(document.body);
          });
        }
      });

      // Some platforms fire `contextmenu` after the release, and not always in its task
      for (const release of ["pointerup", "pointercancel"]) {
        it(`gets focus back when \`contextmenu\` comes in a later task than ${release}`, async () => {
          input.focus();
          trigger.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, button: 2 }));
          input.blur();
          trigger.dispatchEvent(new MouseEvent(release, { bubbles: true, button: 2 }));
          await new Promise((resolve) => setTimeout(resolve, 5));
          rightClick(trigger);
          press("Escape");

          expect(document.activeElement).toBe(input);
        });
      }

      // For example a "More" button in the trigger
      for (const [name, delay] of [
        ["at once", null],
        ["later", 5],
      ] as const) {
        it(`is the button whose left click opens the menu ${name}`, async () => {
          button.addEventListener("click", () => {
            if (delay === null) rightClick(button);
            else setTimeout(() => rightClick(button), delay);
          });
          input.focus();
          button.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, button: 0 }));
          button.focus();
          button.dispatchEvent(new MouseEvent("pointerup", { bubbles: true, button: 0 }));
          button.click();
          if (delay !== null) await new Promise((resolve) => setTimeout(resolve, delay + 5));
          expect(root.open).toBe(true);
          press("Escape");

          expect(document.activeElement).toBe(button);
        });
      }

      it("is where a listener of the press put it", () => {
        trigger.addEventListener("pointerdown", () => other.focus());
        input.focus();
        trigger.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, button: 2 }));
        rightClick(trigger);
        press("Escape");

        expect(document.activeElement).toBe(other);
      });

      it("gets focus back from the second of two menus", () => {
        const second = createBasic();
        document.body.append(second);
        const secondTrigger = second.querySelector<HTMLElement>("hp-context-menu-trigger")!;

        input.focus();
        pressRightButton(trigger);
        pressRightButton(secondTrigger);
        expect(root.open).toBe(false);
        expect(second.open).toBe(true);
        expect(second.contains(document.activeElement)).toBe(true);
        press("Escape");
        expect(document.activeElement).toBe(input);

        pressRightButton(trigger);
        press("Escape");
        expect(document.activeElement).toBe(input);
        second.remove();
      });
    });

    it("leaves focus where a listener of hp-close put it, when it was on the page before", () => {
      const other = document.createElement("button");
      document.body.append(other);
      root.addEventListener("hp-close", () => other.focus());
      rightClick(trigger);
      press("Enter");

      expect(document.activeElement).toBe(other);
      other.remove();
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
  const key = (name: string) => pressKey(name);
  const activeId = () => focusedItem()?.id ?? null;
  // A browser delivers the records in a microtask, before any other input. happy-dom
  // waits for a frame, so the tests that depend on it hand them over themselves.
  const deliver = () => {
    if (menu._listObserver.takeRecords().length) menu._onListChange();
  };

  function createItem(value: string, label = value.toUpperCase()) {
    const item = document.createElement("hp-context-menu-item") as any;
    item.setAttribute("value", value);
    item.textContent = label;
    return item;
  }

  const TWO_ITEMS = `<hp-context-menu-item value="a">A</hp-context-menu-item><hp-context-menu-item value="c">C</hp-context-menu-item>`;

  // Not in the document yet, so that a test can prepare it before it connects.
  function build(items = `<hp-context-menu-item value="a">A</hp-context-menu-item>`) {
    const el = document.createElement("hp-context-menu") as any;
    el.innerHTML = `
      <hp-context-menu-trigger>Open</hp-context-menu-trigger>
      <hp-context-menu-content>${items}</hp-context-menu-content>`;
    menu = el;
    content = el.querySelector("hp-context-menu-content");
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
    menu.open = true;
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

  it("does not activate an item while the menu is closed", async () => {
    await mount();
    (content.querySelector("hp-context-menu-item") as HTMLElement).click();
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
    expect(content.querySelectorAll('[tabindex="0"]').length).toBe(0);
  });

  it("skips a hidden item when the list is rendered again", async () => {
    await mount();
    menu.open = true;
    // happy-dom has no layout
    const hidden = createItem("b");
    hidden.checkVisibility = () => false;
    const shown = createItem("c");
    content.replaceChildren(hidden, shown);
    await settle();
    expect(activeId()).toBe(shown.id);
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
    // The keys still reach the menu
    expect(document.activeElement).toBe(content);
    key("Escape");
    expect(menu.open).toBe(false);
  });

  // Otherwise the browser scrolls the container for a `scroll-padding`, and the menu closes.
  it("scrolls no ancestor to the item that takes over from a removed one", async () => {
    await mount(TWO_ITEMS);
    menu.open = true;
    key("End");
    const focus = vi.spyOn(content.querySelector<HTMLElement>('[value="a"]')!, "focus");
    content.querySelector('[value="c"]')!.remove();
    await settle();
    expect(focus).toHaveBeenLastCalledWith({ preventScroll: true });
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
    inner.open = true;
    expect(menu.open).toBe(true);

    (inner.querySelector("hp-context-menu-item") as HTMLElement).click();
    expect(innerSelections).toEqual(["x"]);
    expect(selections).toEqual([]);

    // Not on one of its items, but still inside the nested menu.
    inner.open = true;
    (inner.querySelector("hp-context-menu-content") as HTMLElement).click();
    expect(selections).toEqual([]);
    expect(menu.open).toBe(true);
  });

  it("stays open while a menu nested in it opens, and gets focus back from it", async () => {
    await mount();
    const inner = document.createElement("hp-context-menu") as any;
    inner.innerHTML = `
      <hp-context-menu-trigger>Inner</hp-context-menu-trigger>
      <hp-context-menu-content><hp-context-menu-item value="x">X</hp-context-menu-item></hp-context-menu-content>`;
    content.append(inner);
    menu.open = true;
    inner
      .querySelector("hp-context-menu-trigger")
      .dispatchEvent(new MouseEvent("contextmenu", { bubbles: true }));
    expect(inner.open).toBe(true);
    expect(menu.open).toBe(true);
    expect(focusedItem()?.getAttribute("value")).toBe("x");

    key("Escape");
    expect(inner.open).toBe(false);
    expect(menu.open).toBe(true);
    expect(focusedItem()?.getAttribute("value")).toBe("a");
  });

  describe("with a menu nested in the content open", () => {
    let inner: any;
    let innerContent: HTMLElement;

    beforeEach(async () => {
      await mount(TWO_ITEMS);
      inner = document.createElement("hp-context-menu");
      inner.innerHTML = `
        <hp-context-menu-trigger>Inner</hp-context-menu-trigger>
        <hp-context-menu-content>
          <hp-context-menu-item value="x">X</hp-context-menu-item>
          <hp-context-menu-item value="y">Y</hp-context-menu-item>
        </hp-context-menu-content>`;
      content.append(inner);
      await settle();
      innerContent = inner.querySelector("hp-context-menu-content");
      menu.open = true;
      inner.open = true;
      expect(focusedItem()?.getAttribute("value")).toBe("x");
    });

    it("leaves focus to that menu when its focused item is removed", async () => {
      focusedItem()!.remove();
      deliver(); // in a browser the outer menu gets the records first
      await settle();
      expect(menu.open).toBe(true);
      expect(focusedItem()?.getAttribute("value")).toBe("y");
      key("Enter");
      expect(selections).toEqual([]);
    });

    it("leaves focus to that menu when a key gives it back", () => {
      (document.activeElement as HTMLElement).blur();
      key("End");
      expect(focusedItem()?.getAttribute("value")).toBe("y");
    });

    it("takes focus again when that menu is removed", async () => {
      inner.remove();
      await settle();
      expect(focusedItem()?.getAttribute("value")).toBe("a");
    });

    it("leaves focus to an open menu of another kind", () => {
      const other = document.createElement("div");
      other.setAttribute("role", "menu");
      other.setAttribute("data-state", "open");
      inner.open = false;
      innerContent.replaceWith(other);
      (document.activeElement as HTMLElement).blur();
      key("End");
      expect(focusedItem()).toBe(null);
    });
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
      if (when === "after") listen(item);
      menu.open = true;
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
          // A browser delivers the records between two listeners of a click.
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

  describe("one activation per click", () => {
    const click = (target: Element) => (target as HTMLElement).click();
    const values = () => selections.map((detail) => detail.value);

    // Opens the menu, clicks the item and closes the menu if the click did not.
    function choose(item: Element) {
      menu.open = true;
      click(item);
      menu.open = false;
    }

    it("on each item, however often the list changes", async () => {
      await mount(TWO_ITEMS);
      const first = content.querySelector('[value="a"]')!;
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

      choose(first);
      choose(late);
      expect(values()).toEqual(["a", "b"]);
    });

    it("after the menu leaves the document and comes back", async () => {
      await mount(TWO_ITEMS);
      menu.remove();
      await settle();
      const wrapper = document.createElement("div");
      wrapper.append(menu);
      document.body.append(wrapper);
      const late = createItem("b");
      content.append(late);
      await settle();

      choose(content.querySelector('[value="a"]')!);
      choose(late);
      expect(values()).toEqual(["a", "b"]);
    });

    it("on an item that moves to another menu, which then owns it", async () => {
      await mount(TWO_ITEMS);
      const moved = content.querySelector('[value="c"]') as HTMLElement;
      const other = document.createElement("hp-context-menu") as any;
      other.innerHTML = `<hp-context-menu-trigger></hp-context-menu-trigger><hp-context-menu-content></hp-context-menu-content>`;
      document.body.append(other);
      const otherSelections: any[] = [];
      other.addEventListener("hp-select", (e: CustomEvent) => otherSelections.push(e.detail.value));

      other.querySelector("hp-context-menu-content").append(moved);
      await settle();
      other.open = true;
      moved.click();
      expect(otherSelections).toEqual(["c"]);
      expect(selections).toEqual([]);
    });

    it("and none on an item that was removed", async () => {
      await mount(TWO_ITEMS);
      const removed = content.querySelector('[value="c"]')!;
      menu.open = true;
      removed.remove();
      await settle();
      click(removed);
      expect(values()).toEqual([]);
      expect(menu.open).toBe(true);
    });

    it("on an item that a listener of the page removes during the click", async () => {
      await mount(TWO_ITEMS);
      const item = content.querySelector('[value="c"]')!;
      item.addEventListener("click", () => {
        item.remove();
        deliver();
      });
      menu.open = true;
      click(item);
      click(item);
      expect(values()).toEqual(["c"]);
    });

    it("on the items of a nested menu", async () => {
      await mount(TWO_ITEMS);
      const inner = document.createElement("hp-context-menu") as any;
      inner.innerHTML = `<hp-context-menu-trigger></hp-context-menu-trigger><hp-context-menu-content></hp-context-menu-content>`;
      const innerItem = createItem("x");
      inner.querySelector("hp-context-menu-content").append(innerItem);
      content.querySelector("hp-context-menu-item")!.append(inner);
      const innerSelections: any[] = [];
      inner.addEventListener("hp-select", (e: CustomEvent) => innerSelections.push(e.detail.value));
      await settle();
      inner.querySelector("hp-context-menu-content").append(createItem("y"));
      await settle();

      menu.open = true;
      inner.open = true;
      innerItem.click();
      expect(innerSelections).toEqual(["x"]);
      expect(selections).toEqual([]);
    });
  });

  describe("data-highlighted", () => {
    const THREE_ITEMS = `<hp-context-menu-item value="a">A</hp-context-menu-item><hp-context-menu-item value="b">B</hp-context-menu-item><hp-context-menu-item value="c">C</hp-context-menu-item>`;
    const trigger = () => menu.querySelector("hp-context-menu-trigger") as HTMLElement;
    const item = (value: string) => content.querySelector(`[value="${value}"]`) as HTMLElement;
    const highlighted = () => Array.from(menu.querySelectorAll("[data-highlighted]"));
    // Only the focused item has it.
    const expectHighlight = (value: string) => {
      expect(highlighted()).toEqual([item(value)]);
      expect(activeId()).toBe(item(value).id);
    };
    const open = () => {
      trigger().dispatchEvent(new MouseEvent("contextmenu", { bubbles: true }));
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

    it("is on the item that is highlighted when Shift+F10 opens the menu", async () => {
      await mount(THREE_ITEMS);
      trigger().dispatchEvent(
        new KeyboardEvent("keydown", { key: "F10", shiftKey: true, bubbles: true }),
      );
      expectHighlight("a");
    });

    it("starts on the last item with openMenu('last')", async () => {
      await mount(THREE_ITEMS);
      menu.openMenu("last");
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
        `<hp-context-menu-item value="a">A</hp-context-menu-item><hp-context-menu-item value="b" disabled>B</hp-context-menu-item><hp-context-menu-item value="c">C</hp-context-menu-item>`,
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
      menu
        .querySelector("hp-context-menu-trigger")
        .dispatchEvent(new MouseEvent("contextmenu", { bubbles: true }));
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
        // On open, and once for the change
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
        // On open, and once for the change
        expect(calls).toBe(2);
        expect(activeId()).toBe(content.querySelector("hp-context-menu-item")!.id);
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
      content.innerHTML = `<hp-context-menu-item value="x">X</hp-context-menu-item>${TWO_ITEMS}`;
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
  const rightClick = (target: Element) =>
    target.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));

  function createItem(value: string) {
    const item = document.createElement("hp-context-menu-item");
    item.setAttribute("value", value);
    item.textContent = value.toUpperCase();
    return item;
  }

  // The order of the parser when the definitions are loaded before the markup:
  // the root connects with no children, then each element connects before its own children.
  function mountRootFirst() {
    menu = document.createElement("hp-context-menu");
    trigger = document.createElement("hp-context-menu-trigger");
    content = document.createElement("hp-context-menu-content");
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
    expect(trigger.getAttribute("data-state")).toBe("closed");
    expect(content.getAttribute("role")).toBe("menu");
    expect(content.getAttribute("data-state")).toBe("closed");
    expect(content.getAttribute("aria-hidden")).toBe("true");
  });

  it("opens on a right-click on the trigger", () => {
    mountRootFirst();
    rightClick(trigger);
    expect(menu.open).toBe(true);
    expect(content.getAttribute("data-state")).toBe("open");
  });

  it("opens with Shift+F10 on the trigger", () => {
    mountRootFirst();
    trigger.dispatchEvent(
      new KeyboardEvent("keydown", { key: "F10", shiftKey: true, bubbles: true }),
    );
    expect(menu.open).toBe(true);
  });

  it("handles the keys of the content", () => {
    mountRootFirst();
    menu.open = true;
    pressKey("Tab");
    expect(menu.open).toBe(false);
  });

  it("opens once per right-click after a later frame and after the root connects again", async () => {
    mountRootFirst();
    await nextFrame();
    menu.remove();
    document.body.append(menu);
    rightClick(trigger);
    expect(menu.open).toBe(true);
    expect(opens).toBe(1);
  });

  it("follows a trigger that replaces the first one", () => {
    mountRootFirst();
    const next = document.createElement("hp-context-menu-trigger");
    trigger.replaceWith(next);
    expect(next.getAttribute("data-state")).toBe("closed");
    rightClick(trigger);
    expect(menu.open).toBe(false);
    rightClick(next);
    expect(menu.open).toBe(true);
  });

  it("handles the keys of a content that replaces the first one", () => {
    mountRootFirst();
    const next = document.createElement("hp-context-menu-content");
    content.replaceWith(next);
    next.append(createItem("c"));
    rightClick(trigger);
    content.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
    expect(menu.open).toBe(true);
    next.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
    expect(menu.open).toBe(false);
  });

  it("reports no highlight when the trigger of an open menu is removed", () => {
    mountRootFirst();
    menu.open = true;
    let highlights = 0;
    menu.addEventListener("hp-highlight", () => highlights++);
    trigger.remove();
    expect(highlights).toBe(0);
    expect(menu.open).toBe(true);
  });

  describe("parts that move to another root", () => {
    let other: any;

    // happy-dom 20 keeps the answer of a query on the root until the new child has connected, so
    // the child does not find itself in the root, as it does in a browser. Any other change in
    // the root first, like the white space of the markup, drops that answer.
    const appendTo = (root: HTMLElement, part: HTMLElement) => root.append("\n", part);

    const mountOther = () => {
      other = document.createElement("hp-context-menu");
      document.body.append(other);
    };

    const move = (part: HTMLElement) => {
      appendTo(other, part);
    };

    it("releases a trigger that moves to another root", () => {
      mountRootFirst();
      mountOther();
      move(trigger);
      rightClick(trigger);
      expect(other.open).toBe(true);
      expect(menu.open).toBe(false);
      expect(opens).toBe(0);
    });

    it("releases a trigger that leaves a root that is out of the document", () => {
      mountRootFirst();
      mountOther();
      menu.remove();
      appendTo(other, trigger);
      rightClick(trigger);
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

    // The first menu is opened again without a content, because opening the other one closes it.
    it("releases a content that moves to another root", () => {
      mountRootFirst();
      mountOther();
      menu.open = true;
      move(content);
      expect(menu.open).toBe(true);
      other.open = true;
      menu.open = true;
      content.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      expect(other.open).toBe(false);
      expect(menu.open).toBe(true);
    });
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

describe("dismissal and position", () => {
  let menu: any;
  let scroller: HTMLElement;
  let input: HTMLInputElement;
  let events: string[];

  const trigger = () => menu.querySelector("hp-context-menu-trigger") as HTMLElement;
  const content = () => menu.querySelector("hp-context-menu-content") as HTMLElement;
  const rightClick = (x: number, y: number) =>
    trigger().dispatchEvent(
      new MouseEvent("contextmenu", { bubbles: true, clientX: x, clientY: y }),
    );

  beforeEach(() => {
    document.body.innerHTML = `
      <input />
      <div style="overflow: auto">
        <hp-context-menu>
          <hp-context-menu-trigger>Open</hp-context-menu-trigger>
          <hp-context-menu-content>
            <hp-context-menu-item value="a">A</hp-context-menu-item>
          </hp-context-menu-content>
        </hp-context-menu>
      </div>`;
    menu = document.querySelector("hp-context-menu");
    scroller = document.querySelector("div")!;
    input = document.querySelector("input")!;
    menu.remove();
    scroller.append(menu);
    events = [];
    for (const type of ["hp-open", "hp-close", "hp-select"]) {
      menu.addEventListener(type, () => events.push(type));
    }
    // happy-dom has no layout: the panel is where its inline styles put it in the scroller
    content().getBoundingClientRect = () => {
      const { x, y } = scroller.getBoundingClientRect();
      const { style, offsetWidth, offsetHeight } = content();
      const [left, top] = [parseFloat(style.left) || 0, parseFloat(style.top) || 0];
      return new DOMRect(x + left, y + top, offsetWidth, offsetHeight);
    };
    input.focus();
    rightClick(120, 80);
    expect(menu.open).toBe(true);
  });

  afterEach(() => {
    // happy-dom keeps the listeners of a menu that is removed while it is open
    menu.close();
    document.body.replaceChildren();
  });

  it.each([
    ["a scroll of the page", () => window.dispatchEvent(new Event("scroll"))],
    ["a scroll of a container of the trigger", () => scroller.dispatchEvent(new Event("scroll"))],
    ["a resize", () => window.dispatchEvent(new Event("resize"))],
  ])("closes on %s and gives focus back", (_name, act) => {
    act();
    expect(events).toEqual(["hp-open", "hp-close"]);
    expect(document.activeElement).toBe(input);
    act();
    expect(events).toEqual(["hp-open", "hp-close"]);
  });

  it("closes when a container between it and its trigger scrolls", () => {
    const inner = document.createElement("div");
    inner.style.overflow = "auto";
    trigger().replaceWith(inner);
    inner.append(document.createElement("hp-context-menu-trigger"));
    rightClick(120, 80);
    events.length = 0;
    inner.dispatchEvent(new Event("scroll"));
    expect(menu.open).toBe(false);
    expect(events).toEqual(["hp-close"]);
  });

  it.each<[string, (outside: HTMLElement) => void]>([
    ["moves the focus", (outside) => outside.focus()],
    ["clicks an element outside", (outside) => outside.click()],
  ])("sends hp-close after hp-select when a listener %s", (_name, act) => {
    const button = document.createElement("button");
    document.body.append(button);
    menu.addEventListener("hp-select", () => act(button), { capture: true });
    menu.addEventListener("hp-select", () => events.push("last listener"));
    pressKey("Enter");
    expect(events).toEqual(["hp-open", "hp-select", "last listener", "hp-close"]);
  });

  it("gives focus back when a listener of hp-select focuses a field and removes it", () => {
    menu.addEventListener("hp-select", () => {
      const field = document.createElement("textarea");
      document.body.append(field);
      field.focus();
      field.remove();
    });
    pressKey("Enter");
    expect(menu.open).toBe(false);
    expect(document.activeElement).toBe(input);
  });

  it("stays open when the panel itself scrolls", () => {
    content().dispatchEvent(new Event("scroll"));
    expect(menu.open).toBe(true);
  });

  it("closes on the press outside, before the click, and selects nothing", () => {
    pressOutside();
    expect(menu.open).toBe(false);
    document.body.click();
    expect(events).toEqual(["hp-open", "hp-close"]);
  });

  it("closes on a click outside that has no press", () => {
    document.body.click();
    expect(events).toEqual(["hp-open", "hp-close"]);
  });

  it("stays open on a click on the trigger that has no press", () => {
    trigger().click();
    expect(menu.open).toBe(true);
  });

  it.each([
    ["with a press", 1],
    ["with no press before the click", 0],
  ])("closes with a button outside that calls toggle(), %s", async (_, detail) => {
    const button = document.createElement("button");
    document.body.append(button);
    button.addEventListener("click", () => menu.toggle());
    const pressButton = async () => {
      if (detail) pressOutside(button);
      button.dispatchEvent(new MouseEvent("click", { bubbles: true, composed: true, detail }));
      await new Promise((resolve) => setTimeout(resolve));
      return menu.open;
    };
    expect([await pressButton(), await pressButton(), await pressButton()]).toEqual([
      false,
      true,
      false,
    ]);
    expect(events).toEqual(["hp-open", "hp-close", "hp-open", "hp-close"]);
  });

  it("opens with openMenu() in the click of the press that closed it", () => {
    pressOutside();
    document.body.addEventListener("click", () => menu.openMenu(), { once: true });
    document.body.click();
    expect(menu.open).toBe(true);
  });

  it("closes when it is disabled, and gives focus back", async () => {
    menu.disabled = true;
    await new Promise(requestAnimationFrame);
    expect(events).toEqual(["hp-open", "hp-close"]);
    expect(document.activeElement).toBe(input);
  });

  it("stays open with an Escape that something inside used", () => {
    const item = content().querySelector("hp-context-menu-item")!;
    item.addEventListener("keydown", (event) => event.preventDefault());
    pressKey("Escape");
    expect(menu.open).toBe(true);
  });

  it("closes with Escape and leaves focus in a field of the trigger", () => {
    const field = document.createElement("input");
    trigger().append(field);
    field.focus();
    expect(menu.open).toBe(true);
    pressKey("Escape");
    expect(menu.open).toBe(false);
    expect(document.activeElement).toBe(field);
  });

  it("closes a menu that is open inside it, and each one reports it once", () => {
    const inner = menu.cloneNode(true) as any;
    inner.removeAttribute("open");
    content().append(inner);
    inner.openMenu();
    expect([menu.open, inner.open]).toEqual([true, true]);
    const closed: EventTarget[] = [];
    menu.addEventListener("hp-close", (event: Event) => closed.push(event.target!));
    menu.close();
    expect(closed).toEqual([inner, menu]);
    expect(inner.open).toBe(false);
  });

  it("stays open on a press on the trigger", () => {
    pressOutside(trigger());
    expect(menu.open).toBe(true);
  });

  it("puts the panel at the pointer, also on a second right click", async () => {
    const position = () => [content().style.left, content().style.top];
    expect(position()).toEqual(["120px", "80px"]);
    rightClick(30, 40);
    await new Promise((resolve) => setTimeout(resolve, 40));
    expect(position()).toEqual(["30px", "40px"]);
    expect(events).toEqual(["hp-open"]);
  });

  // Outside it, focus on an item would scroll the container, and that closes the menu
  it("keeps the panel inside a scroll container, and limits its height", () => {
    menu.close();
    scroller.getBoundingClientRect = () => new DOMRect(100, 50, 400, 200);
    Object.defineProperties(scroller, {
      offsetWidth: { value: 400 },
      offsetHeight: { value: 200 },
      clientWidth: { value: 400 },
      clientHeight: { value: 200 },
    });
    const limit = () => parseFloat(content().style.maxHeight) || Infinity;
    Object.defineProperties(content(), {
      offsetWidth: { value: 150 },
      offsetHeight: { get: () => Math.min(500, limit()) },
      offsetParent: { value: scroller },
    });
    rightClick(450, 240);

    expect(content().style.maxHeight).toBe("200px");
    // From the corner of the container: the panel opens to the left of the pointer
    expect([content().style.left, content().style.top]).toEqual(["200px", "0px"]);
  });

  it("closes when a menu nested in its trigger opens", () => {
    const inner = document.createElement("hp-context-menu") as any;
    inner.innerHTML = `
      <hp-context-menu-trigger>Inner</hp-context-menu-trigger>
      <hp-context-menu-content><hp-context-menu-item value="x">X</hp-context-menu-item></hp-context-menu-content>`;
    trigger().append(inner);
    inner
      .querySelector("hp-context-menu-trigger")
      .dispatchEvent(new MouseEvent("contextmenu", { bubbles: true }));

    expect(menu.open).toBe(false);
    expect(inner.open).toBe(true);
    pressKey("Escape");
    expect(document.activeElement).toBe(input);
  });

  it.each(["hp-highlight", "hp-open"])(
    "emits hp-open and then hp-close when a listener of %s closes the menu",
    (type) => {
      menu.close();
      events.length = 0;
      menu.addEventListener(type, () => menu.close(), { once: true });
      rightClick(10, 10);
      expect(menu.open).toBe(false);
      expect(events).toEqual(["hp-open", "hp-close"]);
      expect(document.activeElement).toBe(input);
    },
  );

  it("leaves focus alone when a closed menu synchronizes", () => {
    menu.close();
    const field = document.createElement("input");
    content().append(field);
    field.focus();
    menu.open = false;
    expect(document.activeElement).toBe(field);
  });

  it("closes a menu that is open when another one opens from code", () => {
    const second = menu.cloneNode(true) as any;
    second.removeAttribute("open");
    document.body.append(second);
    second.openMenu();
    expect(menu.open).toBe(false);
    expect(second.open).toBe(true);
    second.close();
    expect(document.activeElement).toBe(input);
  });

  it("is open again after it moves in the document, without a second hp-open", () => {
    menu.remove();
    document.body.append(menu);
    expect(menu.open).toBe(true);
    expect(content().getAttribute("data-state")).toBe("open");
    pressKey("Escape");
    expect(events).toEqual(["hp-open", "hp-close"]);
    expect(document.activeElement).toBe(input);
  });
});
