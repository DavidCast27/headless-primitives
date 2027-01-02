import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MenuController, Typeahead } from "./index.js";
import type { MenuControllerOptions } from "./index.js";

const ITEM = '[role="menuitem"]';

let controllers: MenuController[] = [];

function el(attributes: Record<string, string>, text = ""): HTMLElement {
  const element = document.createElement("div");
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  element.textContent = text;
  return element;
}

const createItem = (text: string) => el({ role: "menuitem", tabindex: "-1" }, text);

function createMenu(labels: string[], options: Partial<MenuControllerOptions> = {}) {
  const trigger = options.trigger ?? el({ tabindex: "0" }, "Trigger");
  const content = el({ role: "menu" });
  const items = labels.map(createItem);
  content.append(...items);

  // A submenu sits next to its trigger, inside the parent panel, as in the real markup.
  if (trigger.isConnected) trigger.after(content);
  else document.body.append(trigger, content);

  const callbacks = {
    onOpenChange: vi.fn(),
    onActivate: vi.fn(),
    onHighlight: vi.fn(),
    onNavigateOut: vi.fn(),
  };
  const controller = new MenuController({
    content,
    trigger,
    placement: "bottom-start",
    itemSelector: ITEM,
    ...callbacks,
    ...options,
  });
  controllers.push(controller);
  return { trigger, content, items, controller, ...callbacks };
}

/** File > [New, Share > [Email, Link], Export > [PDF], Quit] */
function createNestedMenus(options: Partial<MenuControllerOptions> = {}) {
  const root = createMenu(["New", "Share", "Export", "Quit"], options);
  const [plain, shareTrigger, exportTrigger, quit] = root.items;
  const submenu = (trigger: HTMLElement, labels: string[]) =>
    createMenu(labels, {
      trigger,
      parent: root.controller,
      placement: "inline-end",
      onNavigateOut: undefined,
    });
  const share = submenu(shareTrigger, ["Email", "Link"]);
  const exportMenu = submenu(exportTrigger, ["PDF"]);
  return { root, share, exportMenu, plain, shareTrigger, exportTrigger, quit };
}

function press(key: string, init: KeyboardEventInit = {}): KeyboardEvent {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init });
  document.activeElement!.dispatchEvent(event);
  return event;
}

function pointer(type: string, target: Element, pointerType = "mouse") {
  const bubbles = type !== "pointerleave";
  target.dispatchEvent(new PointerEvent(type, { bubbles, pointerType }));
}

const highlighted = () => [...document.querySelectorAll("[data-highlighted]")];

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  controllers.forEach((controller) => controller.destroy());
  controllers = [];
  document.body.replaceChildren();
  // The next test does not start in the middle of a press.
  window.dispatchEvent(new PointerEvent("pointercancel"));
  vi.useRealTimers();
});

describe("MenuController", () => {
  describe("held keys", () => {
    it.each(["Enter", " "])("consumes a repeated %j without activating the item", (key) => {
      const { controller, onActivate } = createMenu(["A"]);
      controller.open("first");
      const outer = vi.fn();
      document.body.addEventListener("keydown", outer, { once: true });

      const event = press(key, { repeat: true });
      document.body.removeEventListener("keydown", outer);

      expect(event.defaultPrevented).toBe(true);
      expect(outer).not.toHaveBeenCalled();
      expect(onActivate).not.toHaveBeenCalled();
      press(key);
      expect(onActivate).toHaveBeenCalledTimes(1);
    });

    it.each(["Enter", " "])("does not open a submenu with a repeated %j", (key) => {
      const { root, share, shareTrigger } = createNestedMenus();
      root.controller.open();
      shareTrigger.focus();
      press(key, { repeat: true });
      expect(share.controller.isOpen).toBe(false);
    });

    it("moves with repeated arrows", () => {
      const { controller, items } = createMenu(["A", "B", "C"]);
      controller.open("first");
      press("ArrowDown", { repeat: true });
      press("ArrowDown", { repeat: true });
      expect(document.activeElement).toBe(items[2]);
    });

    it("adds a repeated Space to a search", () => {
      const { controller, items } = createMenu(["A", "B x", "B y"]);
      controller.open("first");
      for (const key of ["b", " "]) press(key, { repeat: key === " " });
      press("y");
      expect(document.activeElement).toBe(items[2]);
    });
  });

  describe("opening and closing", () => {
    it("focuses the first item, the last item or nothing", () => {
      const { controller, items, trigger } = createMenu(["A", "B", "C"]);
      trigger.focus();

      controller.open("none");
      expect(document.activeElement).toBe(trigger);
      controller.open("last");
      expect(document.activeElement).toBe(items[2]);
      controller.open("first");
      expect(document.activeElement).toBe(items[0]);
    });

    it("reports each real change once, before focus moves", () => {
      const { controller, trigger, onOpenChange } = createMenu(["A"]);
      trigger.focus();
      const focusDuringChange: (Element | null)[] = [];
      onOpenChange.mockImplementation(() => focusDuringChange.push(document.activeElement));

      controller.open("first");
      controller.open("first");
      controller.close();
      controller.close();

      expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
      expect(focusDuringChange[0]).toBe(trigger);
      expect(controller.isOpen).toBe(false);
    });

    it("does not move focus when the caller closes it while it opens", () => {
      const { controller, trigger, onOpenChange } = createMenu(["A"]);
      trigger.focus();
      onOpenChange.mockImplementation((open: boolean) => open && controller.close());

      controller.open("first");

      expect(controller.isOpen).toBe(false);
      expect(document.activeElement).toBe(trigger);
    });

    it("moves focus back to the trigger only when asked", () => {
      const { controller, trigger, items } = createMenu(["A"]);

      controller.open("first");
      controller.close();
      expect(document.activeElement).toBe(items[0]);

      controller.open("first");
      controller.close({ restoreFocus: true });
      expect(document.activeElement).toBe(trigger);
    });

    it("does not take focus back when the caller reopens it while it closes", () => {
      const { controller, items, onOpenChange } = createMenu(["A"]);
      controller.open("first");
      onOpenChange.mockImplementation((open: boolean) => open || controller.open("first"));

      controller.close({ restoreFocus: true });

      expect(controller.isOpen).toBe(true);
      expect(document.activeElement).toBe(items[0]);
    });

    it("restores nothing when there is no trigger", () => {
      const { controller, items } = createMenu(["A"], {
        trigger: undefined,
        anchor: () => new DOMRect(5, 5, 0, 0),
      });
      controller.open("first");

      expect(() => controller.close({ restoreFocus: true })).not.toThrow();
      expect(document.activeElement).toBe(items[0]);
    });

    describe("with returnFocus", () => {
      function setup(getTarget?: (input: HTMLElement) => HTMLElement | null) {
        const input = document.createElement("input");
        document.body.append(input);
        const menu = createMenu(["A"], {
          returnFocus: () => (getTarget ? getTarget(input) : input),
        });
        menu.controller.open("first");
        return { ...menu, input };
      }

      it.each(["Escape", "Tab"])("moves focus there with %s, without scrolling", (key) => {
        const { controller, input } = setup();
        const focus = vi.spyOn(input, "focus");
        press(key);
        expect(controller.isOpen).toBe(false);
        expect(document.activeElement).toBe(input);
        expect(focus).toHaveBeenCalledExactlyOnceWith({ preventScroll: true });
      });

      it("asks for the element on each restore", () => {
        let target: HTMLElement | null = null;
        const { controller, input, trigger } = setup(() => target);
        target = input;
        controller.close({ restoreFocus: true });
        expect(document.activeElement).toBe(input);

        controller.open("first");
        target = trigger;
        controller.close({ restoreFocus: true });
        expect(document.activeElement).toBe(trigger);
      });

      it("leaves focus alone unless asked", () => {
        const { controller, items } = setup();
        controller.close();
        expect(document.activeElement).toBe(items[0]);
      });

      it("has moved focus when the callback runs, and lets the callback move it", () => {
        const { controller, input, trigger, onOpenChange } = setup();
        let focused: Element | null = null;
        onOpenChange.mockImplementation(() => {
          focused = document.activeElement;
          trigger.focus();
        });
        controller.close({ restoreFocus: true });
        expect(focused).toBe(input);
        expect(document.activeElement).toBe(trigger);
      });

      it("reports no close when a focus listener opens the menu again", () => {
        const { controller, input, items, onOpenChange } = setup();
        input.addEventListener("focus", () => controller.open("first"));
        onOpenChange.mockClear();
        controller.close({ restoreFocus: true });
        expect(onOpenChange.mock.calls).toEqual([[true]]);
        expect(document.activeElement).toBe(items[0]);
      });

      it.each([
        ["is null", () => null],
        ["was removed", (input: HTMLElement) => (input.remove(), input)],
      ])("takes focus out of the panel when the element %s", (_, getTarget) => {
        const { controller } = setup(getTarget);
        controller.close({ restoreFocus: true });
        expect(document.activeElement).toBe(document.body);
      });

      it("takes focus out of a submenu panel that is outside the panel of the menu", () => {
        const { root, share } = createNestedMenus({ returnFocus: () => null });
        document.body.append(share.content);
        root.controller.open("first");
        share.controller.open("first");
        root.controller.close({ restoreFocus: true });
        expect(document.activeElement).toBe(document.body);
      });

      it("keeps focus on a trigger that is the element to return to", () => {
        const { controller, trigger } = createMenu(["A"], { returnFocus: () => trigger });
        controller.open("first");
        controller.close({ restoreFocus: true });
        expect(document.activeElement).toBe(trigger);
      });

      it("reports each close once when a focus listener opens and closes the menu", () => {
        const { controller, input, onOpenChange } = setup();
        input.addEventListener(
          "focus",
          () => {
            controller.open();
            controller.close();
          },
          { once: true },
        );
        onOpenChange.mockClear();
        controller.close({ restoreFocus: true });
        expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
      });

      it("reports nothing after a focus listener destroys the menu", () => {
        const { controller, input, onOpenChange } = setup();
        input.addEventListener("focus", () => controller.destroy());
        onOpenChange.mockClear();
        controller.close({ restoreFocus: true });
        expect(onOpenChange).not.toHaveBeenCalled();
      });

      it("takes focus out of a panel in a shadow root", () => {
        const { controller, trigger, content, items } = setup(() => null);
        const host = el({});
        document.body.append(host);
        const shadow = host.attachShadow({ mode: "open" });
        shadow.append(trigger, content);
        items[0].focus();
        expect(shadow.activeElement).toBe(items[0]);
        controller.close({ restoreFocus: true });
        expect(shadow.activeElement).toBeNull();
      });
    });

    it("closes descendants with their parent", () => {
      const { root, share } = createNestedMenus();
      root.controller.open("first");
      share.controller.open("first");

      expect(share.controller.root).toBe(root.controller);
      root.controller.close();

      expect(share.controller.isOpen).toBe(false);
      expect(share.onOpenChange).toHaveBeenLastCalledWith(false);
    });

    it("closes the open submenu when a sibling opens", () => {
      const { root, share, exportMenu } = createNestedMenus();
      root.controller.open("first");
      share.controller.open("first");
      exportMenu.controller.open("first");

      expect(share.controller.isOpen).toBe(false);
      expect(exportMenu.controller.isOpen).toBe(true);
      expect(root.controller.isOpen).toBe(true);
    });
  });

  describe("moving between items", () => {
    it("wraps with the arrows and skips disabled and hidden items", () => {
      const { controller, items } = createMenu(["A", "B", "C", "D", "E"]);
      items[0].setAttribute("aria-disabled", "true");
      items[2].checkVisibility = () => false;
      items[4].setAttribute("aria-disabled", "true");
      controller.open("last");
      expect(document.activeElement).toBe(items[3]);

      press("ArrowDown");
      expect(document.activeElement).toBe(items[1]);
      press("ArrowDown");
      expect(document.activeElement).toBe(items[3]);
      press("ArrowDown");
      press("ArrowUp");
      expect(document.activeElement).toBe(items[3]);
    });

    it("goes to the first and last enabled item with Home and End", () => {
      const { controller, items } = createMenu(["A", "B", "C", "D"]);
      items[0].setAttribute("aria-disabled", "true");
      items[3].setAttribute("aria-disabled", "true");
      controller.open("first");

      press("End");
      expect(document.activeElement).toBe(items[2]);
      press("Home");
      expect(document.activeElement).toBe(items[1]);
    });

    it.each(["ArrowDown", "ArrowUp", "Home", "End", "q"])(
      "closes the submenu of the item that %s leaves",
      (key) => {
        const { root, share, shareTrigger } = createNestedMenus();
        root.controller.open("first");
        shareTrigger.focus();
        share.controller.open("none");

        press(key);

        expect(document.activeElement).not.toBe(shareTrigger);
        expect(share.controller.isOpen).toBe(false);
        expect(root.controller.isOpen).toBe(true);
      },
    );

    it.each(["ArrowDown", "ArrowUp", "Home", "End", "q"])(
      "cancels the pending submenu of the item that %s leaves",
      (key) => {
        const { root, share, shareTrigger } = createNestedMenus();
        root.controller.open("first");
        pointer("pointermove", shareTrigger);

        press(key);
        vi.advanceTimersByTime(1000);

        expect(share.onOpenChange).not.toHaveBeenCalled();
      },
    );

    it("keeps the submenu open when a key leaves focus on its trigger", () => {
      const { root, share, shareTrigger } = createNestedMenus();
      root.controller.open("first");
      shareTrigger.focus();
      share.controller.open("none");

      press("s");
      press("x");

      expect(document.activeElement).toBe(shareTrigger);
      expect(share.controller.isOpen).toBe(true);
    });

    it("tolerates a panel without usable items", () => {
      const { controller, content } = createMenu([]);
      const onError = vi.fn();
      window.addEventListener("error", onError);
      content.tabIndex = -1;
      controller.open("first");
      content.focus();

      for (const key of ["ArrowDown", "ArrowUp", "Home", "End", "Enter", " ", "s"]) {
        expect(() => press(key)).not.toThrow();
      }
      expect(onError).not.toHaveBeenCalled();
      expect(document.activeElement).toBe(content);
      window.removeEventListener("error", onError);
    });

    it("highlights only the focused item", () => {
      const { controller, items, trigger, onHighlight } = createMenu(["A", "B"]);
      controller.open("first");
      expect(highlighted()).toEqual([items[0]]);

      onHighlight.mockClear();
      press("ArrowDown");
      expect(highlighted()).toEqual([items[1]]);
      expect(onHighlight.mock.calls).toEqual([[items[1]]]);

      controller.close();
      expect(highlighted()).toEqual([]);
      expect(onHighlight).toHaveBeenLastCalledWith(null);

      controller.open("first");
      trigger.focus();
      expect(highlighted()).toEqual([]);
    });

    it("moves the highlight into the submenu with focus", () => {
      const { root, share } = createNestedMenus();
      root.controller.open("first");
      share.controller.open("first");
      expect(highlighted()).toEqual([share.items[0]]);
    });

    it("prevents and stops the keys it handles, and leaves the others alone", () => {
      const { controller } = createMenu(["A", "B"]);
      const onDocumentKey = vi.fn();
      document.addEventListener("keydown", onDocumentKey);
      controller.open("first");

      expect(press("ArrowDown").defaultPrevented).toBe(true);
      expect(onDocumentKey).not.toHaveBeenCalled();
      expect(press("F5").defaultPrevented).toBe(false);
      expect(press("ArrowLeft", { altKey: true }).defaultPrevented).toBe(false);
      expect(onDocumentKey).toHaveBeenCalledTimes(2);
      document.removeEventListener("keydown", onDocumentKey);
    });
  });

  describe("activation", () => {
    it("reports the source", () => {
      const { controller, items, onActivate } = createMenu(["A"]);
      controller.open("first");

      items[0].click();
      press("Enter");
      press(" ");

      expect(onActivate.mock.calls).toEqual([
        [items[0], "pointer"],
        [items[0], "enter"],
        [items[0], "space"],
      ]);
      expect(controller.isOpen).toBe(true);
    });

    describe("with a click listener of the page on the item", () => {
      const listeners: [string, (event: Event, item: HTMLElement) => void][] = [
        ["stops the click", (event) => event.stopPropagation()],
        ["replaces the child that was clicked", (_, item) => (item.innerHTML = "<b>on</b>")],
        ["removes the item", (_, item) => item.remove()],
        ["prevents the default", (event) => event.preventDefault()],
      ];

      it.each(listeners)("activates once when it %s", (_, listener) => {
        const { controller, items, onActivate } = createMenu(["A"]);
        const [item] = items;
        item.innerHTML = "<b>off</b>";
        item.addEventListener("click", (event) => listener(event, item));
        controller.open("first");
        item.querySelector("b")!.click();
        expect(onActivate).toHaveBeenCalledExactlyOnceWith(item, "pointer");
      });

      it("does not activate when it disables the item or closes the menu", () => {
        const { controller, items, onActivate } = createMenu(["A", "B"]);
        items[0].addEventListener("click", () => items[0].setAttribute("aria-disabled", "true"));
        items[1].addEventListener("click", () => controller.close());
        controller.open("first");
        items[0].click();
        items[1].click();
        expect(onActivate).not.toHaveBeenCalled();
      });

      it("opens a submenu when it stops the click on its trigger", () => {
        const { root, share, shareTrigger } = createNestedMenus();
        shareTrigger.addEventListener("click", (event) => event.stopPropagation());
        root.controller.open("first");
        shareTrigger.click();
        expect(share.controller.isOpen).toBe(true);
        expect(root.onActivate).not.toHaveBeenCalled();
      });
    });

    it("activates once when a listener on the item replaces the controller or enables the item", () => {
      const old = createMenu(["A", "B"]);
      const { content, trigger, items } = old;
      const onActivate = vi.fn();
      items[0].addEventListener("click", () => {
        old.controller.destroy();
        const controller = new MenuController({
          content,
          trigger,
          placement: "bottom-start",
          itemSelector: ITEM,
          onOpenChange: vi.fn(),
          onActivate,
        });
        controllers.push(controller);
        controller.open();
      });
      items[1].setAttribute("aria-disabled", "true");
      items[1].addEventListener("click", () => items[1].removeAttribute("aria-disabled"));
      old.controller.open("first");

      items[1].click();
      expect(old.onActivate).toHaveBeenCalledExactlyOnceWith(items[1], "pointer");
      items[0].click();
      expect(onActivate).toHaveBeenCalledExactlyOnceWith(items[0], "pointer");
      expect(old.onActivate).toHaveBeenCalledTimes(1);
    });

    it("does not activate when a button inside the item stops the click, and once afterwards", () => {
      const { controller, items, onActivate } = createMenu(["A"]);
      const button = document.createElement("button");
      items[0].append(button);
      button.addEventListener("click", (event) => event.stopPropagation());
      controller.open("first");
      button.click();
      button.click();
      expect(onActivate).not.toHaveBeenCalled();
      items[0].click();
      expect(onActivate).toHaveBeenCalledTimes(1);
    });

    describe("where the panel covers its trigger", () => {
      const AREA = new DOMRect(100, 100, 50, 20);
      const click = (item: HTMLElement, init: MouseEventInit = {}) =>
        item.dispatchEvent(
          new MouseEvent("click", {
            bubbles: true,
            detail: 1,
            clientX: 120,
            clientY: 110,
            ...init,
          }),
        );

      function openOverTrigger(options: Partial<MenuControllerOptions> = {}) {
        const menu = createMenu(["A"], options);
        menu.trigger.getBoundingClientRect = () => AREA;
        menu.controller.open();
        return menu;
      }

      it("does not activate the item with a click that was for the trigger", () => {
        const { controller, items, onActivate } = openOverTrigger();
        click(items[0], { detail: 2 });
        vi.advanceTimersByTime(499);
        click(items[0]);
        expect(onActivate).not.toHaveBeenCalled();
        expect(controller.isOpen).toBe(true);
      });

      it("activates it once the user had time to see the panel", () => {
        const { controller, items, onActivate } = openOverTrigger();
        vi.advanceTimersByTime(501);
        click(items[0]);
        expect(onActivate).toHaveBeenCalledExactlyOnceWith(items[0], "pointer");
        controller.close();
        controller.open();
        click(items[0]);
        expect(onActivate).toHaveBeenCalledTimes(1);
      });

      it("activates it at once with a click next to the trigger", () => {
        const { items, onActivate } = openOverTrigger();
        click(items[0], { clientY: 130 });
        expect(onActivate).toHaveBeenCalledTimes(1);
      });

      // Of a screen reader, or of `click()`. Enter and Space are keys here, and not clicks.
      it("activates it at once with a click without a pointer, and with the keyboard", () => {
        const { items, onActivate } = openOverTrigger();
        click(items[0], { detail: 0 });
        items[0].focus();
        press("Enter");
        press(" ");
        expect(onActivate.mock.calls.map(([, source]) => source)).toEqual([
          "pointer",
          "enter",
          "space",
        ]);
      });

      it("activates it at once in a panel at a point, whose trigger is an area", () => {
        const anchor = () => new DOMRect(120, 110, 0, 0);
        const { items, onActivate } = openOverTrigger({ anchor });
        click(items[0]);
        expect(onActivate).toHaveBeenCalledTimes(1);
      });

      it("counts the trigger of a submenu", () => {
        const { root, share, shareTrigger } = createNestedMenus();
        shareTrigger.getBoundingClientRect = () => AREA;
        root.controller.open();
        vi.advanceTimersByTime(1000);
        share.controller.open();
        click(share.items[0]);
        expect(share.onActivate).not.toHaveBeenCalled();
        vi.advanceTimersByTime(501);
        click(share.items[0]);
        expect(share.onActivate).toHaveBeenCalledTimes(1);
      });
    });

    it("leaves no listener on an item after its click", () => {
      const { controller, items } = createMenu(["A"]);
      const add = vi.spyOn(items[0], "addEventListener");
      const remove = vi.spyOn(items[0], "removeEventListener");
      controller.open("first");
      items[0].click();
      vi.advanceTimersByTime(0);
      expect(add).toHaveBeenCalledOnce();
      expect(remove.mock.calls).toEqual(add.mock.calls);
    });

    it("ignores disabled items", () => {
      const { controller, items, onActivate } = createMenu(["A"]);
      controller.open("first");
      items[0].setAttribute("aria-disabled", "true");

      items[0].click();
      press("Enter");
      press(" ");

      expect(onActivate).not.toHaveBeenCalled();
    });

    it("reaches and activates items added while open", () => {
      const { controller, content, onActivate } = createMenu(["A"]);
      controller.open("first");
      const late = createItem("Late");
      content.append(late);

      press("ArrowDown");
      expect(document.activeElement).toBe(late);
      press("Enter");
      expect(onActivate).toHaveBeenCalledExactlyOnceWith(late, "enter");
    });

    it("activates a nested item once, in its own panel", () => {
      const { root, share } = createNestedMenus();
      root.controller.open("first");
      share.controller.open("first");

      share.items[0].click();

      expect(share.onActivate).toHaveBeenCalledExactlyOnceWith(share.items[0], "pointer");
      expect(root.onActivate).not.toHaveBeenCalled();
    });

    it("ignores what happens in an unrelated menu nested in one of its items", () => {
      const outer = createMenu(["Outer"]);
      const innerTrigger = el({ tabindex: "0" }, "Inner");
      outer.items[0].append(innerTrigger);
      const inner = createMenu(["X"], { trigger: innerTrigger });
      const separator = el({ role: "separator" });
      inner.content.append(separator);
      inner.content.tabIndex = -1;
      outer.controller.open("first");
      inner.controller.open("none");

      inner.items[0].click();
      separator.click();
      inner.content.click();
      expect(inner.onActivate).toHaveBeenCalledExactlyOnceWith(inner.items[0], "pointer");
      expect(outer.onActivate).not.toHaveBeenCalled();

      inner.content.focus();
      expect(highlighted()).toEqual([]);
      expect(outer.controller.isOpen).toBe(true);

      outer.items[0].click();
      expect(outer.onActivate).toHaveBeenCalledExactlyOnceWith(outer.items[0], "pointer");
    });

    it("opens a submenu instead of activating its trigger", () => {
      const { root, share, shareTrigger } = createNestedMenus();
      root.controller.open("first");
      shareTrigger.focus();

      shareTrigger.click();
      expect(share.controller.isOpen).toBe(true);
      expect(document.activeElement).toBe(shareTrigger);

      for (const key of ["Enter", " "]) {
        share.controller.close({ restoreFocus: true });
        press(key);
        expect(share.controller.isOpen).toBe(true);
        expect(document.activeElement).toBe(share.items[0]);
      }
      expect(root.onActivate).not.toHaveBeenCalled();
    });
  });

  describe("horizontal arrows", () => {
    it("opens a submenu on its first item with ArrowRight", () => {
      const { root, share, shareTrigger } = createNestedMenus();
      root.controller.open("first");
      shareTrigger.focus();

      press("ArrowRight");

      expect(document.activeElement).toBe(share.items[0]);
      expect(root.onNavigateOut).not.toHaveBeenCalled();
    });

    it("closes a submenu and focuses its trigger with ArrowLeft", () => {
      const { root, share, shareTrigger } = createNestedMenus();
      root.controller.open("first");
      share.controller.open("first");

      press("ArrowLeft");

      expect(share.controller.isOpen).toBe(false);
      expect(root.controller.isOpen).toBe(true);
      expect(document.activeElement).toBe(shareTrigger);
      expect(root.onNavigateOut).not.toHaveBeenCalled();
    });

    it("navigates out of the root panel in both directions", () => {
      const { root } = createNestedMenus();
      root.controller.open("first");
      press("ArrowRight");
      press("ArrowLeft");
      expect(root.onNavigateOut.mock.calls).toEqual([["next"], ["previous"]]);
    });

    it("navigates out through the root from a plain submenu item", () => {
      const { root, share } = createNestedMenus();
      root.controller.open("first");
      share.controller.open("first");
      press("ArrowRight");
      expect(root.onNavigateOut.mock.calls).toEqual([["next"]]);
    });

    it("mirrors the arrows in RTL", () => {
      const { root, share, plain, shareTrigger } = createNestedMenus();
      root.content.style.direction = "rtl";
      share.content.style.direction = "rtl";
      root.controller.open("first");
      shareTrigger.focus();

      press("ArrowLeft");
      expect(document.activeElement).toBe(share.items[0]);
      press("ArrowRight");
      expect(share.controller.isOpen).toBe(false);
      expect(document.activeElement).toBe(shareTrigger);

      plain.focus();
      press("ArrowLeft");
      expect(root.onNavigateOut.mock.calls).toEqual([["next"]]);
    });
  });

  describe("isInside", () => {
    function setup() {
      const friend = el({ tabindex: "0" });
      const child = el({});
      friend.append(child);
      const stranger = el({ tabindex: "0" });
      const menu = createMenu(["A"], { isInside: (target) => target === friend });
      document.body.append(friend, stranger);
      menu.controller.open("first");
      return { ...menu, friend, child, stranger };
    }

    it("keeps the menu open for a press on an element that counts as inside", () => {
      const { controller, child, stranger } = setup();
      pointer("pointerdown", child);
      expect(controller.isOpen).toBe(true);
      pointer("pointerdown", stranger);
      expect(controller.isOpen).toBe(false);
    });

    it("keeps the menu open while focus is there, and closes it when focus leaves", () => {
      const { controller, friend, stranger } = setup();
      friend.focus();
      expect(controller.isOpen).toBe(true);
      stranger.focus();
      expect(controller.isOpen).toBe(false);
    });
  });

  describe("dismissal", () => {
    it("closes one panel at a time with Escape, and the page sees that the key was used", () => {
      const { root, share, shareTrigger } = createNestedMenus();
      const used: boolean[] = [];
      const onDocumentKey = (event: Event) => used.push(event.defaultPrevented);
      document.addEventListener("keydown", onDocumentKey);
      root.controller.open("first");
      share.controller.open("first");

      press("Escape");
      expect(share.controller.isOpen).toBe(false);
      expect(root.controller.isOpen).toBe(true);
      expect(document.activeElement).toBe(shareTrigger);

      press("Escape");
      expect(root.controller.isOpen).toBe(false);
      expect(document.activeElement).toBe(root.trigger);
      expect(used).toEqual([true, true]);
      document.removeEventListener("keydown", onDocumentKey);
    });

    it("closes with Escape and focuses the trigger when nothing has the focus", () => {
      const { controller, trigger } = createMenu(["A"]);
      controller.open();
      expect(document.activeElement).toBe(document.body);
      expect(press("Escape").defaultPrevented).toBe(true);
      expect(controller.isOpen).toBe(false);
      expect(document.activeElement).toBe(trigger);
    });

    it("closes with Escape and leaves the focus that is in an element outside", () => {
      const { controller } = createMenu(["A"]);
      const field = document.createElement("input");
      document.body.append(field);
      field.focus();
      controller.open();
      press("Escape");
      expect(controller.isOpen).toBe(false);
      expect(document.activeElement).toBe(field);
    });

    it("closes only the submenu with Escape while the focus is on the item that opened it", () => {
      const { root, share, shareTrigger } = createNestedMenus();
      root.controller.open("first");
      pointer("pointermove", shareTrigger);
      vi.advanceTimersByTime(100);
      expect(share.controller.isOpen).toBe(true);
      press("Escape");
      expect(share.controller.isOpen).toBe(false);
      expect(root.controller.isOpen).toBe(true);
      expect(document.activeElement).toBe(shareTrigger);
    });

    it("leaves the focus on the item under the pointer when Escape closes the submenu", () => {
      const { root, share, shareTrigger, plain } = createNestedMenus();
      root.controller.open("first");
      shareTrigger.focus();
      share.controller.open();
      pointer("pointermove", plain);
      press("Escape");
      expect(share.controller.isOpen).toBe(false);
      expect(root.controller.isOpen).toBe(true);
      expect(document.activeElement).toBe(plain);
    });

    it("leaves an Escape that something inside has used", () => {
      const { root, share } = createNestedMenus();
      root.controller.open("first");
      share.controller.open("first");
      share.items[0].addEventListener("keydown", (event) => event.preventDefault());
      press("Escape");
      expect(share.controller.isOpen).toBe(true);
    });

    it("closes when the element around it is disabled, and moves the focus once", async () => {
      vi.useRealTimers();
      const wrapper = el({});
      document.body.append(wrapper);
      const { root, share } = createNestedMenus({ root: wrapper });
      wrapper.append(root.trigger, root.content);
      root.controller.open("first");
      share.controller.open("first");
      root.onHighlight.mockClear();
      wrapper.setAttribute("disabled", "");
      await Promise.resolve();
      expect(share.controller.isOpen).toBe(false);
      expect(root.controller.isOpen).toBe(false);
      expect(document.activeElement).toBe(root.trigger);
      expect(root.onHighlight.mock.calls, "not on the item of the submenu").toEqual([]);
    });

    it("closes the menus of other components that are open inside", () => {
      const outer = createMenu(["A"]);
      const inner = createMenu(["B"], { trigger: outer.items[0] });
      outer.controller.open();
      inner.controller.open("first");
      outer.controller.close();
      expect(inner.controller.isOpen).toBe(false);
      expect(inner.onOpenChange.mock.calls).toEqual([[true], [false]]);
    });

    it("focuses the trigger when a click with no press closes it", () => {
      const { root, share } = createNestedMenus();
      root.controller.open("first");
      share.controller.open("first");
      document.body.click();
      expect(root.controller.isOpen).toBe(false);
      expect(share.controller.isOpen).toBe(false);
      expect(document.activeElement).toBe(root.trigger);
    });

    it.each(["in the menu", "in a submenu"])(
      "closes once an item %s has been activated, and not in the middle",
      (where) => {
        const field = document.createElement("input");
        document.body.append(field);
        const isOpenThen: boolean[] = [];
        const { root, share } = createNestedMenus();
        const onActivate = () => {
          field.focus();
          isOpenThen.push(root.controller.isOpen);
        };
        root.onActivate.mockImplementation(onActivate);
        share.onActivate.mockImplementation(onActivate);
        root.controller.open("first");
        if (where === "in a submenu") share.controller.open("first");
        press("Enter");
        expect(isOpenThen).toEqual([true]);
        expect(root.controller.isOpen, "nobody else closes it").toBe(false);
        expect(share.controller.isOpen).toBe(false);
        expect(root.onOpenChange.mock.calls).toEqual([[true], [false]]);
        expect(document.activeElement).toBe(field);

        root.controller.open("first");
        expect(root.controller.isOpen).toBe(true);
      },
    );

    it("focuses the trigger, if asked, when the focus is lost while an item is activated", () => {
      const field = document.createElement("input");
      document.body.append(field);
      const { controller, trigger, onActivate } = createMenu(["A"]);
      onActivate.mockImplementation(() => {
        field.focus();
        field.remove();
        controller.close({ restoreFocus: true });
      });
      controller.open("first");
      press("Enter");
      expect(controller.isOpen).toBe(false);
      expect(document.activeElement).toBe(trigger);
    });

    it("leaves open the menu that the page opens again while an item is activated", () => {
      const field = document.createElement("input");
      document.body.append(field);
      const { controller, onActivate } = createMenu(["A"]);
      onActivate.mockImplementation(() => {
        field.focus();
        controller.close();
        controller.open("first");
      });
      controller.open("first");
      press("Enter");
      expect(controller.isOpen).toBe(true);
      press("Escape");
      expect(controller.isOpen).toBe(false);
    });

    it("reports one close when the page closes the menu while it closes what is inside", () => {
      const outer = createMenu(["A"]);
      const inner = createMenu(["B"], { trigger: outer.items[0] });
      outer.controller.open();
      inner.controller.open();
      inner.onOpenChange.mockImplementation(() => outer.controller.close());
      outer.controller.close();
      expect(outer.onOpenChange.mock.calls).toEqual([[true], [false]]);
    });

    it.each(["ignore", "close"] as const)(
      "does with a scroll what the option says: %s",
      (scroll) => {
        const { root, share } = createNestedMenus({ scroll });
        root.controller.open("first");
        share.controller.open("first");
        window.dispatchEvent(new Event("scroll"));
        expect(root.controller.isOpen).toBe(scroll === "ignore");
        expect(share.controller.isOpen).toBe(scroll === "ignore");
      },
    );

    describe("with the scroll that comes from a focus", () => {
      const outOfView = (item: HTMLElement) => {
        item.getBoundingClientRect = () => new DOMRect(0, 5000, 80, 20);
      };

      it("stays open when only the browser can bring the item into view", () => {
        const { controller, items } = createMenu(["A"], { scroll: "close" });
        outOfView(items[0]);
        controller.open("first");
        window.dispatchEvent(new Event("scroll"));
        expect(controller.isOpen).toBe(true);
        vi.advanceTimersByTime(100);
        window.dispatchEvent(new Event("scroll"));
        expect(controller.isOpen).toBe(false);
      });

      // A smooth one goes on after the frame whose scroll is ignored.
      it("does not leave the scroll to the browser, which can be smooth", () => {
        const { controller, items } = createMenu(["A"], { scroll: "close" });
        outOfView(items[0]);
        const scroll = vi.spyOn(items[0], "scrollIntoView");
        const focus = vi.spyOn(items[0], "focus");
        controller.open("first");
        expect(scroll).toHaveBeenCalledExactlyOnceWith(
          expect.objectContaining({ behavior: "instant" }),
        );
        expect(focus).toHaveBeenCalledExactlyOnceWith({ preventScroll: true });
      });

      it("stays open when the page moves the focus", () => {
        const { controller, items } = createMenu(["A", "B"], { scroll: "close" });
        controller.open("first");
        items[1].focus();
        window.dispatchEvent(new Event("scroll"));
        expect(controller.isOpen).toBe(true);
      });

      it("closes at once when the item was in view, as that scroll is of the user", () => {
        const { controller } = createMenu(["A"], { scroll: "close" });
        controller.open("first");
        window.dispatchEvent(new Event("scroll"));
        expect(controller.isOpen).toBe(false);
      });

      // The panel does not go with the page, so the item would stay out of view.
      it("closes when the panel is at a point", () => {
        const anchor = () => new DOMRect(50, 50, 0, 0);
        const { controller, items } = createMenu(["A"], { scroll: "close", anchor });
        outOfView(items[0]);
        controller.open("first");
        window.dispatchEvent(new Event("scroll"));
        expect(controller.isOpen).toBe(false);
      });
    });

    it("knows, up to the click, that the press has closed it", () => {
      const { controller } = createMenu(["A"]);
      const outside = el({});
      document.body.append(outside);
      const states: boolean[] = [];
      outside.addEventListener("click", () => states.push(controller.isClosedByPress));
      const click = (detail: number) =>
        outside.dispatchEvent(new MouseEvent("click", { bubbles: true, detail }));

      controller.open("first");
      pointer("pointerdown", outside);
      expect(controller.isOpen).toBe(false);
      pointer("pointerup", outside);
      click(1);
      vi.runAllTimers();
      expect(controller.isClosedByPress).toBe(false);

      // One from the keyboard or from code has no press before it.
      controller.open("first");
      click(0);
      expect(controller.isOpen).toBe(false);
      vi.runAllTimers();
      click(0);
      expect(states).toEqual([true, true, false]);
    });

    it("reports a close that was decided before the page removed the panel", () => {
      const { controller, content, onOpenChange } = createMenu(["A"]);
      controller.open("first");
      document.body.addEventListener(
        "keydown",
        () => {
          content.remove();
          controller.destroy();
        },
        { once: true },
      );
      press("Escape");
      expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
    });

    it("closes the chain with Tab and lets the browser continue from the root trigger", () => {
      const { root, share } = createNestedMenus();
      const onDocumentKey = vi.fn();
      document.addEventListener("keydown", onDocumentKey);
      root.controller.open("first");
      share.controller.open("first");

      const event = press("Tab");

      expect(share.controller.isOpen).toBe(false);
      expect(root.controller.isOpen).toBe(false);
      expect(document.activeElement).toBe(root.trigger);
      expect(event.defaultPrevented).toBe(false);
      expect(onDocumentKey).toHaveBeenCalledOnce();
      document.removeEventListener("keydown", onDocumentKey);
    });

    // In Safari, Tab stops at the buttons only with Option.
    it.each([{ altKey: true }, { altKey: true, shiftKey: true }])(
      "closes with Tab and %o",
      (init) => {
        const { controller, trigger } = createMenu(["A"]);
        controller.open("first");
        expect(press("Tab", init).defaultPrevented).toBe(false);
        expect(controller.isOpen).toBe(false);
        expect(document.activeElement).toBe(trigger);
      },
    );

    it("closes the chain on an outside press without moving focus", () => {
      const { root, share } = createNestedMenus();
      const outside = el({});
      outside.addEventListener("pointerdown", (event) => event.stopPropagation());
      document.body.append(outside);
      root.controller.open("first");
      share.controller.open("first");
      const focus = vi.spyOn(root.trigger, "focus");

      pointer("pointerdown", outside);

      expect(share.controller.isOpen).toBe(false);
      expect(root.controller.isOpen).toBe(false);
      expect(focus).not.toHaveBeenCalled();
    });

    it("stays open on a press on the trigger or inside any panel of the chain", () => {
      const { root, share } = createNestedMenus();
      // Outside the parent panel, so only the chain can tell that it is inside.
      document.body.append(share.content);
      root.controller.open("first");
      share.controller.open("first");

      pointer("pointerdown", root.trigger);
      pointer("pointerdown", root.content);
      pointer("pointerdown", share.items[0]);

      expect(root.controller.isOpen).toBe(true);
      expect(share.controller.isOpen).toBe(true);
    });

    it("recognizes presses inside when the menu lives in a shadow root", () => {
      const { controller, trigger, content, items } = createMenu(["A"]);
      const host = el({});
      document.body.append(host);
      host.attachShadow({ mode: "open" }).append(trigger, content);
      controller.open("none");

      items[0].dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, composed: true }));
      expect(controller.isOpen).toBe(true);
      host.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, composed: true }));
      expect(controller.isOpen).toBe(false);
    });

    it("closes when focus moves outside, but not when the window loses it", () => {
      const { controller, items } = createMenu(["A"]);
      const outside = el({ tabindex: "0" });
      document.body.append(outside);
      controller.open("first");

      items[0].dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: null }));
      expect(controller.isOpen).toBe(true);

      outside.focus();
      expect(controller.isOpen).toBe(false);
      expect(document.activeElement).toBe(outside);
    });
  });

  describe("hover", () => {
    it("focuses the item under the mouse without scrolling", () => {
      const { controller, items } = createMenu(["A", "B"]);
      controller.open("first");
      const focus = vi.spyOn(items[1], "focus");

      pointer("pointermove", items[1]);

      expect(document.activeElement).toBe(items[1]);
      expect(focus).toHaveBeenCalledExactlyOnceWith({ preventScroll: true });
    });

    it("opens a submenu after 100 ms and leaves focus on its trigger", () => {
      const { root, share, shareTrigger } = createNestedMenus();
      root.controller.open("first");

      pointer("pointermove", shareTrigger);
      vi.advanceTimersByTime(99);
      expect(share.controller.isOpen).toBe(false);
      vi.advanceTimersByTime(1);
      expect(share.controller.isOpen).toBe(true);
      expect(document.activeElement).toBe(shareTrigger);
    });

    it("does not open a submenu that was left before the delay", () => {
      const { root, share, shareTrigger, plain } = createNestedMenus();
      root.controller.open("first");
      pointer("pointermove", shareTrigger);
      pointer("pointermove", plain);
      vi.advanceTimersByTime(1000);
      expect(share.controller.isOpen).toBe(false);

      pointer("pointermove", shareTrigger);
      pointer("pointerleave", root.content);
      vi.advanceTimersByTime(1000);
      expect(share.controller.isOpen).toBe(false);
    });

    it("closes a submenu 300 ms after leaving its trigger", () => {
      const { root, share, shareTrigger, plain } = createNestedMenus();
      root.controller.open("first");
      share.controller.open("none");
      pointer("pointermove", shareTrigger);

      pointer("pointermove", plain);
      vi.advanceTimersByTime(299);
      expect(share.controller.isOpen).toBe(true);
      vi.advanceTimersByTime(1);
      expect(share.controller.isOpen).toBe(false);
      expect(document.activeElement).toBe(plain);
    });

    it("keeps a submenu open when its panel is reached across a sibling trigger", () => {
      const { root, share, exportMenu, exportTrigger } = createNestedMenus();
      root.controller.open("first");
      share.controller.open("none");

      pointer("pointermove", exportTrigger);
      vi.advanceTimersByTime(50);
      pointer("pointermove", share.items[0]);
      vi.advanceTimersByTime(1000);

      expect(share.controller.isOpen).toBe(true);
      expect(exportMenu.controller.isOpen).toBe(false);
      expect(document.activeElement).toBe(share.items[0]);
    });

    it("returns focus to the trigger when leaving the menus closes the focused submenu", () => {
      const { root, share, shareTrigger } = createNestedMenus();
      root.controller.open("first");
      share.controller.open("none");
      pointer("pointermove", share.items[0]);

      pointer("pointerleave", share.content);
      vi.advanceTimersByTime(300);

      expect(share.controller.isOpen).toBe(false);
      expect(root.controller.isOpen).toBe(true);
      expect(document.activeElement).toBe(shareTrigger);
    });

    it("returns focus to the trigger inside a shadow root too", () => {
      const { root, share, shareTrigger } = createNestedMenus();
      const host = el({});
      document.body.append(host);
      const shadow = host.attachShadow({ mode: "open" });
      shadow.append(root.trigger, root.content);
      root.controller.open("first");
      share.controller.open("none");
      pointer("pointermove", share.items[0]);
      expect(shadow.activeElement).toBe(share.items[0]);

      pointer("pointerleave", share.content);
      vi.advanceTimersByTime(300);

      expect(share.controller.isOpen).toBe(false);
      expect(shadow.activeElement).toBe(shareTrigger);
    });

    it("ignores touch", () => {
      const { root, share, shareTrigger, plain } = createNestedMenus();
      root.controller.open("first");

      pointer("pointermove", shareTrigger, "touch");
      vi.advanceTimersByTime(1000);
      expect(share.controller.isOpen).toBe(false);
      expect(document.activeElement).toBe(plain);

      share.controller.open("none");
      pointer("pointermove", plain, "touch");
      pointer("pointerleave", root.content, "touch");
      vi.advanceTimersByTime(1000);
      expect(share.controller.isOpen).toBe(true);
    });
  });

  describe("typeahead", () => {
    it("focuses the matching item and skips disabled ones", () => {
      const { controller, items } = createMenu(["New", "Sort", "Save"]);
      items[1].setAttribute("aria-disabled", "true");
      controller.open("first");
      expect(press("s").defaultPrevented).toBe(true);
      expect(document.activeElement).toBe(items[2]);
    });

    it("treats Space as text during a search and activates afterwards", () => {
      const { controller, items, onActivate } = createMenu(["Save", "Save as"]);
      controller.open("first");

      for (const key of ["s", "a", "v", "e", " "]) press(key);
      expect(onActivate).not.toHaveBeenCalled();
      expect(document.activeElement).toBe(items[1]);

      vi.advanceTimersByTime(500);
      press(" ");
      expect(onActivate).toHaveBeenCalledExactlyOnceWith(items[1], "space");
    });

    it.each(["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home", "End"])(
      "ends the search with %s, so Space activates",
      (key) => {
        const { controller, onActivate } = createMenu(["New", "Save", "Sort"]);
        controller.open("first");
        press("s");
        press(key);
        press(" ");
        expect(onActivate).toHaveBeenCalledExactlyOnceWith(document.activeElement, "space");
      },
    );

    it.each(["ctrlKey", "metaKey", "altKey"])("ignores combinations with %s", (modifier) => {
      const { controller, items } = createMenu(["New", "Save"]);
      controller.open("first");
      expect(press("s", { [modifier]: true }).defaultPrevented).toBe(false);
      expect(document.activeElement).toBe(items[0]);
    });

    it("starts over when the menu reopens", () => {
      const { controller, items, onActivate } = createMenu(["Save"]);
      controller.open("first");
      press("s");
      controller.close();
      controller.open("first");
      press(" ");
      expect(onActivate).toHaveBeenCalledExactlyOnceWith(items[0], "space");
    });
  });

  describe("controls inside the panel", () => {
    const TEXT_KEYS = ["s", " ", "Backspace", "ArrowLeft", "ArrowRight", "Home", "End", "Enter"];
    const VERTICAL = ["ArrowUp", "ArrowDown"];
    const SINGLE_LINE = ["", "text", "search", "email", "password", "tel", "url"].map(
      (type) => `<input type="${type}">`,
    );
    const OWN_ARROWS = [
      "<textarea></textarea>",
      "<div contenteditable tabindex='0'></div>",
      "<select><option>S</option></select>",
      "<input type='number'>",
      "<input type='date'>",
      "<input type='datetime-local'>",
      "<input type='month'>",
      "<input type='time'>",
      "<input type='week'>",
      "<input type='range'>",
      "<input list='names'>",
    ];

    /** A menu whose first item has the control after it, or in it. The control has focus. */
    function setup(html: string, isInItem = false, options: Partial<MenuControllerOptions> = {}) {
      const menu = createMenu(["Open", "Save", "Sort"], options);
      const template = el({});
      template.innerHTML = html;
      const control = template.firstElementChild as HTMLElement;
      if (control.matches("[contenteditable]")) {
        // happy-dom does not implement it
        Object.defineProperty(control, "isContentEditable", { value: true });
      }
      if (isInItem) menu.items[0].append(control);
      else menu.items[0].after(control);
      menu.controller.open();
      control.focus();
      expect(document.activeElement).toBe(control);
      return { ...menu, control };
    }

    function expectLeftTo(control: HTMLElement, keys: string[]) {
      for (const key of keys) {
        expect(press(key).defaultPrevented, key).toBe(false);
        expect(document.activeElement, key).toBe(control);
      }
    }

    describe.each([false, true])("in an item: %s", (isInItem) => {
      it.each([...SINGLE_LINE, ...OWN_ARROWS, "<input readonly>"])(
        "leaves the keys that edit to %s",
        (html) => {
          const { control, controller, onActivate, onNavigateOut } = setup(html, isInItem);
          expectLeftTo(control, TEXT_KEYS);
          expect(onActivate).not.toHaveBeenCalled();
          expect(onNavigateOut).not.toHaveBeenCalled();
          expect(controller.isOpen).toBe(true);
        },
      );
    });

    it.each(SINGLE_LINE)("moves from %s to the items with the up and down arrows", (html) => {
      const { control, items } = setup(html);
      expect(press("ArrowDown").defaultPrevented).toBe(true);
      expect(document.activeElement).toBe(items[0]);
      control.focus();
      press("ArrowUp");
      expect(document.activeElement).toBe(items[2]);
    });

    it.each(OWN_ARROWS)("leaves the up and down arrows to %s", (html) => {
      expectLeftTo(setup(html).control, VERTICAL);
    });

    it.each([...SINGLE_LINE, ...OWN_ARROWS])("closes with Escape and Tab from %s", (html) => {
      const { control, controller, trigger } = setup(html);
      expect(press("Escape").defaultPrevented).toBe(true);
      expect(controller.isOpen).toBe(false);
      expect(document.activeElement).toBe(trigger);

      controller.open();
      control.focus();
      expect(press("Tab").defaultPrevented).toBe(false);
      expect(controller.isOpen).toBe(false);
    });

    it("leaves the up and down arrows with Shift to a field, to select text", () => {
      const { control } = setup("<input>");
      for (const key of VERTICAL)
        expect(press(key, { shiftKey: true }).defaultPrevented).toBe(false);
      expect(document.activeElement).toBe(control);
    });

    it("leaves the keys to an option that has the focus in an open select", () => {
      const option = setup("<select><option tabindex='0'>S</option></select>").control
        .firstElementChild as HTMLElement;
      option.focus();
      expect(document.activeElement).toBe(option);
      expectLeftTo(option, [...TEXT_KEYS, ...VERTICAL]);
    });

    // Safari ends the composition before the keydown, but still reports 229.
    it.each([{ isComposing: true }, { keyCode: 229 }])(
      "leaves every key to an input method, also outside the menu: %o",
      (init) => {
        const { control, controller } = setup("<input>");
        const outer = vi.fn();
        document.body.addEventListener("keydown", outer);
        for (const key of ["ArrowDown", "Enter", "Escape"]) {
          expect(press(key, init).defaultPrevented, key).toBe(false);
        }
        document.body.removeEventListener("keydown", outer);
        expect(document.activeElement).toBe(control);
        expect(controller.isOpen).toBe(true);
        // A dialog around the menu would close with this Escape.
        expect(outer).not.toHaveBeenCalled();
      },
    );

    it("finds a field in the shadow root of an element of the panel", () => {
      const { control } = setup("<div tabindex='0'></div>");
      const field = document.createElement("input");
      control.attachShadow({ mode: "open" }).append(field);
      const event = new KeyboardEvent("keydown", {
        key: "s",
        bubbles: true,
        composed: true,
        cancelable: true,
      });
      field.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(false);
    });

    it.each([
      ["<button>B</button>", [" ", "Enter"]],
      ["<div role='button' tabindex='0'>B</div>", [" ", "Enter"]],
      ["<summary tabindex='0'>B</summary>", [" ", "Enter"]],
      ...["button", "color", "file", "image", "reset", "submit"].map((type): [string, string[]] => [
        `<input type='${type}'>`,
        [" ", "Enter"],
      ]),
      ["<input type='checkbox'>", [" "]],
      ["<input type='radio'>", [" "]],
      ["<div role='checkbox' tabindex='0'></div>", [" "]],
      ["<div role='radio' tabindex='0'></div>", [" "]],
      ["<div role='switch' tabindex='0'></div>", [" "]],
      ["<a href='#a'>A</a>", ["Enter"]],
    ])("leaves the keys that press %s to it, and the others to the menu", (html, keys) => {
      for (const isInItem of [false, true]) {
        const { control, onActivate, items } = setup(html, isInItem);
        expectLeftTo(control, keys);
        expect(onActivate).not.toHaveBeenCalled();
        expect(press("End").defaultPrevented).toBe(true);
        expect(document.activeElement).toBe(items[2]);
      }
    });

    it("activates an item that is a button itself", () => {
      const { controller, content, onActivate } = createMenu([]);
      const item = document.createElement("button");
      item.setAttribute("role", "menuitem");
      content.append(item);
      controller.open("first");
      expect(press("Enter").defaultPrevented).toBe(true);
      expect(press(" ").defaultPrevented).toBe(true);
      expect(onActivate.mock.calls).toEqual([
        [item, "enter"],
        [item, "space"],
      ]);
    });

    describe("hover", () => {
      it.each([...SINGLE_LINE, ...OWN_ARROWS])("leaves focus in %s", (html) => {
        const { control, items } = setup(html);
        pointer("pointermove", items[1]);
        expect(document.activeElement).toBe(control);
        expect(highlighted()).toEqual([]);
      });

      it("still moves focus from a button", () => {
        const { items } = setup("<button>B</button>");
        pointer("pointermove", items[1]);
        expect(document.activeElement).toBe(items[1]);
      });

      it("leaves focus in a field in the shadow root of an element of the panel", () => {
        const { control, controller, items } = setup("<div tabindex='0'></div>");
        const field = document.createElement("input");
        control.attachShadow({ mode: "open" }).append(field);
        // Moving straight to the field would close the menu: happy-dom does not retarget events.
        control.blur();
        field.focus();
        pointer("pointermove", items[1]);
        expect(controller.isOpen).toBe(true);
        expect(document.activeElement).toBe(control);
      });

      it("takes focus from a field outside the panel", () => {
        const { controller, items } = createMenu(["A"]);
        const field = document.createElement("input");
        document.body.append(field);
        controller.open();
        field.focus();
        pointer("pointermove", items[0]);
        expect(document.activeElement).toBe(items[0]);
      });

      it("moves focus between the items of a menu in an editable element", () => {
        const { controller, items } = createMenu(["A", "B"]);
        for (const item of items) Object.defineProperty(item, "isContentEditable", { value: true });
        controller.open("first");
        pointer("pointermove", items[1]);
        expect(document.activeElement).toBe(items[1]);
      });

      it("opens a submenu without taking focus from a field around it", () => {
        const { root, share, shareTrigger } = createNestedMenus();
        const field = document.createElement("input");
        root.content.prepend(field);
        root.controller.open();
        field.focus();

        pointer("pointermove", shareTrigger);
        vi.advanceTimersByTime(500);
        expect(share.controller.isOpen).toBe(true);
        pointer("pointermove", share.items[0]);
        expect(document.activeElement).toBe(field);
      });

      it("does not close the submenu that has the field", () => {
        const { root, share, exportMenu, plain, exportTrigger } = createNestedMenus();
        const field = document.createElement("input");
        share.content.prepend(field);
        root.controller.open();
        share.controller.open();
        field.focus();

        pointer("pointerleave", share.content);
        for (const item of [plain, exportTrigger]) {
          pointer("pointermove", item);
          vi.advanceTimersByTime(500);
        }
        expect(share.controller.isOpen).toBe(true);
        expect(exportMenu.controller.isOpen).toBe(false);
        expect(document.activeElement).toBe(field);

        // The hover works again once focus is on an item.
        share.items[0].focus();
        pointer("pointermove", plain);
        vi.advanceTimersByTime(500);
        expect(share.controller.isOpen).toBe(false);
      });
    });
  });

  /** happy-dom has no layout: a panel whose `left: 0; top: 0` is at `origin`. */
  function layOutAt(content: HTMLElement, origin = { x: 0, y: 0 }) {
    content.getBoundingClientRect = () =>
      new DOMRect(
        origin.x + (parseFloat(content.style.left) || 0),
        origin.y + (parseFloat(content.style.top) || 0),
        content.offsetWidth,
        content.offsetHeight,
      );
  }

  describe("position", () => {
    // happy-dom reports a 1024 x 768 viewport.
    function open(
      placement: MenuControllerOptions["placement"],
      anchor: DOMRect,
      size: { width: number; height: number },
      setup?: (content: HTMLElement) => void,
      origin?: { x: number; y: number },
    ) {
      const { controller, content } = createMenu(["A"], { placement, anchor: () => anchor });
      Object.defineProperties(content, {
        offsetWidth: { value: size.width },
        offsetHeight: { value: size.height },
      });
      layOutAt(content, origin);
      setup?.(content);
      controller.open("none");
      return { left: content.style.left, top: content.style.top };
    }
    const size = { width: 200, height: 100 };
    const rtl = (content: HTMLElement) => {
      content.style.direction = "rtl";
    };

    it("places the panel below its anchor, or above when only that fits", () => {
      expect(open("bottom-start", new DOMRect(50, 10, 80, 20), size)).toEqual({
        left: "50px",
        top: "34px",
      });
      expect(open("bottom-start", new DOMRect(50, 700, 80, 20), size)).toEqual({
        left: "50px",
        top: "596px",
      });
    });

    it("places a submenu beside its anchor, or on the other side when only that fits", () => {
      expect(open("inline-end", new DOMRect(50, 10, 80, 20), size)).toEqual({
        left: "130px",
        top: "10px",
      });
      expect(open("inline-end", new DOMRect(900, 10, 80, 20), size)).toEqual({
        left: "700px",
        top: "10px",
      });
    });

    it("puts a corner of the panel at a point, without a gap", () => {
      const at = (x: number, y: number) => open("inline-end", new DOMRect(x, y, 0, 0), size);
      expect(at(300, 200)).toEqual({ left: "300px", top: "200px" });
      expect(at(1000, 700)).toEqual({ left: "800px", top: "600px" });
    });

    it("aligns a submenu to the bottom of its anchor when only that fits", () => {
      expect(open("inline-end", new DOMRect(50, 700, 80, 20), size)).toEqual({
        left: "130px",
        top: "620px",
      });
      expect(open("inline-end", new DOMRect(500, 700, 80, 20), size, rtl)).toEqual({
        left: "300px",
        top: "620px",
      });
    });

    it("keeps the default side when the panel is taller than the window and cannot scroll", () => {
      const tall = { width: 200, height: 2000 };
      const noScroll = (content: HTMLElement) => {
        content.style.overflowY = "visible";
      };
      const anchor = new DOMRect(50, 500, 80, 20);
      expect(open("bottom-start", anchor, tall, noScroll).top).toBe("524px");
      expect(open("inline-end", anchor, tall, noScroll)).toEqual({ left: "130px", top: "500px" });
    });

    it("aligns to the anchor's right edge when only that fits", () => {
      expect(open("bottom-start", new DOMRect(900, 10, 80, 20), size).left).toBe("780px");
    });

    it("aligns to the anchor's left edge in RTL when only that fits", () => {
      expect(open("bottom-start", new DOMRect(50, 10, 80, 20), size, rtl).left).toBe("50px");
    });

    it("moves into the window, next to its nearest edge, when neither alignment fits", () => {
      const wide = { width: 1000, height: 100 };
      expect(open("bottom-start", new DOMRect(500, 10, 80, 20), wide).left).toBe("20px");
      expect(open("bottom-start", new DOMRect(500, 10, 80, 20), wide, rtl).left).toBe("4px");
    });

    it("mirrors both placements in RTL", () => {
      expect(open("bottom-start", new DOMRect(500, 10, 80, 20), size, rtl).left).toBe("380px");
      expect(open("inline-end", new DOMRect(500, 10, 80, 20), size, rtl).left).toBe("300px");
      expect(open("inline-end", new DOMRect(50, 10, 80, 20), size, rtl).left).toBe("130px");
    });

    it("corrects where its containing block is", () => {
      const origin = { x: 42, y: -1 };
      const position = open("bottom-start", new DOMRect(50, 10, 80, 20), size, undefined, origin);
      expect(position).toEqual({ left: "8px", top: "35px" });
    });

    it("says where it is, for the CSS of the page", () => {
      const { controller, trigger, content } = createMenu(["A"]);
      layOutAt(content);
      Object.defineProperty(content, "offsetHeight", { value: 100 });
      trigger.getBoundingClientRect = () => new DOMRect(50, 700, 80, 20);
      controller.open("none");
      expect([content.dataset.side, content.dataset.align]).toEqual(["top", "start"]);
    });

    it("places the panel once more when it closes, and not when it goes with a scroll", () => {
      const { controller, trigger, content } = createMenu(["A"], { scroll: "close" });
      layOutAt(content);
      let height = 100;
      Object.defineProperty(content, "offsetHeight", { get: () => height });
      trigger.getBoundingClientRect = () => new DOMRect(0, 740, 80, 20);
      controller.open("none");
      expect(content.style.top).toBe("636px");

      height = 40;
      controller.close();
      expect(content.style.top).toBe("696px");

      controller.open("none");
      height = 100;
      window.dispatchEvent(new Event("scroll"));
      expect(controller.isOpen).toBe(false);
      expect(content.style.top).toBe("696px");
    });

    it("follows its trigger while open", () => {
      const { controller, trigger, content } = createMenu(["A"]);
      layOutAt(content);
      let top = 10;
      trigger.getBoundingClientRect = () => new DOMRect(0, top, 80, 20);
      controller.open("none");
      expect(content.style.top).toBe("34px");

      top = 60;
      vi.advanceTimersToNextFrame();
      expect(content.style.top).toBe("84px");

      top = 60;
      controller.close();
      top = 10;
      vi.advanceTimersToNextFrame();
      expect(content.style.top).toBe("84px");
    });
  });

  describe("staying in view", () => {
    // The padding box of a scroll container at (100, 50), inside a border of 1px.
    const AREA = new DOMRect(99, 49, 402, 302);
    let box: HTMLElement;

    beforeEach(() => {
      box = el({ style: "overflow: auto" });
      box.getBoundingClientRect = () => AREA;
      Object.defineProperties(box, {
        offsetWidth: { value: 402 },
        offsetHeight: { value: 302 },
        clientLeft: { value: 1 },
        clientTop: { value: 1 },
        clientWidth: { value: 400 },
        clientHeight: { value: 300 },
      });
      document.body.append(box);
    });

    /** Layout that follows `max-width` and `max-height`, for a panel of the given size. */
    function layOut(content: HTMLElement, size: { width: number; height: number }, parent = box) {
      const limited = (name: "max-width" | "max-height", value: number) =>
        Math.min(value, parseFloat(content.style.getPropertyValue(name)) || Infinity);
      Object.defineProperties(content, {
        offsetWidth: { configurable: true, get: () => limited("max-width", size.width) },
        offsetHeight: { configurable: true, get: () => limited("max-height", size.height) },
        offsetParent: { configurable: true, value: parent },
      });
      layOutAt(content, { x: 100, y: 50 });
      content.style.position = "absolute";
      parent.append(content);
    }

    function openAt(
      x: number,
      y: number,
      size: { width: number; height: number },
      options: Partial<MenuControllerOptions> = {},
      parent = box,
    ) {
      const menu = createMenu(["A"], {
        placement: "inline-end",
        anchor: () => new DOMRect(x, y, 0, 0),
        ...options,
      });
      layOut(menu.content, size, parent);
      menu.controller.open("none");
      return menu;
    }

    /** In viewport coordinates, which start at the padding box of the offset parent. */
    const placeOf = ({ style }: HTMLElement) => [
      parseFloat(style.left) + 100,
      parseFloat(style.top) + 50,
    ];
    const size = { width: 150, height: 120 };

    /** The page gets its styles back once the panel has faded out, which here takes no time. */
    async function exit() {
      for (let i = 0; i < 5; i++) await Promise.resolve();
    }

    it("opens on the side of the anchor that a scroll container does not clip", () => {
      expect(placeOf(openAt(200, 100, size).content)).toEqual([200, 100]);
      expect(placeOf(openAt(450, 300, size).content)).toEqual([300, 180]);
    });

    it("moves the panel into the container when it fits on neither side of the anchor", () => {
      const tall = { width: 150, height: 250 };
      expect(placeOf(openAt(200, 200, tall).content)).toEqual([200, 100]);
      // An anchor outside the container, such as the one of a menu opened from code.
      expect(placeOf(openAt(0, 0, size).content)).toEqual([100, 50]);
      expect(placeOf(openAt(900, 700, size).content)).toEqual([350, 230]);
    });

    it("limits a panel that is larger than the container", () => {
      const { content } = openAt(200, 200, { width: 900, height: 800 });
      expect(content.style.maxWidth).toBe("400px");
      expect(content.style.maxHeight).toBe("300px");
      expect(placeOf(content)).toEqual([100, 50]);
    });

    it("leaves the padding and the border out of the limit of a content-box panel", () => {
      const { controller, content } = openAt(200, 200, size);
      controller.close();
      layOut(content, { width: 150, height: 800 });
      // The rest of the 800px is padding and border.
      content.style.height = "780px";
      controller.open("none");
      expect(content.style.maxHeight).toBe("280px");
    });

    it("writes no limit on a panel that fits", () => {
      const { content } = openAt(200, 100, size);
      expect(content.style.maxWidth).toBe("");
      expect(content.style.maxHeight).toBe("");
    });

    // In a narrow root, the automatic width of the panel would depend on its position.
    describe("the room for the automatic width", () => {
      const ROOM = { marginRight: "-99999px", right: "auto" };
      const roomOf = ({ style }: HTMLElement) => ({
        marginRight: style.marginRight,
        right: style.right,
      });

      it.each(["close", "destroy"] as const)(
        "is there while open, and gone after %s()",
        async (end) => {
          const { controller, content } = openAt(200, 100, size);
          expect(roomOf(content)).toEqual(ROOM);
          controller[end]();
          await exit();
          expect(roomOf(content)).toEqual({ marginRight: "", right: "" });
        },
      );

      it("gives way to the styles of the page on close", async () => {
        const { controller, content } = openAt(200, 100, size);
        controller.close();
        await exit();
        content.style.margin = "8px";
        content.style.right = "0px";
        controller.open("none");
        expect(roomOf(content)).toEqual(ROOM);
        expect(content.style.marginLeft).toBe("8px");
        controller.close();
        await exit();
        expect(roomOf(content)).toEqual({ marginRight: "8px", right: "0px" });
      });

      it("comes back over what the page writes while open, which stays on close", async () => {
        const { controller, content } = openAt(200, 100, size);
        content.style.margin = "8px";
        vi.advanceTimersToNextFrame();
        expect(roomOf(content)).toEqual(ROOM);
        controller.close();
        await exit();
        expect(roomOf(content)).toEqual({ marginRight: "8px", right: "" });
      });
    });

    describe("the inline limit", () => {
      const tall = { width: 150, height: 800 };
      function openLimited(maxHeight = "") {
        const menu = createMenu(["A"], {
          placement: "inline-end",
          anchor: () => new DOMRect(200, 200, 0, 0),
        });
        layOut(menu.content, tall);
        menu.content.style.maxHeight = maxHeight;
        menu.controller.open("none");
        expect(menu.content.style.maxHeight).toBe("300px");
        return menu;
      }

      it.each(["close", "destroy"] as const)("is gone after %s()", async (end) => {
        const { controller, content } = openLimited();
        controller[end]();
        await exit();
        expect(content.style.maxHeight).toBe("");
      });

      it.each(["close", "destroy"] as const)(
        "gives way to the one of the page on %s()",
        async (end) => {
          const { controller, content } = openLimited("500px");
          controller[end]();
          await exit();
          expect(content.style.maxHeight).toBe("500px");
        },
      );

      describe("while the panel fades out", () => {
        function openAnimated() {
          const menu = openLimited("500px");
          let finish!: () => void;
          const finished = new Promise<void>((resolve) => (finish = resolve));
          menu.content.getAnimations = () => [{ finished } as unknown as Animation];
          const end = async () => {
            finish();
            for (let i = 0; i < 5; i++) await Promise.resolve();
          };
          return { ...menu, end };
        }

        it("stays until the end", async () => {
          const { controller, content, end } = openAnimated();
          controller.close();
          expect(content.style.maxHeight).toBe("300px");
          await end();
          expect(content.style.maxHeight).toBe("500px");
        });

        it("stays when the menu opens again, and is gone after the next time", async () => {
          const { controller, content, end } = openAnimated();
          controller.close();
          await exit();
          controller.open("none");
          await end();
          expect(content.style.maxHeight).toBe("300px");
          controller.close();
          await end();
          expect(content.style.maxHeight).toBe("500px");
        });

        it("stays until the end after destroy() too", async () => {
          const { controller, content, end } = openAnimated();
          controller.close();
          controller.destroy();
          expect(content.style.maxHeight).toBe("300px");
          await end();
          expect(content.style.maxHeight).toBe("500px");
        });
      });

      it("does not replace what the page wrote while the menu was open", async () => {
        const { controller, content } = openLimited("500px");
        content.style.maxHeight = "90px";
        vi.advanceTimersToNextFrame();
        controller.close();
        await exit();
        expect(content.style.maxHeight).toBe("90px");
      });

      it("is written again over a larger one of the page, which comes back on close", async () => {
        const { controller, content } = openLimited();
        content.style.maxHeight = "600px";
        vi.advanceTimersToNextFrame();
        expect(content.style.maxHeight).toBe("300px");
        controller.close();
        await exit();
        expect(content.style.maxHeight).toBe("600px");
      });

      it("of an earlier time does not come back", async () => {
        const { controller, content } = openLimited("500px");
        controller.close();
        await exit();
        content.style.maxHeight = "90px";
        controller.open("none");
        controller.close();
        await exit();
        expect(content.style.maxHeight).toBe("90px");
      });

      it("of an earlier time is not taken for the same value from the page", async () => {
        const { controller, content } = openLimited();
        controller.close();
        await exit();
        content.style.maxHeight = "300px";
        controller.open("none");
        controller.close();
        await exit();
        expect(content.style.maxHeight).toBe("300px");
      });

      it("is not written when no part of the container is visible", async () => {
        box.getBoundingClientRect = () => new DOMRect(99, 2000, 402, 302);
        const { content } = openAt(200, 200, tall);
        expect(content.style.maxHeight).toBe("");
      });
    });

    it("keeps the panel visible when it grows while open", () => {
      const { content } = openAt(200, 300, { width: 150, height: 40 });
      expect(placeOf(content)).toEqual([200, 300]);
      layOut(content, { width: 150, height: 800 });
      vi.advanceTimersToNextFrame();
      expect(content.style.maxHeight).toBe("300px");
      expect(placeOf(content)).toEqual([200, 50]);
    });

    it("places it again before it moves the focus, as its items can have changed", () => {
      const { controller, content, items } = openAt(200, 300, { width: 150, height: 40 });
      layOut(content, { width: 150, height: 800 });
      controller.focusItem(items[0]);
      expect(content.style.maxHeight).toBe("300px");
    });

    it("counts the container around a positioned ancestor, and the one around that", () => {
      const inner = el({});
      const outer = el({ style: "overflow: hidden" });
      outer.getBoundingClientRect = () => new DOMRect(0, 0, 1000, 250);
      Object.defineProperties(outer, {
        offsetWidth: { value: 1000 },
        offsetHeight: { value: 250 },
        clientWidth: { value: 1000 },
        clientHeight: { value: 250 },
      });
      box.before(outer);
      outer.append(box);
      box.append(inner);
      inner.getBoundingClientRect = () => new DOMRect(100, 50, 10, 10);
      const { content } = openAt(200, 200, size, {}, inner);
      expect(placeOf(content)).toEqual([200, 80]);
    });

    it("ignores the overflow of a static ancestor that the panel is not positioned in", () => {
      const clipping = el({ style: "overflow: hidden" });
      clipping.getBoundingClientRect = () => new DOMRect(100, 50, 60, 60);
      Object.defineProperties(clipping, {
        offsetWidth: { value: 60 },
        offsetHeight: { value: 60 },
        clientWidth: { value: 60 },
        clientHeight: { value: 60 },
      });
      const inner = el({ style: "position: absolute" });
      Object.defineProperty(inner, "offsetParent", { value: box });
      inner.getBoundingClientRect = () => new DOMRect(100, 50, 10, 10);
      box.append(clipping);
      clipping.append(inner);
      expect(placeOf(openAt(200, 100, size, {}, inner).content)).toEqual([200, 100]);
    });

    it("ignores the overflow of the body, which belongs to the viewport", () => {
      const root = document.documentElement;
      // happy-dom has no default computed overflow.
      root.style.overflowX = "visible";
      document.body.style.overflow = "hidden";
      const rect = vi.spyOn(document.body, "getBoundingClientRect");
      rect.mockReturnValue(new DOMRect(0, 0, 1024, 60));
      vi.spyOn(document.body, "clientWidth", "get").mockReturnValue(1024);
      vi.spyOn(document.body, "clientHeight", "get").mockReturnValue(60);
      const { content } = openAt(200, 100, size);
      document.body.style.overflow = "";
      root.style.overflowX = "";
      vi.restoreAllMocks();
      expect(placeOf(content)).toEqual([200, 100]);
    });

    it("ignores the overflow of a table row, which does not clip", () => {
      box.style.display = "table-row";
      expect(placeOf(openAt(450, 300, size).content)).toEqual([450, 300]);
    });

    /** happy-dom does not know every property, nor resolves a transform to a matrix. */
    function computeStyle(elements: Element[], values: Record<string, string | undefined>) {
      const getStyle = window.getComputedStyle.bind(window);
      vi.spyOn(window, "getComputedStyle").mockImplementation((target) => {
        const style = getStyle(target);
        if (!elements.includes(target)) return style;
        return new Proxy(style, {
          get: (_, key) => {
            const value: unknown = values[String(key)] ?? Reflect.get(style, key);
            return typeof value === "function" ? value.bind(style) : value;
          },
        });
      });
    }

    it.each([
      { transform: "matrix(1, 0, 0, 1, -20, 10.5)" },
      { transform: "none", rotate: "none", scale: "none", zoom: "1", clipPath: "none" },
      { rotate: "0deg", scale: "1" },
    ])("still counts an ancestor with %o", (style) => {
      computeStyle([box], { overflowX: "auto", overflowY: "auto", ...style });
      const { content } = openAt(450, 300, size);
      vi.restoreAllMocks();
      expect(placeOf(content)).toEqual([300, 180]);
    });

    it.each([{ contain: "paint" }, { contentVisibility: "auto" }])(
      "counts an ancestor with %o, whatever its overflow is",
      (style) => {
        computeStyle([box], { overflowX: "visible", overflowY: "visible", ...style });
        const { content } = openAt(450, 300, size);
        vi.restoreAllMocks();
        expect(placeOf(content)).toEqual([300, 180]);
      },
    );

    it("leaves the scrollbars of the window out", () => {
      box.style.overflowX = "visible";
      box.style.overflowY = "visible";
      const root = document.documentElement;
      vi.spyOn(root, "clientWidth", "get").mockReturnValue(1009);
      vi.spyOn(root, "clientHeight", "get").mockReturnValue(753);
      const { content } = openAt(870, 640, size);
      vi.restoreAllMocks();
      expect(placeOf(content)).toEqual([720, 520]);
    });

    it("takes no more than the window when the root element is taller, as in quirks mode", () => {
      box.style.overflowX = "visible";
      box.style.overflowY = "visible";
      vi.spyOn(document.documentElement, "clientHeight", "get").mockReturnValue(3000);
      const { content } = openAt(200, 700, size);
      vi.restoreAllMocks();
      expect(placeOf(content)).toEqual([200, 580]);
    });

    it("counts a container in the shadow root that the menu is slotted into", () => {
      const slot = el({});
      box.append(slot);
      const host = el({ style: "position: static" });
      document.body.append(host);
      Object.defineProperty(host, "assignedSlot", { value: slot });
      const { content } = openAt(450, 300, size, {}, host);
      host.getBoundingClientRect = () => new DOMRect(100, 50, 10, 10);
      vi.advanceTimersToNextFrame();
      expect(placeOf(content)).toEqual([300, 180]);
    });

    it("counts a container around the shadow root that the menu is in", () => {
      const host = el({});
      box.append(host);
      const inner = el({ style: "position: static" });
      host.attachShadow({ mode: "open" }).append(inner);
      inner.getBoundingClientRect = () => new DOMRect(100, 50, 10, 10);
      const { content } = openAt(450, 300, size, {}, inner);
      expect(placeOf(content)).toEqual([300, 180]);
    });

    describe("focus on an item", () => {
      const ITEM_HEIGHT = 50;

      function openWithItems(count: number) {
        const menu = createMenu(
          Array.from({ length: count }, (_, i) => `Item ${i}`),
          {
            placement: "inline-end",
            anchor: () => new DOMRect(200, 60, 0, 0),
          },
        );
        const { content, items } = menu;
        layOut(content, { width: 150, height: count * ITEM_HEIGHT });
        Object.defineProperty(content, "clientHeight", { get: () => content.offsetHeight });
        const top = () => placeOf(content)[1];
        items.forEach((item, i) => {
          item.getBoundingClientRect = () =>
            new DOMRect(200, top() + i * ITEM_HEIGHT - content.scrollTop, 150, ITEM_HEIGHT);
        });
        const focus = vi.spyOn(HTMLElement.prototype, "focus");
        menu.controller.open("first");
        return { ...menu, focus };
      }
      const scrolled = { preventScroll: false };
      const still = { preventScroll: true };
      afterEach(() => vi.restoreAllMocks());

      it("scrolls the panel and nothing else", () => {
        const { content, focus } = openWithItems(20);
        expect(focus).toHaveBeenLastCalledWith(still);
        expect(content.scrollTop).toBe(0);
        press("End");
        expect(focus).toHaveBeenLastCalledWith(still);
        expect(content.scrollTop).toBe(700);
        press("Home");
        expect(focus).toHaveBeenLastCalledWith(still);
        expect(content.scrollTop).toBe(0);
      });

      // As the browser does. A sticky label or footer covers that part of the panel.
      it.each(["scroll-padding of the panel", "scroll-margin of the item"])(
        "leaves room for the %s",
        (kind) => {
          const { content, items } = openWithItems(20);
          expect(content.scrollTop).toBe(0);
          const isPadding = kind.startsWith("scroll-padding");
          const name = isPadding ? "scrollPadding" : "scrollMargin";
          computeStyle(isPadding ? [content] : items, {
            [`${name}Top`]: "32px",
            [`${name}Bottom`]: "42px",
          });
          // The panel is 300px high: items 0 to 5.
          for (let i = 0; i < 5; i++) press("ArrowDown");
          expect(content.scrollTop).toBe(42);
          press("End");
          expect(content.scrollTop).toBe(742);
          for (let i = 0; i < 5; i++) press("ArrowUp");
          expect(content.scrollTop).toBe(668);
        },
      );

      it("leaves a scroll-padding in percent to the browser", () => {
        const { content, focus } = openWithItems(20);
        computeStyle([content], { scrollPaddingTop: "10%" });
        press("End");
        expect(focus).toHaveBeenLastCalledWith(scrolled);
      });

      // The menu must not stay open with the focused item out of view.
      it("scrolls the ancestors when the panel cannot scroll to the item", () => {
        const { content, focus } = openWithItems(20);
        Object.defineProperty(content, "scrollTop", { get: () => 0, set: () => {} });
        press("End");
        expect(focus).toHaveBeenLastCalledWith(scrolled);
      });

      it("scrolls the ancestors when the panel does not fit in the container", () => {
        const { content, focus } = openWithItems(20);
        // As with a `max-height` that is `!important`.
        Object.defineProperty(content, "offsetHeight", { value: 400 });
        vi.advanceTimersToNextFrame();
        press("ArrowDown");
        expect(focus).toHaveBeenLastCalledWith(scrolled);
      });

      it("scrolls the ancestors when no part of the container is visible", () => {
        box.getBoundingClientRect = () => new DOMRect(99, 2000, 402, 302);
        const { focus } = openWithItems(3);
        expect(focus).toHaveBeenLastCalledWith(scrolled);
      });
    });

    it("has no use for the deprecated option", () => {
      const place = (keepVisible: boolean) => {
        const { content } = openAt(450, 300, { width: 150, height: 800 }, { keepVisible });
        return [...placeOf(content), content.style.maxHeight];
      };
      expect(place(false)).toEqual([300, 50, "300px"]);
      expect(place(true)).toEqual(place(false));
    });
  });

  describe("destroy()", () => {
    it("stops reacting to events and timers while open", () => {
      const { root, share, shareTrigger, plain } = createNestedMenus();
      const outside = el({ tabindex: "0" });
      document.body.append(outside);
      root.controller.open("first");
      pointer("pointermove", shareTrigger);
      share.controller.destroy();
      root.controller.destroy();
      const callbacks = [
        root.onOpenChange,
        root.onHighlight,
        root.onActivate,
        root.onNavigateOut,
        share.onOpenChange,
      ];
      callbacks.forEach((callback) => callback.mockClear());

      press("ArrowRight");
      plain.click();
      pointer("pointerdown", outside);
      outside.focus();
      vi.advanceTimersByTime(1000);
      root.controller.open("first");

      for (const callback of callbacks) expect(callback).not.toHaveBeenCalled();
      expect(root.controller.isOpen).toBe(false);
      expect(highlighted()).toEqual([]);
    });

    it("destroys its submenus without callbacks", () => {
      const { root, share, exportMenu, exportTrigger } = createNestedMenus();
      root.controller.open("first");
      share.controller.open("none");
      pointer("pointermove", exportTrigger);
      share.onOpenChange.mockClear();
      const getRect = vi.spyOn(share.trigger, "getBoundingClientRect");

      root.controller.destroy();
      vi.advanceTimersByTime(1000);

      expect(share.controller.isOpen).toBe(false);
      expect(getRect).not.toHaveBeenCalled();
      expect(share.onOpenChange).not.toHaveBeenCalled();
      expect(exportMenu.onOpenChange).not.toHaveBeenCalled();
      expect(() => share.controller.destroy()).not.toThrow();
    });

    it("turns the trigger of a destroyed submenu back into a plain item", () => {
      const { root, share, shareTrigger } = createNestedMenus();
      root.controller.open("first");
      share.controller.destroy();
      shareTrigger.click();
      expect(root.onActivate).toHaveBeenCalledExactlyOnceWith(shareTrigger, "pointer");
    });
  });
});

describe("Typeahead", () => {
  const candidates = ["New", "Share", "  Save\n as", "Sort"].map((text) => el({}, text));
  const [newItem, share, save, sort] = candidates;
  let typeahead: Typeahead;

  beforeEach(() => {
    typeahead = new Typeahead();
  });

  it("narrows as characters arrive, ignoring case", () => {
    expect(typeahead.search("S", candidates, newItem)).toBe(share);
    expect(typeahead.search("a", candidates, share)).toBe(save);
    expect(typeahead.search("v", candidates, save)).toBe(save);
    expect(typeahead.search("x", candidates, save)).toBeNull();
  });

  it("cycles through matches when a character repeats", () => {
    const visited = [share, save, sort, share];
    let current: HTMLElement | null = null;
    for (const expected of visited) {
      current = typeahead.search("s", candidates, current);
      expect(current).toBe(expected);
    }
  });

  it("starts over 500 ms after the last character", () => {
    typeahead.search("s", candidates, null);
    vi.advanceTimersByTime(499);
    expect(typeahead.isSearching).toBe(true);
    typeahead.search("a", candidates, share);
    vi.advanceTimersByTime(499);
    expect(typeahead.isSearching).toBe(true);
    vi.advanceTimersByTime(1);
    expect(typeahead.isSearching).toBe(false);
    expect(typeahead.search("n", candidates, save)).toBe(newItem);
  });

  it("does not start a search with Space or a named key", () => {
    expect(typeahead.search(" ", candidates, null)).toBeNull();
    expect(typeahead.search("Shift", candidates, null)).toBeNull();
    expect(typeahead.isSearching).toBe(false);
  });

  it("forgets the search on reset", () => {
    typeahead.search("s", candidates, null);
    typeahead.reset();
    expect(typeahead.isSearching).toBe(false);
    expect(typeahead.search("n", candidates, share)).toBe(newItem);
  });
});
