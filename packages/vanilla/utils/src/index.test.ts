import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import {
  uid,
  FocusTrap,
  RovingTabindex,
  HeadlessElement,
  getScrollParents,
  startPositionLoop,
} from "./index.js";
import { customElement } from "./custom-element.js";

@customElement("test-aborter")
class TestAborter extends HeadlessElement {}

describe("Utils", () => {
  describe("uid", () => {
    it("should generate a unique ID with default prefix", () => {
      const id = uid();
      expect(id).toMatch(/^hp-[a-f0-9-]{36}$/);
    });

    it("should generate a unique ID with custom prefix", () => {
      const id = uid("custom");
      expect(id).toMatch(/^custom-[a-f0-9-]{36}$/);
    });

    it("should generate different IDs on multiple calls", () => {
      const id1 = uid();
      const id2 = uid();
      expect(id1).not.toBe(id2);
    });
  });

  describe("RovingTabindex", () => {
    it("should handle arrow navigation", () => {
      const elements = [
        document.createElement("button"),
        document.createElement("button"),
        document.createElement("button"),
      ];

      const onSelect = vi.fn();
      const roving = new RovingTabindex(elements, onSelect);

      // Test right arrow
      const event = new KeyboardEvent("keydown", { key: "ArrowRight" });
      roving.handleKeyDown(event, elements[0]);

      expect(onSelect).toHaveBeenCalledWith(elements[1]);
    });

    it("should handle home/end navigation", () => {
      const elements = [
        document.createElement("button"),
        document.createElement("button"),
        document.createElement("button"),
      ];

      const onSelect = vi.fn();
      const roving = new RovingTabindex(elements, onSelect);

      // Test end key
      const endEvent = new KeyboardEvent("keydown", { key: "End" });
      roving.handleKeyDown(endEvent, elements[0]);

      expect(onSelect).toHaveBeenCalledWith(elements[2]);

      // Test home key
      const homeEvent = new KeyboardEvent("keydown", { key: "Home" });
      roving.handleKeyDown(homeEvent, elements[2]);

      expect(onSelect).toHaveBeenCalledWith(elements[0]);
    });

    it("should update elements list", () => {
      const elements1 = [document.createElement("button")];
      const elements2 = [document.createElement("button"), document.createElement("button")];

      const onSelect = vi.fn();
      const roving = new RovingTabindex(elements1, onSelect);

      roving.updateElements(elements2);

      const event = new KeyboardEvent("keydown", { key: "ArrowRight" });
      roving.handleKeyDown(event, elements2[0]);

      expect(onSelect).toHaveBeenCalledWith(elements2[1]);
    });
  });

  describe("FocusTrap", () => {
    it("skips hidden inputs when moving focus with Tab", () => {
      const container = document.createElement("div");
      container.innerHTML =
        '<input type="hidden"><button id="a"></button><input type="hidden"><input id="b"><input type="hidden">';
      document.body.append(container);
      // Browsers do not focus hidden inputs, but happy-dom does.
      for (const input of container.querySelectorAll<HTMLElement>("input[type=hidden]")) {
        input.focus = () => {};
      }
      const trap = new FocusTrap(container);
      const tab = (shiftKey = false) => {
        document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", shiftKey }));
        return document.activeElement?.id;
      };

      trap.activate();
      expect(document.activeElement?.id).toBe("a");
      expect([tab(), tab(), tab(true), tab(true)]).toEqual(["b", "a", "b", "a"]);
      trap.deactivate();
      container.remove();
    });

    it("keeps Tab inside a container with nothing to focus", () => {
      const container = document.createElement("div");
      container.innerHTML = '<input type="hidden">';
      document.body.append(container);
      const trap = new FocusTrap(container);
      const event = new KeyboardEvent("keydown", { key: "Tab", cancelable: true });

      trap.activate();
      expect(() => trap["_handleKeyDown"](event)).not.toThrow();
      expect(event.defaultPrevented).toBe(true);
      trap.deactivate();
      container.remove();
    });
  });

  describe("FocusTrap tab stops", () => {
    let container: HTMLElement;
    let outside: HTMLButtonElement;
    let traps: FocusTrap[] = [];

    const find = (id: string) => container.querySelector<HTMLElement>(`#${id}`)!;
    const trapFocusIn = (element: HTMLElement) => {
      const trap = new FocusTrap(element);
      traps.push(trap);
      trap.activate();
      return trap;
    };
    // Browsers do not focus hidden, inert or disabled elements, but happy-dom does.
    const refuseFocus = (...ids: string[]) => {
      for (const id of ids) find(id).focus = () => {};
    };
    const mount = (html: string, unfocusable: string[] = []) => {
      container = document.createElement("div");
      container.innerHTML = html;
      document.body.append(container);
      refuseFocus(...unfocusable);
      trapFocusIn(container);
    };
    // Inside a shadow root, document.activeElement is only the host.
    const focusedId = () => {
      let focused = document.activeElement;
      while (focused?.shadowRoot?.activeElement) focused = focused.shadowRoot.activeElement;
      return focused?.id;
    };
    const press = (shiftKey: boolean) => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", shiftKey }));
      return focusedId();
    };
    const tab = () => press(false);
    const shiftTab = () => press(true);
    const focus = (id: string) => find(id).focus();
    // What is left when the focused element is removed, disabled or blurred from code.
    const leaveFocusOnBody = () => {
      (document.activeElement as HTMLElement).blur();
      expect(document.activeElement).toBe(document.body);
    };
    const setTabindex = (id: string, value: string) => find(id).setAttribute("tabindex", value);

    beforeEach(() => {
      outside = document.createElement("button");
      outside.id = "outside";
      document.body.append(outside);
    });

    afterEach(() => {
      for (const trap of traps.reverse()) trap.deactivate();
      traps = [];
      container.remove();
      outside.remove();
    });

    it.each([
      ["a button", '<button id="x" tabindex="-1"></button>'],
      ["an input", '<input id="x" tabindex="-1">'],
      ["a select", '<select id="x" tabindex="-1"></select>'],
      ["a textarea", '<textarea id="x" tabindex="-1"></textarea>'],
      ["a link", '<a id="x" href="#" tabindex="-1"></a>'],
      ["an editable element", '<div id="x" contenteditable="true" tabindex="-1"></div>'],
      ["a button with another negative value", '<button id="x" tabindex="-2"></button>'],
      ["a button with a padded value", '<button id="x" tabindex=" -1"></button>'],
      ["a generic element with another negative value", '<div id="x" tabindex="-2"></div>'],
    ])("skips %s out of the Tab order", (_name, control) => {
      mount(`<button id="a"></button>${control}<button id="b"></button>`);

      expect(document.activeElement?.id).toBe("a");
      expect([tab(), tab(), tab()]).toEqual(["b", "a", "b"]);
      expect([shiftTab(), shiftTab(), shiftTab()]).toEqual(["a", "b", "a"]);
    });

    it("does not start on, or wrap to, a control out of the Tab order", () => {
      mount(
        '<button id="x" tabindex="-1"></button><button id="a"></button>' +
          '<button id="b"></button><button id="y" tabindex="-1"></button>',
      );

      expect(document.activeElement?.id).toBe("a");
      expect(shiftTab()).toBe("b");
      expect(tab()).toBe("a");
    });

    it("keeps the elements that are in the Tab order", () => {
      mount(
        '<div id="a" tabindex="0"></div><button id="b" tabindex="0"></button>' +
          '<input id="c" tabindex="1"><div id="d" contenteditable="true"></div>',
      );

      expect(document.activeElement?.id).toBe("a");
      expect([tab(), tab(), tab(), tab()]).toEqual(["b", "c", "d", "a"]);
    });

    it("leaves focus on a control out of the Tab order that is focused from code or a click", () => {
      mount(
        '<button id="a"></button><button id="x" tabindex="-1"></button><button id="b"></button>',
      );

      focus("x");
      find("x").click();

      expect(document.activeElement?.id).toBe("x");
    });

    it("continues from a focused control that is out of the Tab order", () => {
      mount(
        '<button id="a"></button><button id="x" tabindex="-1"></button><button id="b"></button>',
      );

      focus("x");
      expect(tab()).toBe("b");
      focus("x");
      expect(shiftTab()).toBe("a");
    });

    it("continues from a focused container that holds tab stops", () => {
      mount(
        '<button id="a"></button><div id="panel" tabindex="-1"><button id="b"></button></div>' +
          '<button id="c"></button>',
      );

      focus("panel");
      expect(tab()).toBe("b");
      focus("panel");
      expect(shiftTab()).toBe("a");
    });

    it("wraps from a focused control that is out of the Tab order at either end", () => {
      mount(
        '<button id="x" tabindex="-1"></button><button id="a"></button>' +
          '<button id="b"></button><button id="y" tabindex="-1"></button>',
      );

      focus("y");
      expect(tab()).toBe("a");
      focus("x");
      expect(shiftTab()).toBe("b");
    });

    it("follows a tab stop that moves while the trap is active", () => {
      mount(
        '<button id="r1" tabindex="0"></button><button id="r2" tabindex="-1"></button>' +
          '<button id="b"></button>',
      );
      // What a roving tabindex does when an arrow key moves to the second item.
      setTabindex("r1", "-1");
      setTabindex("r2", "0");
      focus("r2");

      expect([tab(), tab()]).toEqual(["b", "r2"]);
      expect([shiftTab(), shiftTab()]).toEqual(["b", "r2"]);
    });

    it("brings focus that left the container back to the first tab stop", () => {
      mount(
        '<button id="r1" tabindex="0"></button><button id="r2" tabindex="-1"></button>' +
          '<button id="b"></button>',
      );
      setTabindex("r1", "-1");
      setTabindex("r2", "0");

      outside.focus();

      expect(document.activeElement?.id).toBe("r2");
    });

    it("starts on a control out of the Tab order when the container has no tab stop", () => {
      mount(
        '<p>Text</p><button id="x" tabindex="-1"></button><button id="y" tabindex="-1"></button>',
      );

      expect(document.activeElement?.id).toBe("x");
      expect([tab(), shiftTab()]).toEqual(["x", "x"]);
    });

    it("brings focus back to a control out of the Tab order when the container has no tab stop", () => {
      mount('<div id="x" tabindex="-1"></div>');

      outside.focus();

      expect(document.activeElement?.id).toBe("x");
    });

    it("brings focus in on Tab when it is outside and the container has no tab stop", () => {
      mount('<button id="x" tabindex="-1"></button>');
      find("x").blur();
      expect(document.activeElement).toBe(document.body);

      expect(tab()).toBe("x");
    });

    it("focuses the container when nothing in it takes the focus, and gives it back", () => {
      outside.focus();
      container = document.createElement("div");
      container.innerHTML = "<p>Text</p>";
      document.body.append(container);
      const focus = vi.spyOn(container, "focus");
      const trap = trapFocusIn(container);

      expect(document.activeElement).toBe(container);
      // The page stays where the user left it.
      expect(focus).toHaveBeenCalledWith({ preventScroll: true });
      trap.deactivate();
      expect(document.activeElement?.id).toBe("outside");
      expect(container.hasAttribute("tabindex")).toBe(false);
    });

    it("brings focus that left back to the container when nothing in it takes the focus", () => {
      mount("<p>Text</p>");
      outside.focus();
      expect(document.activeElement).toBe(container);

      leaveFocusOnBody();
      tab();
      expect(document.activeElement).toBe(container);
    });

    it("leaves focus where it was when its container does not take it either", () => {
      outside.focus();
      container = document.createElement("div");
      document.body.append(container);
      // An inert container, which happy-dom would focus.
      container.focus = () => {};
      trapFocusIn(container);

      expect(document.activeElement?.id).toBe("outside");
    });

    describe("when its text is clicked", () => {
      // A click on text focuses the nearest focusable element around it. happy-dom
      // does not move the focus on a click, so these tests focus that element.
      it("makes its container focusable while it is active", () => {
        mount('<p>Text</p><button id="a"></button>');
        expect(container.getAttribute("tabindex")).toBe("-1");

        traps[0].deactivate();

        expect(container.hasAttribute("tabindex")).toBe(false);
      });

      it("keeps the tabindex that its container already has", () => {
        container = document.createElement("div");
        container.setAttribute("tabindex", "0");
        container.innerHTML = '<button id="a"></button>';
        document.body.append(container);
        const trap = trapFocusIn(container);
        expect(container.getAttribute("tabindex")).toBe("0");

        trap.deactivate();

        expect(container.getAttribute("tabindex")).toBe("0");
      });

      it("leaves the focus on its container", () => {
        mount('<p>Text</p><button id="a"></button><button id="b"></button>');

        container.focus();

        expect(document.activeElement).toBe(container);
      });

      it("goes from its container to the first tab stop on Tab and to the last on Shift+Tab", () => {
        mount(
          '<p>Text</p><button id="a"></button><button id="b"></button><button id="c"></button>',
        );

        container.focus();
        expect(tab()).toBe("a");
        container.focus();
        expect(shiftTab()).toBe("c");
      });
    });

    describe("with elements that cannot take focus", () => {
      it("skips a tab stop that cannot take focus", () => {
        mount('<button id="a"></button><button id="h"></button><button id="b"></button>', ["h"]);

        expect([tab(), tab(), tab()]).toEqual(["b", "a", "b"]);
        expect([shiftTab(), shiftTab(), shiftTab()]).toEqual(["a", "b", "a"]);
      });

      it("skips several of them in a row, in both directions", () => {
        mount(
          '<button id="a"></button><button id="h1"></button><button id="h2"></button>' +
            '<button id="b"></button><button id="c"></button>',
          ["h1", "h2"],
        );

        expect([tab(), tab(), tab()]).toEqual(["b", "c", "a"]);
        expect([shiftTab(), shiftTab(), shiftTab()]).toEqual(["c", "b", "a"]);
      });

      it("wraps around past them at both ends", () => {
        mount(
          '<button id="h1"></button><button id="a"></button>' +
            '<button id="b"></button><button id="h2"></button>',
          ["h1", "h2"],
        );

        expect([tab(), tab()]).toEqual(["b", "a"]);
        expect([shiftTab(), shiftTab()]).toEqual(["b", "a"]);
      });

      it("skips one that is added while the trap is active", () => {
        mount('<button id="a"></button><button id="b"></button>');
        find("a").insertAdjacentHTML("afterend", '<button id="h"></button>');
        refuseFocus("h");

        expect([tab(), tab()]).toEqual(["b", "a"]);
        expect([shiftTab(), shiftTab()]).toEqual(["b", "a"]);
      });

      it("starts on the first tab stop that takes focus", () => {
        mount('<button id="h"></button><button id="a"></button>', ["h"]);

        expect(document.activeElement?.id).toBe("a");
      });

      it("starts on a control out of the Tab order when no tab stop takes focus", () => {
        mount('<button id="h"></button><button id="x" tabindex="-1"></button>', ["h"]);

        expect(document.activeElement?.id).toBe("x");
      });

      it("brings focus that left the container back to the first tab stop that takes it", () => {
        mount('<button id="h"></button><button id="a"></button>', ["h"]);

        outside.focus();

        expect(document.activeElement?.id).toBe("a");
      });

      it("stops trying when no tab stop takes focus", () => {
        outside.focus();
        mount('<button id="h1"></button><button id="h2"></button>', ["h1", "h2"]);

        for (const press of [tab, shiftTab]) {
          press();
          expect(document.activeElement).toBe(container);
        }
      });

      it("stops on a tab stop that passes the focus on to another element", () => {
        mount(
          '<button id="a"></button><div id="group" tabindex="0">' +
            '<button id="x" tabindex="-1"></button></div><button id="b"></button>',
        );
        find("group").focus = () => find("x").focus();

        expect([tab(), tab()]).toEqual(["x", "b"]);
        expect([shiftTab(), shiftTab()]).toEqual(["x", "a"]);
      });
    });

    it("gives up when other code takes the focus back every time", () => {
      mount('<button id="a"></button><button id="b"></button>');
      const takeFocusBack = (event: Event) => {
        if (container.contains(event.target as Node)) outside.focus();
      };
      document.addEventListener("focusin", takeFocusBack);

      try {
        focus("b");
      } finally {
        document.removeEventListener("focusin", takeFocusBack);
      }

      expect(document.activeElement?.id).toBe("outside");
    });

    describe("with focus handlers of the page", () => {
      const THREE = '<button id="a"></button><button id="b"></button><button id="c"></button>';

      it("stays on the first tab stop when it already has the focus", () => {
        container = document.createElement("div");
        container.innerHTML = THREE;
        document.body.append(container);
        focus("a");
        const onFocusB = vi.fn();
        find("b").addEventListener("focus", onFocusB);

        trapFocusIn(container);

        expect(document.activeElement?.id).toBe("a");
        expect(onFocusB).not.toHaveBeenCalled();
      });

      it("stops at a tab stop that takes the focus and sends it back", () => {
        mount(THREE);
        find("b").addEventListener("focus", () => focus("a"));
        const onFocusC = vi.fn();
        find("c").addEventListener("focus", onFocusC);

        expect(tab()).toBe("a");
        expect(onFocusC).not.toHaveBeenCalled();
      });

      it("stops when the focused element does not let the focus go", () => {
        // A browser leaves the focus on an element that takes it back in its blur
        // handler: the next tab stop gets no focus event, the first one gets another.
        mount(THREE);
        find("b").focus = () => find("a").dispatchEvent(new FocusEvent("focus"));
        const onFocusC = vi.fn();
        find("c").addEventListener("focus", onFocusC);

        expect(tab()).toBe("a");
        expect(onFocusC).not.toHaveBeenCalled();
      });

      it("brings the focus back when a tab stop sends it outside", () => {
        mount(THREE);
        find("b").addEventListener("focus", () => outside.focus());

        expect(tab()).toBe("a");
      });
    });

    describe("when a handler of the page deactivates it during a move", () => {
      const THREE = '<button id="a"></button><button id="b"></button><button id="c"></button>';
      let trap: FocusTrap;

      // The trap gives the focus back to `outside` when it is deactivated.
      const mountFrom = (html: string) => {
        outside.focus();
        container = document.createElement("div");
        container.innerHTML = html;
        document.body.append(container);
        trap = trapFocusIn(container);
      };

      it("leaves the focus alone when the next tab stop deactivates it on focus", () => {
        mountFrom(THREE);
        find("c").addEventListener("focus", () => trap.deactivate());
        focus("b");

        expect(tab()).toBe("outside");
      });

      it("leaves the focus alone when the focused element deactivates it on blur", () => {
        // In a browser the blur handler of the focused element runs inside the focus()
        // call of the next tab stop. The focus it moves stays where the handler put it,
        // so the next tab stop does not get it.
        mountFrom(THREE);
        focus("b");
        find("c").focus = () => trap.deactivate();

        expect(tab()).toBe("outside");
      });

      it("does not go on to a control out of the Tab order", () => {
        mountFrom('<button id="a"></button><button id="x" tabindex="-1"></button>');
        find("a").focus = () => trap.deactivate();
        const onFocusX = vi.fn();
        find("x").addEventListener("focus", onFocusX);

        // Focus leaves the container, and the trap tries to bring it back.
        outside.focus();

        expect(document.activeElement?.id).toBe("outside");
        expect(onFocusX).not.toHaveBeenCalled();
      });
    });

    describe("inside a shadow root", () => {
      let host: HTMLElement;

      const mountInShadow = (html: string, unfocusable: string[] = []) => {
        host = document.createElement("div");
        document.body.append(host);
        host.attachShadow({ mode: "open" }).innerHTML = `<div>${html}</div>`;
        container = host.shadowRoot!.firstElementChild as HTMLElement;
        refuseFocus(...unfocusable);
      };

      afterEach(() => host.remove());

      it("moves between the tab stops", () => {
        mountInShadow(
          '<button id="a"></button><button id="b"></button>' +
            '<button id="x" tabindex="-1"></button><button id="c"></button>',
        );
        trapFocusIn(container);

        expect(focusedId()).toBe("a");
        expect([tab(), tab(), tab()]).toEqual(["b", "c", "a"]);
        expect([shiftTab(), shiftTab(), shiftTab()]).toEqual(["c", "b", "a"]);
      });

      it("skips a tab stop that cannot take focus", () => {
        mountInShadow('<button id="h"></button><button id="a"></button><button id="b"></button>', [
          "h",
        ]);
        trapFocusIn(container);

        expect(focusedId()).toBe("a");
        expect([tab(), tab()]).toEqual(["b", "a"]);
      });

      it("stays on the first tab stop when it already has the focus", () => {
        mountInShadow('<button id="a"></button><button id="b"></button>');
        focus("a");
        trapFocusIn(container);

        expect(focusedId()).toBe("a");
      });

      it("continues from a focused control that is out of the Tab order", () => {
        mountInShadow(
          '<button id="a"></button><button id="x" tabindex="-1"></button><button id="b"></button>',
        );
        trapFocusIn(container);

        focus("x");
        expect(tab()).toBe("b");
        focus("x");
        expect(shiftTab()).toBe("a");
      });

      it("starts on a control out of the Tab order when the container has no tab stop", () => {
        mountInShadow(
          '<button id="x" tabindex="-1"></button><button id="y" tabindex="-1"></button>',
        );
        trapFocusIn(container);

        expect(focusedId()).toBe("x");
        expect([tab(), shiftTab()]).toEqual(["x", "x"]);
      });

      it("brings focus that left the shadow root back", () => {
        mountInShadow('<button id="a"></button><button id="b"></button>');
        trapFocusIn(container);
        focus("b");

        outside.focus();

        expect(focusedId()).toBe("a");
      });

      it("returns the focus to the element that had it, inside the shadow root", () => {
        mountInShadow('<button id="a"></button>');
        const opener = document.createElement("button");
        opener.id = "opener";
        host.shadowRoot!.prepend(opener);
        opener.focus();
        const trap = trapFocusIn(container);

        trap.deactivate();

        expect(focusedId()).toBe("opener");
      });

      it("leaves Tab to a trap nested in it, in the same shadow root", () => {
        mountInShadow(
          '<button id="o1"></button><div id="inner"><button id="i1"></button>' +
            '<button id="i2"></button></div><button id="o2"></button>',
        );
        trapFocusIn(container);
        trapFocusIn(find("inner"));

        expect(focusedId()).toBe("i1");
        expect([tab(), tab()]).toEqual(["i2", "i1"]);
        expect([shiftTab(), shiftTab()]).toEqual(["i2", "i1"]);
      });

      it("leaves the focus inside the shadow root of one of its children", () => {
        mount('<button id="a"></button><div id="child"></div><button id="b"></button>');
        host = find("child");
        host.attachShadow({ mode: "open" }).innerHTML = '<button id="s1"></button>';

        host.shadowRoot!.querySelector<HTMLElement>("#s1")!.focus();

        expect(focusedId()).toBe("s1");
      });

      it("leaves Tab to a trap nested in the shadow root of one of its children", () => {
        mount('<button id="o1"></button><div id="child"></div><button id="o2"></button>');
        host = find("child");
        host.attachShadow({ mode: "open" }).innerHTML =
          '<div id="inner"><button id="i1"></button><button id="i2"></button></div>';
        trapFocusIn(host.shadowRoot!.querySelector<HTMLElement>("#inner")!);

        expect(focusedId()).toBe("i1");
        expect([tab(), tab()]).toEqual(["i2", "i1"]);
        expect([shiftTab(), shiftTab()]).toEqual(["i2", "i1"]);
      });

      it("brings focus back into a trap nested in the shadow root of one of its children", () => {
        mount('<button id="o1"></button><div id="child"></div><button id="o2"></button>');
        host = find("child");
        host.attachShadow({ mode: "open" }).innerHTML =
          '<div id="inner"><button id="i1"></button><button id="i2"></button></div>';
        trapFocusIn(host.shadowRoot!.querySelector<HTMLElement>("#inner")!);

        focus("o2");

        expect(focusedId()).toBe("i1");
      });

      it("leaves Tab to a nested trap whose child holds the focus in its shadow root", () => {
        mount(
          '<button id="o1"></button><div id="inner"><div id="child"></div>' +
            '<button id="i1"></button><button id="i2"></button></div><button id="o2"></button>',
        );
        host = find("child");
        host.attachShadow({ mode: "open" }).innerHTML = '<button id="s1"></button>';
        trapFocusIn(find("inner"));

        host.shadowRoot!.querySelector<HTMLElement>("#s1")!.focus();

        expect(tab()).toBe("i1");
      });

      it("leaves the focus to a trap beside it, in a shadow root", () => {
        mount('<button id="a1"></button><button id="a2"></button>');
        host = document.createElement("div");
        document.body.append(host);
        host.attachShadow({ mode: "open" }).innerHTML =
          '<div id="second"><button id="b1"></button><button id="b2"></button></div>';
        trapFocusIn(host.shadowRoot!.querySelector<HTMLElement>("#second")!);

        expect(focusedId()).toBe("b1");
        expect([tab(), tab()]).toEqual(["b2", "b1"]);
      });
    });

    describe("beside another trap", () => {
      let second: HTMLElement;

      const mountBoth = () => {
        mount('<button id="a1"></button><button id="a2"></button>');
        second = document.createElement("div");
        second.innerHTML = '<button id="b1"></button><button id="b2"></button>';
        document.body.append(second);
        trapFocusIn(second);
      };

      afterEach(() => second.remove());

      it("does not take turns with it without end to bring the focus back", () => {
        mountBoth();

        outside.focus();

        expect(document.activeElement?.id).toBe("b1");
      });

      it("leaves Tab to the trap that holds the focus", () => {
        mountBoth();
        outside.focus();

        expect([tab(), tab(), tab()]).toEqual(["b2", "b1", "b2"]);
        expect([shiftTab(), shiftTab()]).toEqual(["b1", "b2"]);
      });

      it("leaves Tab to the older trap when that one holds the focus", () => {
        mountBoth();

        focus("a1");

        expect(document.activeElement?.id).toBe("a1");
        expect([tab(), tab()]).toEqual(["a2", "a1"]);
      });

      it("leaves Tab to the newer trap when the focus is in neither", () => {
        mountBoth();

        leaveFocusOnBody();
        expect(tab()).toBe("b1");
        leaveFocusOnBody();
        expect(shiftTab()).toBe("b2");
      });

      it("leaves Tab to the newer trap when its container has the focus", () => {
        mountBoth();

        second.focus();
        expect(tab()).toBe("b1");
        second.focus();
        expect(shiftTab()).toBe("b2");
      });

      it("takes Tab back when the newer trap is deactivated", () => {
        mountBoth();
        traps.pop()!.deactivate();

        leaveFocusOnBody();

        expect(tab()).toBe("a1");
      });

      it("does not wait for a newer trap whose container left the document", () => {
        mountBoth();
        second.remove();

        leaveFocusOnBody();

        expect(tab()).toBe("a1");
      });

      it("leaves Tab to a newer trap from another copy of the package", async () => {
        // Each component bundles its own copy of FocusTrap.
        mount('<button id="a1"></button><button id="a2"></button>');
        second = document.createElement("div");
        second.innerHTML = '<button id="b1"></button><button id="b2"></button>';
        document.body.append(second);
        vi.resetModules();
        const otherCopy = await import("./index.js");
        expect(otherCopy.FocusTrap).not.toBe(FocusTrap);
        const trap = new otherCopy.FocusTrap(second);
        traps.push(trap);
        trap.activate();

        leaveFocusOnBody();
        expect(tab()).toBe("b1");
        leaveFocusOnBody();
        expect(shiftTab()).toBe("b2");
      });
    });

    describe("nested in another trap", () => {
      const NESTED =
        '<button id="o1"></button><div id="inner"><button id="i1"></button>' +
        '<button id="i2"></button></div><button id="o2"></button>';

      it("leaves Tab to the nested trap that holds the focus", () => {
        mount(NESTED);
        trapFocusIn(find("inner"));

        expect(document.activeElement?.id).toBe("i1");
        expect([tab(), tab(), tab()]).toEqual(["i2", "i1", "i2"]);
        expect([shiftTab(), shiftTab(), shiftTab()]).toEqual(["i1", "i2", "i1"]);
      });

      it("leaves Tab to a nested trap that is added while it is active", () => {
        mount('<button id="o1"></button><div id="inner"></div><button id="o2"></button>');
        find("inner").innerHTML =
          '<button id="i1"></button><button id="x" tabindex="-1"></button><button id="i2"></button>';
        trapFocusIn(find("inner"));

        expect(document.activeElement?.id).toBe("i1");
        expect([tab(), tab()]).toEqual(["i2", "i1"]);
        expect([shiftTab(), shiftTab()]).toEqual(["i2", "i1"]);
      });

      it("brings focus that moves to the outer trap back into the nested one", () => {
        mount(NESTED);
        trapFocusIn(find("inner"));

        focus("o2");

        expect(document.activeElement?.id).toBe("i1");
      });

      it("moves the focus once, into the nested trap, when the focus is in neither", () => {
        mount(NESTED);
        trapFocusIn(find("inner"));
        const focused: string[] = [];
        const onFocusIn = (event: Event) => focused.push((event.target as HTMLElement).id);
        document.addEventListener("focusin", onFocusIn);

        try {
          leaveFocusOnBody();
          tab();
          leaveFocusOnBody();
          shiftTab();
        } finally {
          document.removeEventListener("focusin", onFocusIn);
        }

        expect(focused).toEqual(["i1", "i2"]);
      });

      // A wrapper can remove the outer one with the slot that shows the nested one.
      it("leaves Tab to the outer trap while its container is not rendered", () => {
        mount(NESTED);
        const inner = find("inner");
        trapFocusIn(inner);
        leaveFocusOnBody();
        inner.checkVisibility = () => false;
        refuseFocus("i1", "i2");

        expect(tab()).toBe("o1");
      });

      it("leaves Tab to the nested trap when its container has the focus", () => {
        mount(NESTED);
        trapFocusIn(find("inner"));

        focus("inner");
        expect(tab()).toBe("i1");
        focus("inner");
        expect(shiftTab()).toBe("i2");
      });

      it("leaves Tab to the nested trap when it is activated again around it", () => {
        // A dialog that is closed and opened again while one nested in it stays open.
        mount(NESTED);
        trapFocusIn(find("inner"));
        traps[0].deactivate();
        traps[0].activate();
        const focused: string[] = [];
        const onFocusIn = (event: Event) => focused.push((event.target as HTMLElement).id);
        document.addEventListener("focusin", onFocusIn);

        try {
          leaveFocusOnBody();
          shiftTab();
          leaveFocusOnBody();
          tab();
        } finally {
          document.removeEventListener("focusin", onFocusIn);
        }

        expect(focused).toEqual(["i2", "i1"]);
      });

      it("takes Tab back when the nested trap is deactivated", () => {
        mount(NESTED);
        focus("o1");
        const nested = trapFocusIn(find("inner"));

        nested.deactivate();

        expect(document.activeElement?.id).toBe("o1");
        expect([tab(), tab(), tab(), tab()]).toEqual(["i1", "i2", "o2", "o1"]);
      });

      it("leaves Tab to a nested trap from another copy of the package", () => {
        // Each component bundles its own copy of FocusTrap, so two traps only share the DOM.
        mount(NESTED);
        find("inner").setAttribute("data-hp-focus-trap", "");
        focus("i1");
        const event = new KeyboardEvent("keydown", { key: "Tab", cancelable: true });

        document.dispatchEvent(event);

        expect(document.activeElement?.id).toBe("i1");
        expect(event.defaultPrevented).toBe(false);
      });

      it("leaves Tab to a nested modal that does not mark itself", () => {
        // The versions of the components that predate the mark set aria-modal.
        mount(NESTED);
        find("inner").setAttribute("aria-modal", "true");
        focus("i1");
        const event = new KeyboardEvent("keydown", { key: "Tab", cancelable: true });

        document.dispatchEvent(event);

        expect(document.activeElement?.id).toBe("i1");
        expect(event.defaultPrevented).toBe(false);
      });

      it("handles Tab in a container that is itself a modal", () => {
        mount('<button id="a"></button><button id="b"></button>');
        container.setAttribute("aria-modal", "true");

        expect([tab(), tab()]).toEqual(["b", "a"]);
      });

      it("marks its container only while it is active", () => {
        mount(NESTED);
        expect(container.hasAttribute("data-hp-focus-trap")).toBe(true);

        traps[0].deactivate();

        expect(container.hasAttribute("data-hp-focus-trap")).toBe(false);
      });
    });

    describe("when the element that had the focus cannot take it back", () => {
      const NESTED =
        '<button id="o1"></button><button id="o2"></button><div id="inner">' +
        '<button id="i1"></button></div><button id="o3"></button>';

      // What a nested dialog does when it opens: `opener` has the focus by then.
      const trapInnerFrom = (opener: string) => {
        focus(opener);
        return trapFocusIn(find("inner"));
      };

      it("moves the focus into the outer trap when that element is disabled or hidden", () => {
        mount(NESTED);
        const nested = trapInnerFrom("o3");
        refuseFocus("o3");

        nested.deactivate();

        expect(document.activeElement?.id).toBe("o1");
        expect(tab()).toBe("o2");
      });

      it("moves the focus into the outer trap when that element was removed", () => {
        mount(NESTED);
        const nested = trapInnerFrom("o3");
        find("o3").remove();

        nested.deactivate();

        expect(document.activeElement?.id).toBe("o1");
      });

      it("does not leave the focus in the container that it is leaving", () => {
        mount(
          '<div id="inner"><button id="i1"></button></div>' +
            '<button id="o1"></button><button id="o2"></button>',
        );
        const nested = trapInnerFrom("o2");
        refuseFocus("o2");

        nested.deactivate();

        expect(document.activeElement?.id).toBe("o1");
      });

      it("goes on to the next tab stop of the outer trap when the first cannot take focus", () => {
        mount(NESTED, ["o1"]);
        const nested = trapInnerFrom("o3");
        refuseFocus("o3");

        nested.deactivate();

        expect(document.activeElement?.id).toBe("o2");
      });

      it("moves the focus to a control out of the Tab order when no tab stop takes it", () => {
        mount(
          '<button id="x" tabindex="-1"></button><button id="o1"></button>' +
            '<div id="inner"><button id="i1"></button></div>',
        );
        const nested = trapInnerFrom("o1");
        refuseFocus("o1");

        nested.deactivate();

        expect(document.activeElement?.id).toBe("x");
      });

      describe("because its disabled property was set just before", () => {
        // A component reflects the property to the attribute later. Until then its
        // trigger, which is not a native control, still takes the focus in a browser, and
        // then loses it. happy-dom gives it no focus, so these tests look at the call.
        const TRIGGER_LAST =
          '<button id="o1"></button><div id="inner"><button id="i1"></button></div>' +
          '<div id="trigger" tabindex="0"></div>';
        const disable = (element: HTMLElement) => {
          Object.assign(element, { disabled: true });
          return vi.spyOn(element, "focus");
        };

        it("moves the focus into the outer trap without giving it to that element", () => {
          mount(TRIGGER_LAST);
          const nested = trapInnerFrom("trigger");
          const focusTrigger = disable(find("trigger"));

          nested.deactivate();

          expect(focusTrigger).not.toHaveBeenCalled();
          expect(document.activeElement?.id).toBe("o1");
        });

        it("does not try that element as a tab stop of the outer trap", () => {
          mount(
            '<div id="trigger" tabindex="0"></div><div id="inner"><button id="i1"></button></div>' +
              '<button id="o1"></button>',
          );
          const nested = trapInnerFrom("trigger");
          const focusTrigger = disable(find("trigger"));

          nested.deactivate();

          expect(focusTrigger).not.toHaveBeenCalled();
          expect(document.activeElement?.id).toBe("o1");
        });

        it("gives the focus back to that element when the property is off again", () => {
          mount(TRIGGER_LAST);
          const nested = trapInnerFrom("trigger");
          disable(find("trigger"));
          Object.assign(find("trigger"), { disabled: false });

          nested.deactivate();

          expect(document.activeElement?.id).toBe("trigger");
        });

        it("still gives the focus back to that element when no other trap is active", () => {
          container = document.createElement("div");
          container.innerHTML = '<button id="a"></button>';
          document.body.append(container);
          outside.focus();
          const trap = trapFocusIn(container);
          const focusOutside = disable(outside);

          trap.deactivate();

          expect(focusOutside).toHaveBeenCalled();
        });
      });

      it("leaves the focus where that element sends it inside the outer trap", () => {
        mount(NESTED);
        const nested = trapInnerFrom("o3");
        find("o3").focus = () => focus("o2");

        nested.deactivate();

        expect(document.activeElement?.id).toBe("o2");
      });

      it("moves the focus into the trap that had it when the other one is beside it", () => {
        mount('<button id="a1"></button><button id="a2"></button>');
        const second = document.createElement("div");
        second.innerHTML = '<button id="b1"></button>';
        document.body.append(second);
        focus("a2");
        const beside = trapFocusIn(second);
        find("a2").remove();

        beside.deactivate();
        const focused = document.activeElement?.id;
        second.remove();

        expect(focused).toBe("a1");
      });

      it("moves the focus into an outer trap from another copy of the package", async () => {
        // Each component bundles its own copy of FocusTrap.
        container = document.createElement("div");
        container.innerHTML = NESTED;
        document.body.append(container);
        vi.resetModules();
        const otherCopy = await import("./index.js");
        expect(otherCopy.FocusTrap).not.toBe(FocusTrap);
        const outer = new otherCopy.FocusTrap(container);
        traps.push(outer);
        outer.activate();
        const nested = trapInnerFrom("o3");
        refuseFocus("o3");

        nested.deactivate();

        expect(document.activeElement?.id).toBe("o1");
      });

      it("moves the focus into the innermost of the traps that are still active", () => {
        mount(
          '<button id="o1"></button><div id="inner"><button id="i1"></button>' +
            '<div id="innermost"><button id="m1"></button></div><button id="i2"></button></div>',
        );
        trapFocusIn(find("inner"));
        focus("i2");
        const innermost = trapFocusIn(find("innermost"));
        find("i2").remove();

        innermost.deactivate();

        expect(document.activeElement?.id).toBe("i1");
      });

      it("moves the focus to the container of the outer trap when nothing in it takes focus", () => {
        mount(
          '<p>Text</p><button id="o1"></button><div id="inner"><button id="i1"></button></div>',
        );
        const nested = trapInnerFrom("o1");
        find("o1").remove();

        nested.deactivate();

        expect(document.activeElement).toBe(container);
      });

      it("does not scroll to the element that it focuses in the outer trap", () => {
        mount(NESTED);
        const nested = trapInnerFrom("o3");
        find("o3").remove();
        const focusFirst = vi.spyOn(find("o1"), "focus");

        nested.deactivate();

        expect(focusFirst).toHaveBeenCalledWith({ preventScroll: true });
      });

      it("moves the focus out of a closed dialog that still takes it", () => {
        // The content of a closed dialog keeps aria-modal, and a browser focuses what is
        // in it until its closing transition ends.
        mount(
          '<button id="o1"></button><div id="inner" aria-modal="true"><button id="i1"></button>' +
            '<div id="innermost"><button id="m1"></button></div></div>',
        );
        const nested = trapFocusIn(find("inner"));
        const innermost = trapFocusIn(find("innermost"));
        find("inner").setAttribute("data-state", "closed");
        nested.deactivate();

        innermost.deactivate();

        expect(document.activeElement?.id).toBe("o1");
      });

      it("leaves the focus in a modal that holds it and has no data-state", () => {
        // The versions of the components that predate the mark set aria-modal.
        mount(NESTED);
        const nested = trapInnerFrom("o3");
        const modal = document.createElement("div");
        modal.setAttribute("aria-modal", "true");
        modal.innerHTML = '<button id="in-modal"></button>';
        document.body.append(modal);
        modal.querySelector<HTMLElement>("#in-modal")!.focus();
        refuseFocus("o3");

        nested.deactivate();
        const focused = document.activeElement?.id;
        modal.remove();

        expect(focused).toBe("in-modal");
      });

      describe("with a third trap opened from the nested one", () => {
        let third: HTMLElement;
        let nested: FocusTrap;
        let onTop: FocusTrap;

        // A dialog with a nested one, whose button opens a third one beside the first.
        beforeEach(() => {
          mount(NESTED);
          nested = trapInnerFrom("o3");
          third = document.createElement("div");
          third.innerHTML = '<button id="t1"></button>';
          document.body.append(third);
          onTop = trapFocusIn(third);
        });

        afterEach(() => third.remove());

        it("leaves the focus in the third trap when the nested one is deactivated", () => {
          refuseFocus("o3");

          nested.deactivate();

          expect(document.activeElement?.id).toBe("t1");
        });

        it("moves the focus into the first trap when the third one is deactivated after that", () => {
          refuseFocus("o3");
          nested.deactivate();
          // The nested dialog is closed: a browser does not focus what it hides.
          refuseFocus("i1");

          onTop.deactivate();

          expect(document.activeElement?.id).toBe("o1");
        });
      });

      it("does not move the focus into an outer trap that is no longer active", () => {
        mount(NESTED);
        const nested = trapInnerFrom("o3");
        refuseFocus("o3");
        // The nested trap keeps the focus while the outer one is deactivated.
        traps[0].deactivate();

        nested.deactivate();

        expect(document.activeElement?.id).toBe("i1");
      });

      it("does not move the focus when no trap had it before", () => {
        // In a browser the focus then goes to the body once the container is hidden.
        container = document.createElement("div");
        container.innerHTML = '<button id="a"></button>';
        document.body.append(container);
        outside.focus();
        const trap = trapFocusIn(container);
        outside.focus = () => {};

        trap.deactivate();

        expect(document.activeElement?.id).toBe("a");
      });
    });
  });

  describe("HeadlessElement.signal", () => {
    it("provides an AbortSignal that aborts on disconnect", () => {
      const el = document.createElement("test-aborter") as TestAborter;
      document.body.appendChild(el);
      const signal = el.signal;
      expect(signal.aborted).toBe(false);
      el.remove();
      expect(signal.aborted).toBe(true);
    });

    it("renews the signal after reconnect", () => {
      const el = document.createElement("test-aborter") as TestAborter;
      document.body.appendChild(el);
      const first = el.signal;
      el.remove();
      document.body.appendChild(el);
      const second = el.signal;
      expect(second).not.toBe(first);
      expect(second.aborted).toBe(false);
      expect(first.aborted).toBe(true);
    });

    it("auto-removes listeners attached with the signal", () => {
      const el = document.createElement("test-aborter") as TestAborter;
      document.body.appendChild(el);

      const handler = vi.fn();
      document.addEventListener("custom-event", handler, { signal: el.signal });

      document.dispatchEvent(new CustomEvent("custom-event"));
      expect(handler).toHaveBeenCalledTimes(1);

      el.remove();

      document.dispatchEvent(new CustomEvent("custom-event"));
      expect(handler).toHaveBeenCalledTimes(1);
    });
  });

  describe("getScrollParents", () => {
    it("always includes window for elements without scroll ancestors", () => {
      const el = document.createElement("div");
      document.body.appendChild(el);
      const parents = getScrollParents(el);
      expect(parents).toContain(window);
      el.remove();
    });

    it("includes scrollable ancestors", () => {
      const outer = document.createElement("div");
      outer.style.overflow = "auto";
      const inner = document.createElement("div");
      outer.appendChild(inner);
      document.body.appendChild(outer);
      const parents = getScrollParents(inner);
      expect(parents).toContain(outer);
      expect(parents).toContain(window);
      outer.remove();
    });
  });

  describe("startPositionLoop", () => {
    it("invokes compute repeatedly until signal aborts", async () => {
      const compute = vi.fn();
      const ac = new AbortController();
      startPositionLoop(compute, ac.signal);
      await new Promise((r) => requestAnimationFrame(() => r(null)));
      await new Promise((r) => requestAnimationFrame(() => r(null)));
      const callsBeforeAbort = compute.mock.calls.length;
      expect(callsBeforeAbort).toBeGreaterThanOrEqual(1);
      ac.abort();
      await new Promise((r) => requestAnimationFrame(() => r(null)));
      await new Promise((r) => requestAnimationFrame(() => r(null)));
      expect(compute.mock.calls.length).toBe(callsBeforeAbort);
    });

    it("is a no-op if the signal is already aborted", () => {
      const compute = vi.fn();
      const ac = new AbortController();
      ac.abort();
      startPositionLoop(compute, ac.signal);
      expect(compute).not.toHaveBeenCalled();
    });
  });
});
