import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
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
      restore = [retarget("click"), retarget("contextmenu")];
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

    it("stays open on a right-click inside the content", () => {
      text.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, composed: true }));
      expect(content.getAttribute("data-state")).toBe("open");
    });

    it("activates the item that is clicked", () => {
      const selected: unknown[] = [];
      root.addEventListener("hp-select", (e) => selected.push((e as CustomEvent).detail.value));
      (root.querySelector('[value="copy"]') as HTMLElement).click();
      expect(selected).toEqual(["copy"]);
      expect(content.getAttribute("data-state")).toBe("closed");
    });

    it.each(["click", "contextmenu"])(
      "closes on a %s outside it in the same shadow root",
      (type) => {
        sibling.dispatchEvent(new MouseEvent(type, { bubbles: true, composed: true }));
        expect(content.getAttribute("data-state")).toBe("closed");
      },
    );

    it.each(["click", "contextmenu"])("closes on a %s in the page", (type) => {
      inPage.dispatchEvent(new MouseEvent(type, { bubbles: true, composed: true }));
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

  // The keys are sent to the focused element, as a browser does.
  describe("keys sent to the focused element", () => {
    let trigger: HTMLElement;
    let content: HTMLElement;
    let button: HTMLButtonElement;
    let selected: string[];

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
      const id = content.getAttribute("aria-activedescendant");
      return id ? root.querySelector(`#${id}`)?.getAttribute("value") : null;
    }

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

    it("puts focus on the content, which names the highlighted item", () => {
      rightClick(trigger);

      expect(content.getAttribute("tabindex")).toBe("-1");
      expect(document.activeElement).toBe(content);
      expect(content.getAttribute("aria-activedescendant")).toBe(
        root.querySelector("[value='cut']")!.id,
      );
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
      expect(root.querySelectorAll('hp-context-menu-item[tabindex="0"]').length).toBe(1);

      const tab = press("Tab");
      expect(tab.defaultPrevented).toBe(false);
      expect(root.querySelectorAll('hp-context-menu-item[tabindex="0"]').length).toBe(0);
    });

    // Written later, in a panel that is closed already, the tabindex of a focused
    // item makes the browser take focus from it.
    it("takes the items out of the tab order before the content is marked closed", () => {
      rightClick(trigger);
      const content = root.querySelector("hp-context-menu-content")!;
      const setAttribute = content.setAttribute.bind(content);
      let stopsWhenClosed = -1;
      content.setAttribute = (name: string, value: string) => {
        if (name === "data-state" && value === "closed") {
          stopsWhenClosed = root.querySelectorAll('hp-context-menu-item[tabindex="0"]').length;
        }
        setAttribute(name, value);
      };

      press("Escape");
      expect(root.open).toBe(false);
      expect(stopsWhenClosed).toBe(0);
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
          new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init }),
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

      it("puts focus on the content and gives it back to the element that had it", () => {
        button.focus();
        pressInShadow("F10", { shiftKey: true });
        expect(root.open).toBe(true);
        expect(shadow.activeElement).toBe(content);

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

      it("does not leave focus on the closed content when nothing had it before", () => {
        rightClick(trigger);
        expect(shadow.activeElement).toBe(content);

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
      // A press on the trigger takes focus away from the content
      button.focus();
      rightClick(button);
      expect(document.activeElement).toBe(content);

      press("ArrowDown");
      press("Enter");

      expect(selected).toEqual(["copy"]);
      expect(document.activeElement).toBe(button);
    });

    it("gives focus back after a second right click that left it on the content", () => {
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
        ["a click on the page", () => clickOutside(document.body)],
      ];

      for (const [name, close] of closers) {
        it(`gets focus back after ${name}`, () => {
          input.focus();
          pressRightButton(trigger);
          expect(document.activeElement).toBe(content);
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
      const other = document.createElement("hp-context-menu") as any;
      other.innerHTML = `<hp-context-menu-trigger></hp-context-menu-trigger><hp-context-menu-content></hp-context-menu-content>`;
      document.body.append(other);
      await settle();
      const otherSelections: any[] = [];
      other.addEventListener("hp-select", (e: CustomEvent) => otherSelections.push(e.detail.value));

      // In a browser the append alone tells the first menu that the item left;
      // happy-dom only reports a removal that is explicit.
      moved.remove();
      other.querySelector("hp-context-menu-content").append(moved);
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
      const inner = document.createElement("hp-context-menu") as any;
      inner.innerHTML = `<hp-context-menu-trigger></hp-context-menu-trigger><hp-context-menu-content></hp-context-menu-content>`;
      const innerItem = createItem("x");
      const listeners = track(innerItem);
      inner.querySelector("hp-context-menu-content").append(innerItem);
      content.querySelector("hp-context-menu-item")!.append(inner);
      await settle();
      expect(listeners.size).toBe(1);
      inner.querySelector("hp-context-menu-content").append(createItem("y"));
      await settle();
      expect(listeners.size).toBe(1);
    });
  });

  describe("data-highlighted", () => {
    const THREE_ITEMS = `<hp-context-menu-item value="a">A</hp-context-menu-item><hp-context-menu-item value="b">B</hp-context-menu-item><hp-context-menu-item value="c">C</hp-context-menu-item>`;
    const trigger = () => menu.querySelector("hp-context-menu-trigger") as HTMLElement;
    const item = (value: string) => content.querySelector(`[value="${value}"]`) as HTMLElement;
    const highlighted = () => Array.from(menu.querySelectorAll("[data-highlighted]"));
    // Only the item that aria-activedescendant names has it.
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
        expect(calls).toBe(3);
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
        expect(calls).toBe(3);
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
    content.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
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

    const mountOther = () => {
      other = document.createElement("hp-context-menu");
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
      rightClick(trigger);
      expect(other.open).toBe(true);
      expect(menu.open).toBe(false);
      expect(opens).toBe(0);
    });

    it("releases a trigger that leaves a root that is out of the document", () => {
      mountRootFirst();
      mountOther();
      menu.remove();
      other.append(trigger);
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
