import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { Layer } from "@headless-primitives/utils";
import "./index.js"; // triggers @customElement decorator registration
import type { HeadlessTooltip, HeadlessTooltipTrigger, HeadlessTooltipContent } from "./tooltip.js";

describe("HpTooltip", () => {
  let tooltip: HeadlessTooltip;
  let trigger: HeadlessTooltipTrigger;
  let content: HeadlessTooltipContent;

  beforeEach(() => {
    vi.useFakeTimers();
    tooltip = document.createElement("hp-tooltip") as HeadlessTooltip;
    trigger = document.createElement("hp-tooltip-trigger") as HeadlessTooltipTrigger;
    content = document.createElement("hp-tooltip-content") as HeadlessTooltipContent;
    content.id = "test-tooltip-content";
    tooltip.appendChild(trigger);
    tooltip.appendChild(content);
    document.body.appendChild(tooltip);
  });

  afterEach(() => {
    tooltip.remove();
    vi.useRealTimers();
  });

  it("inicializa el trigger como focusable con tabindex", () => {
    expect(trigger.getAttribute("tabindex")).toBe("0");
    expect(trigger.getAttribute("data-hp-component")).toBe("tooltip-trigger");
  });

  // base.css waits for the exit animation of a closed tooltip, unless it was never shown.
  it("marks the content as unopened until it is shown for the first time", () => {
    expect(content.hasAttribute("data-hp-unopened")).toBe(true);
    tooltip.show();
    expect(content.hasAttribute("data-hp-unopened")).toBe(false);
    tooltip.hide();
    expect(content.hasAttribute("data-hp-unopened")).toBe(false);
  });

  it("inicializa el content con role tooltip y data-state closed", () => {
    expect(content.getAttribute("role")).toBe("tooltip");
    expect(content.getAttribute("data-state")).toBe("closed");
    expect(content.getAttribute("aria-hidden")).toBe("true");
    expect(content.getAttribute("data-hp-tooltip-content")).toBe("");
  });

  it("muestra el tooltip tras el delay de mouseenter", () => {
    trigger.dispatchEvent(new MouseEvent("mouseenter"));
    vi.advanceTimersByTime(300);
    expect(content.getAttribute("data-state")).toBe("open");
    expect(content.getAttribute("aria-hidden")).toBe("false");
    expect(trigger.getAttribute("aria-describedby")).toBe(content.id);
  });

  it("oculta el tooltip tras el delay de mouseleave", () => {
    trigger.dispatchEvent(new MouseEvent("mouseenter"));
    vi.advanceTimersByTime(300);
    trigger.dispatchEvent(new MouseEvent("mouseleave"));
    vi.advanceTimersByTime(150);
    expect(content.getAttribute("data-state")).toBe("closed");
    expect(content.getAttribute("aria-hidden")).toBe("true");
    expect(trigger.hasAttribute("aria-describedby")).toBe(false);
  });

  it("muestra el tooltip inmediatamente al enfocar el trigger", () => {
    trigger.focus();
    expect(content.getAttribute("data-state")).toBe("open");
    expect(trigger.getAttribute("aria-describedby")).toBe(content.id);
  });

  it("oculta el tooltip tras el delay de blur", () => {
    trigger.focus();
    trigger.blur();
    expect(content.getAttribute("data-state")).toBe("open");
    vi.advanceTimersByTime(150);
    expect(content.getAttribute("data-state")).toBe("closed");
    expect(trigger.hasAttribute("aria-describedby")).toBe(false);
  });

  describe("focus inside the trigger", () => {
    let button: HTMLButtonElement;
    let outside: HTMLButtonElement;
    let openCount: number;
    let closeCount: number;

    beforeEach(() => {
      button = document.createElement("button");
      trigger.appendChild(button);
      outside = document.createElement("button");
      document.body.appendChild(outside);
      openCount = 0;
      closeCount = 0;
      tooltip.addEventListener("hp-open", () => openCount++);
      tooltip.addEventListener("hp-close", () => closeCount++);
    });

    afterEach(() => {
      outside.remove();
    });

    it("shows the tooltip at once when a button inside the trigger gets focus", () => {
      button.focus();
      expect(document.activeElement).toBe(button);
      expect(content.getAttribute("data-state")).toBe("open");
      expect(content.getAttribute("aria-hidden")).toBe("false");
      expect(openCount).toBe(1);
    });

    it("hides it after the delay when focus leaves the trigger from the button", () => {
      button.focus();
      outside.focus();
      expect(content.getAttribute("data-state")).toBe("open");
      vi.advanceTimersByTime(150);
      expect(content.getAttribute("data-state")).toBe("closed");
      expect(closeCount).toBe(1);
    });

    it("hides it after the delay when the button is blurred", () => {
      button.focus();
      button.blur();
      expect(content.getAttribute("data-state")).toBe("open");
      vi.advanceTimersByTime(150);
      expect(content.getAttribute("data-state")).toBe("closed");
    });

    it("stays open when focus moves from the trigger to the button and back", () => {
      trigger.setAttribute("tabindex", "0");
      trigger.focus();
      expect(content.getAttribute("data-state")).toBe("open");

      button.focus();
      vi.advanceTimersByTime(1000);
      expect(content.getAttribute("data-state")).toBe("open");

      trigger.focus();
      vi.advanceTimersByTime(1000);
      expect(content.getAttribute("data-state")).toBe("open");
      expect(openCount).toBe(1);
      expect(closeCount).toBe(0);
    });

    it("stays open when focus moves between two elements inside the trigger", () => {
      const second = document.createElement("button");
      trigger.appendChild(second);
      tooltip.hideDelay = 0;

      button.focus();
      second.focus();
      vi.advanceTimersByTime(1000);
      expect(content.getAttribute("data-state")).toBe("open");

      button.focus();
      vi.advanceTimersByTime(1000);
      expect(content.getAttribute("data-state")).toBe("open");
      expect(openCount).toBe(1);
      expect(closeCount).toBe(0);
    });

    it("does not show a hidden tooltip again until focus leaves the trigger and comes back", () => {
      trigger.setAttribute("tabindex", "0");
      trigger.focus();
      tooltip.hide();

      button.focus();
      trigger.focus();
      expect(content.getAttribute("data-state")).toBe("closed");

      outside.focus();
      button.focus();
      expect(content.getAttribute("data-state")).toBe("open");
      expect(openCount).toBe(2);
    });

    it("neither shows nor hides when focus moves between two elements inside the trigger", () => {
      const second = document.createElement("button");
      trigger.appendChild(second);

      button.focus();
      second.focus();
      expect(content.getAttribute("data-state")).toBe("open");
      expect(openCount).toBe(1);
      expect(closeCount).toBe(0);

      tooltip.hide();
      button.focus();
      second.focus();
      vi.advanceTimersByTime(1000);
      expect(content.getAttribute("data-state")).toBe("closed");
      expect(openCount).toBe(1);
      expect(closeCount).toBe(1);
    });

    it("shows the tooltip for an element that is not a direct child of the trigger", () => {
      const wrapper = document.createElement("span");
      const link = document.createElement("a");
      link.href = "#";
      wrapper.appendChild(link);
      trigger.appendChild(wrapper);

      link.focus();
      expect(content.getAttribute("data-state")).toBe("open");
    });

    it("does not show the tooltip while the trigger is disabled", () => {
      trigger.disabled = true;
      button.focus();
      expect(document.activeElement).toBe(button);
      expect(content.getAttribute("data-state")).toBe("closed");

      trigger.disabled = false;
      outside.focus();
      button.focus();
      expect(content.getAttribute("data-state")).toBe("open");
    });

    it("ignores focus on an element outside the trigger", () => {
      content.tabIndex = -1;
      content.focus();
      outside.focus();
      expect(content.getAttribute("data-state")).toBe("closed");
      expect(openCount).toBe(0);
    });

    describe("aria-describedby", () => {
      it("is set on the button that has focus, not on the trigger", () => {
        button.focus();
        expect(button.getAttribute("aria-describedby")).toBe(content.id);
        expect(trigger.hasAttribute("aria-describedby")).toBe(false);

        outside.focus();
        vi.advanceTimersByTime(150);
        expect(button.hasAttribute("aria-describedby")).toBe(false);
      });

      it("is set on the button when the tooltip is shown by hover or by show()", () => {
        trigger.dispatchEvent(new MouseEvent("mouseenter"));
        vi.advanceTimersByTime(300);
        expect(button.getAttribute("aria-describedby")).toBe(content.id);
        expect(trigger.hasAttribute("aria-describedby")).toBe(false);

        tooltip.hide();
        expect(button.hasAttribute("aria-describedby")).toBe(false);
        tooltip.show();
        expect(button.getAttribute("aria-describedby")).toBe(content.id);
      });

      it("is added to the one that the button already has, and only that part is removed", () => {
        button.setAttribute("aria-describedby", "hint");
        button.focus();
        expect(button.getAttribute("aria-describedby")).toBe(`hint ${content.id}`);

        tooltip.hide();
        expect(button.getAttribute("aria-describedby")).toBe("hint");
      });

      it("leaves a reference to the tooltip that the author wrote", () => {
        button.setAttribute("aria-describedby", content.id);
        button.focus();
        expect(button.getAttribute("aria-describedby")).toBe(content.id);

        tooltip.hide();
        expect(button.getAttribute("aria-describedby")).toBe(content.id);
      });

      it("is set on every control that the trigger wraps, whichever has focus", () => {
        const second = document.createElement("button");
        trigger.appendChild(second);

        button.focus();
        expect(button.getAttribute("aria-describedby")).toBe(content.id);
        expect(second.getAttribute("aria-describedby")).toBe(content.id);

        second.focus();
        expect(button.getAttribute("aria-describedby")).toBe(content.id);
        expect(second.getAttribute("aria-describedby")).toBe(content.id);

        tooltip.hide();
        expect(button.hasAttribute("aria-describedby")).toBe(false);
        expect(second.hasAttribute("aria-describedby")).toBe(false);
      });

      it("is not written again while the focus moves between the controls", async () => {
        const second = document.createElement("button");
        trigger.appendChild(second);
        button.focus();

        const records: MutationRecord[] = [];
        const observer = new MutationObserver((list) => records.push(...list));
        observer.observe(trigger, { subtree: true, attributeFilter: ["aria-describedby"] });
        second.focus();
        button.focus();
        records.push(...observer.takeRecords());
        observer.disconnect();
        expect(records).toHaveLength(0);
      });

      it("is set on the trigger too when the author made it a tab stop", () => {
        trigger.setAttribute("tabindex", "0");
        trigger.focus();
        expect(trigger.getAttribute("aria-describedby")).toBe(content.id);
        expect(button.getAttribute("aria-describedby")).toBe(content.id);

        tooltip.hide();
        expect(trigger.hasAttribute("aria-describedby")).toBe(false);
      });

      it("is not set on a trigger that the author took out of the tab sequence", () => {
        trigger.setAttribute("tabindex", "-1");
        button.focus();
        expect(button.getAttribute("aria-describedby")).toBe(content.id);
        expect(trigger.hasAttribute("aria-describedby")).toBe(false);
      });

      // The description is for what the trigger wraps, not for what that control opens.
      it.each([
        ["a menu", `<div role="menu"><div role="menuitem" tabindex="0">Item</div></div>`],
        ["a listbox", `<div role="listbox"><div role="option" tabindex="0">Item</div></div>`],
        ["a dialog", `<div role="dialog"><button>Item</button></div>`],
        ["a native popover", `<div popover><button>Item</button></div>`],
        ["an overlay of the library", `<div data-hp-overlay-content><button>Item</button></div>`],
        [
          "the content of hp-dropdown-menu",
          `<hp-dropdown-menu-content><div tabindex="0">Item</div></hp-dropdown-menu-content>`,
        ],
      ])("does not follow the focus into %s inside the trigger", (_, popup) => {
        button.insertAdjacentHTML("afterend", popup);
        const item = button.nextElementSibling!.firstElementChild as HTMLElement;

        button.focus();
        item.focus();
        expect(content.getAttribute("data-state")).toBe("open");
        expect(button.getAttribute("aria-describedby")).toBe(content.id);
        expect(item.hasAttribute("aria-describedby")).toBe(false);

        tooltip.hide();
        tooltip.show();
        expect(button.getAttribute("aria-describedby")).toBe(content.id);
        expect(item.hasAttribute("aria-describedby")).toBe(false);
      });

      it("is set on the control of a tooltip that is itself inside a dialog", () => {
        const dialog = document.createElement("div");
        dialog.setAttribute("role", "dialog");
        document.body.appendChild(dialog);
        dialog.appendChild(tooltip);

        button.focus();
        expect(button.getAttribute("aria-describedby")).toBe(content.id);
        dialog.remove();
      });

      it("is set on the trigger around a disabled button", () => {
        button.disabled = true;
        tooltip.show();
        expect(trigger.getAttribute("aria-describedby")).toBe(content.id);
        expect(button.hasAttribute("aria-describedby")).toBe(false);
      });

      it("is removed when Escape closes the tooltip", () => {
        button.focus();
        button.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
        expect(content.getAttribute("data-state")).toBe("closed");
        expect(button.hasAttribute("aria-describedby")).toBe(false);
        expect(document.activeElement).toBe(button);
      });
    });
  });

  it("shows and hides the tooltip with real focus on a trigger that has no children", () => {
    trigger.focus();
    expect(document.activeElement).toBe(trigger);
    expect(content.getAttribute("data-state")).toBe("open");
    expect(trigger.getAttribute("aria-describedby")).toBe(content.id);

    trigger.blur();
    expect(content.getAttribute("data-state")).toBe("open");
    vi.advanceTimersByTime(150);
    expect(content.getAttribute("data-state")).toBe("closed");
    expect(trigger.hasAttribute("aria-describedby")).toBe(false);
  });

  it("keeps an aria-describedby of the author on a trigger without children", () => {
    trigger.setAttribute("aria-describedby", "hint");
    trigger.focus();
    expect(trigger.getAttribute("aria-describedby")).toBe(`hint ${content.id}`);

    trigger.blur();
    vi.advanceTimersByTime(150);
    expect(trigger.getAttribute("aria-describedby")).toBe("hint");
  });

  it("emite hp-open y hp-close en cada transición", () => {
    let openCount = 0;
    let closeCount = 0;
    tooltip.addEventListener("hp-open", () => openCount++);
    tooltip.addEventListener("hp-close", () => closeCount++);

    trigger.dispatchEvent(new MouseEvent("mouseenter"));
    vi.advanceTimersByTime(300);
    expect(openCount).toBe(1);

    trigger.dispatchEvent(new MouseEvent("mouseleave"));
    vi.advanceTimersByTime(150);
    expect(closeCount).toBe(1);
  });

  describe("Escape", () => {
    /** Dispatches the key on `target` and returns the event, as a real key press would. */
    const press = (target: EventTarget, key = "Escape") => {
      const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
      target.dispatchEvent(event);
      return event;
    };

    it("closes a tooltip shown by focus and leaves focus on the trigger", () => {
      trigger.focus();
      expect(content.getAttribute("data-state")).toBe("open");

      press(trigger);

      expect(content.getAttribute("data-state")).toBe("closed");
      expect(content.getAttribute("aria-hidden")).toBe("true");
      expect(trigger.hasAttribute("aria-describedby")).toBe(false);
      expect(document.activeElement).toBe(trigger);
    });

    it("closes a tooltip shown by hover while focus is elsewhere", () => {
      const other = document.createElement("button");
      document.body.appendChild(other);
      other.focus();
      trigger.dispatchEvent(new MouseEvent("mouseenter"));
      vi.advanceTimersByTime(300);
      expect(content.getAttribute("data-state")).toBe("open");

      press(other);

      expect(content.getAttribute("data-state")).toBe("closed");
      expect(document.activeElement).toBe(other);
      other.remove();
    });

    it("closes a tooltip opened with show()", () => {
      tooltip.show();
      press(document.body);
      expect(content.getAttribute("data-state")).toBe("closed");
    });

    it("emits hp-close once, also with a hide already pending", () => {
      let closeCount = 0;
      tooltip.addEventListener("hp-close", () => closeCount++);
      trigger.focus();
      trigger.blur();

      press(document.body);
      expect(closeCount).toBe(1);

      vi.advanceTimersByTime(150);
      expect(closeCount).toBe(1);
    });

    it("uses the key, so that a container around the trigger stays open", () => {
      // An hp-dialog listens on its content and skips a cancelled Escape; an hp-drawer
      // and an hp-popover close on any Escape that reaches them.
      const container = document.createElement("div");
      const onContainerKeyDown = vi.fn();
      const onDocumentKeyDown = vi.fn();
      container.addEventListener("keydown", onContainerKeyDown);
      document.addEventListener("keydown", onDocumentKeyDown);
      document.body.appendChild(container);
      container.appendChild(tooltip);
      trigger.focus();

      const first = press(trigger);
      expect(content.getAttribute("data-state")).toBe("closed");
      expect(first.defaultPrevented).toBe(true);
      expect(onContainerKeyDown).not.toHaveBeenCalled();
      expect(onDocumentKeyDown).not.toHaveBeenCalled();

      // The tooltip is closed: the next press belongs to the container.
      const second = press(trigger);
      expect(second.defaultPrevented).toBe(false);
      expect(onContainerKeyDown).toHaveBeenCalledTimes(1);
      expect(onDocumentKeyDown).toHaveBeenCalledTimes(1);

      document.removeEventListener("keydown", onDocumentKeyDown);
      container.remove();
    });

    it("closes without using the key when the trigger is not on screen", () => {
      // A container closed while the tooltip is open hides the trigger before the tooltip hides.
      const onDocumentKeyDown = vi.fn();
      document.addEventListener("keydown", onDocumentKeyDown);
      trigger.dispatchEvent(new MouseEvent("mouseenter"));
      vi.advanceTimersByTime(300);
      trigger.checkVisibility = () => false;

      const event = press(document.body);

      expect(content.getAttribute("data-state")).toBe("closed");
      expect(event.defaultPrevented).toBe(false);
      expect(onDocumentKeyDown).toHaveBeenCalledTimes(1);
      document.removeEventListener("keydown", onDocumentKeyDown);
    });

    it("leaves Escape alone while the tooltip is closed", () => {
      const event = press(trigger);
      expect(event.defaultPrevented).toBe(false);
    });

    it("leaves Escape alone after a tooltip that was open is removed", () => {
      tooltip.show();
      tooltip.remove();
      const event = press(document.body);
      expect(event.defaultPrevented).toBe(false);
    });

    it.each([
      ["isComposing", { isComposing: true }],
      ["the key code 229, as in Safari", { keyCode: 229 }],
    ])("ignores other keys and an Escape that belongs to a text composition: %s", (_, init) => {
      tooltip.show();

      expect(press(trigger, "Enter").defaultPrevented).toBe(false);
      const composing = new KeyboardEvent("keydown", {
        key: "Escape",
        bubbles: true,
        cancelable: true,
        ...init,
      });
      document.body.dispatchEvent(composing);

      expect(composing.defaultPrevented).toBe(false);
      expect(content.getAttribute("data-state")).toBe("open");
    });

    it("closes an inert one and leaves the key for the page", () => {
      tooltip.show();
      tooltip.setAttribute("inert", "");

      const event = press(document.body);

      expect(content.getAttribute("data-state")).toBe("closed");
      expect(event.defaultPrevented).toBe(false);
    });

    it("cancels a hover that would show it again", () => {
      tooltip.show();
      trigger.dispatchEvent(new MouseEvent("mouseenter"));
      press(document.body);
      vi.advanceTimersByTime(1000);
      expect(content.getAttribute("data-state")).toBe("closed");
    });

    describe("with another layer", () => {
      const addLayer = (root: HTMLElement, onClose: () => void) => {
        const layer = new Layer({ root, content: () => root, onClose });
        layer.open();
        return layer;
      };

      it("closes with the one that opened after it", () => {
        const panel = document.createElement("div");
        document.body.append(panel);
        const onClose = vi.fn();
        tooltip.show();
        addLayer(panel, onClose);

        press(document.body);

        expect(onClose).toHaveBeenCalledTimes(1);
        expect(content.getAttribute("data-state")).toBe("closed");
        panel.remove();
      });

      it("closes alone when it is inside, and with the one around it", () => {
        const panel = document.createElement("div");
        document.body.append(panel);
        panel.append(tooltip);
        const onClose = vi.fn();
        const onTooltipClose = vi.fn();
        tooltip.addEventListener("hp-close", onTooltipClose);
        const layer = addLayer(panel, onClose);

        tooltip.show();
        press(document.body);
        expect(onTooltipClose).toHaveBeenCalledTimes(1);
        expect(onClose).not.toHaveBeenCalled();

        tooltip.show();
        layer.close();
        expect(content.getAttribute("data-state")).toBe("closed");
        expect(onTooltipClose).toHaveBeenCalledTimes(2);
        panel.remove();
      });
    });
  });

  describe("a focus without a ring, as the one of a click", () => {
    let button: HTMLButtonElement;
    let second: HTMLButtonElement;

    /** happy-dom gives every focus a ring. */
    const focusWithoutRing = (element: HTMLElement) => {
      const matches = element.matches.bind(element);
      const spy = vi
        .spyOn(element, "matches")
        .mockImplementation((selector) => selector !== ":focus-visible" && matches(selector));
      element.focus();
      spy.mockRestore();
    };

    beforeEach(() => {
      trigger.innerHTML = `<button>One</button><button>Two</button>`;
      [button, second] = trigger.querySelectorAll("button");
    });

    it("does not show it", () => {
      focusWithoutRing(button);
      vi.advanceTimersByTime(1000);
      expect(content.getAttribute("data-state")).toBe("closed");
    });

    it("leaves the hover to show it after its delay", () => {
      trigger.dispatchEvent(new MouseEvent("mouseenter"));
      vi.advanceTimersByTime(100);
      focusWithoutRing(button);
      expect(content.getAttribute("data-state")).toBe("closed");
      vi.advanceTimersByTime(200);
      expect(content.getAttribute("data-state")).toBe("open");
    });

    it("lets the keyboard show it from the next control of the trigger", () => {
      // An earlier visit of the focus does not count.
      button.focus();
      button.blur();
      vi.advanceTimersByTime(150);
      focusWithoutRing(button);
      expect(content.getAttribute("data-state")).toBe("closed");
      second.focus();
      expect(content.getAttribute("data-state")).toBe("open");
    });

    it("does not show it when the focus goes on into a menu of the trigger, or comes back", () => {
      button.insertAdjacentHTML(
        "afterend",
        `<div role="menu"><div role="menuitem" tabindex="0">Item</div></div>`,
      );
      focusWithoutRing(button);
      trigger.querySelector<HTMLElement>("[role='menuitem']")!.focus();
      expect(content.getAttribute("data-state")).toBe("closed");

      button.focus();
      expect(content.getAttribute("data-state")).toBe("closed");
    });
  });

  describe("another window", () => {
    // The element is still the active one, which tells it from a focus that moves.
    const leaveWindow = () => trigger.dispatchEvent(new FocusEvent("blur"));
    const comeBack = () => {
      window.dispatchEvent(new FocusEvent("focus"));
      if (document.activeElement === trigger) trigger.dispatchEvent(new FocusEvent("focus"));
    };

    it("does not hide it", () => {
      trigger.focus();
      leaveWindow();
      vi.advanceTimersByTime(1000);
      comeBack();
      vi.advanceTimersByTime(1000);
      expect(content.getAttribute("data-state")).toBe("open");

      trigger.blur();
      vi.advanceTimersByTime(150);
      expect(content.getAttribute("data-state")).toBe("closed");
    });

    it("does not show it on the way back", () => {
      trigger.focus();
      tooltip.hide();
      leaveWindow();
      comeBack();
      expect(content.getAttribute("data-state")).toBe("closed");
    });

    it("hides it on the way back when the page has moved the focus meanwhile", () => {
      trigger.focus();
      leaveWindow();
      const stop = (event: Event) => event.stopImmediatePropagation();
      window.addEventListener("blur", stop, true);
      trigger.blur();
      window.removeEventListener("blur", stop, true);
      expect(document.activeElement).not.toBe(trigger);
      vi.advanceTimersByTime(1000);
      expect(content.getAttribute("data-state")).toBe("open");

      comeBack();
      vi.advanceTimersByTime(150);
      expect(content.getAttribute("data-state")).toBe("closed");
    });
  });

  describe("the pointer on the content", () => {
    const send = (element: Element, type: string) => element.dispatchEvent(new MouseEvent(type));
    const showWithHover = () => {
      send(trigger, "mouseenter");
      vi.advanceTimersByTime(300);
      expect(content.getAttribute("data-state")).toBe("open");
    };

    it("keeps it until the pointer leaves the content", () => {
      showWithHover();
      send(trigger, "mouseleave");
      vi.advanceTimersByTime(100);
      send(content, "mouseenter");
      vi.advanceTimersByTime(1000);
      expect(content.getAttribute("data-state")).toBe("open");

      send(content, "mouseleave");
      vi.advanceTimersByTime(149);
      expect(content.getAttribute("data-state")).toBe("open");
      vi.advanceTimersByTime(1);
      expect(content.getAttribute("data-state")).toBe("closed");
    });

    it("keeps it when a press on the text takes the focus from the trigger", () => {
      trigger.focus();
      send(trigger, "mouseenter");
      send(trigger, "mouseleave");
      send(content, "mouseenter");
      trigger.blur();
      vi.advanceTimersByTime(1000);
      expect(content.getAttribute("data-state")).toBe("open");

      send(content, "mouseleave");
      vi.advanceTimersByTime(150);
      expect(content.getAttribute("data-state")).toBe("closed");
    });

    it("keeps it when the pointer goes back to the trigger", () => {
      showWithHover();
      send(trigger, "mouseleave");
      send(content, "mouseenter");
      send(content, "mouseleave");
      send(trigger, "mouseenter");
      vi.advanceTimersByTime(1000);
      expect(content.getAttribute("data-state")).toBe("open");
    });

    it("does not hide one that show() opened by only crossing it", () => {
      tooltip.show();
      send(content, "mouseenter");
      send(content, "mouseleave");
      vi.advanceTimersByTime(1000);
      expect(content.getAttribute("data-state")).toBe("open");
    });

    it("closes with Escape under the pointer, and does not come back", () => {
      showWithHover();
      send(trigger, "mouseleave");
      send(content, "mouseenter");
      document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      expect(content.getAttribute("data-state")).toBe("closed");
      send(content, "mouseleave");
      vi.advanceTimersByTime(1000);
      expect(content.getAttribute("data-state")).toBe("closed");
    });

    it("goes to the trigger where the content covers it, until it leaves the trigger", () => {
      const button = document.createElement("button");
      trigger.append(button);
      const isCovering = () => content.hasAttribute("data-hp-covers-trigger");
      let stack: Element[] = [content, document.body];
      document.elementsFromPoint = () => stack;
      try {
        showWithHover();
        send(trigger, "mouseleave");
        send(content, "mouseenter");
        expect(isCovering()).toBe(false);

        stack = [content, button, trigger, document.body];
        send(content, "mousemove");
        expect(isCovering()).toBe(true);
        content.dispatchEvent(new MouseEvent("mouseleave", { relatedTarget: button }));
        send(trigger, "mouseenter");
        expect(isCovering()).toBe(true);

        send(trigger, "mouseleave");
        expect(isCovering()).toBe(false);

        // And until it leaves both.
        send(content, "mouseenter");
        expect(isCovering()).toBe(true);
        send(content, "mouseleave");
        expect(isCovering()).toBe(false);

        // It opens under a pointer that does not move.
        tooltip.hide();
        showWithHover();
        expect(isCovering()).toBe(true);
        tooltip.hide();
        expect(isCovering()).toBe(false);

        // Not with another place for the content, or after the pointer has left.
        stack = [button, trigger, document.body];
        showWithHover();
        expect(isCovering()).toBe(false);
        send(trigger, "mouseleave");
        tooltip.hide();
        stack = [content, button, trigger, document.body];
        tooltip.show();
        expect(isCovering()).toBe(false);
      } finally {
        delete (document as Partial<Document>).elementsFromPoint;
      }
    });

    // The browser takes the content for transparent until the pointer has left the trigger.
    it("keeps it when one jump goes from the trigger to the content", () => {
      const at = (type: string, clientX: number) =>
        new MouseEvent(type, { clientX, bubbles: true });
      document.elementFromPoint = (x) => (x >= 50 && x < 70 ? content : document.body);
      try {
        for (const next of [70, 60]) {
          showWithHover();
          trigger.dispatchEvent(at("mouseleave", 50));
          // The move of the jump itself, still on what is under the content.
          document.body.dispatchEvent(at("mousemove", 50));
          vi.advanceTimersByTime(1000);
          expect(content.getAttribute("data-state")).toBe("open");

          document.body.dispatchEvent(at("mousemove", next));
          vi.advanceTimersByTime(1000);
          expect(content.getAttribute("data-state")).toBe(next === 60 ? "open" : "closed");
        }
        // It got to the text: now only leaving it counts.
        send(content, "mouseenter");
        document.body.dispatchEvent(at("mousemove", 70));
        vi.advanceTimersByTime(1000);
        expect(content.getAttribute("data-state")).toBe("open");
        send(content, "mouseleave");
        vi.advanceTimersByTime(150);
        expect(content.getAttribute("data-state")).toBe("closed");
      } finally {
        delete (document as Partial<Document>).elementFromPoint;
      }
    });

    it("looks where the pointer is after that jump until it is off both, or the tooltip closes", () => {
      const at = (type: string, clientX: number, relatedTarget: Element | null = trigger) =>
        new MouseEvent(type, { clientX, bubbles: true, relatedTarget });
      const elementFromPoint = vi.fn((x: number) => {
        if (x >= 70) return document.body;
        return x >= 50 ? content : trigger;
      });
      document.elementFromPoint = elementFromPoint;
      const jump = () => {
        showWithHover();
        trigger.dispatchEvent(at("mouseleave", 50));
      };
      const state = () => {
        vi.advanceTimersByTime(1000);
        return content.getAttribute("data-state");
      };
      try {
        // Into an iframe there is no mousemove.
        jump();
        document.body.dispatchEvent(at("mousemove", 60));
        document.body.dispatchEvent(at("mousemove", 10));
        expect(state()).toBe("open");
        document.body.dispatchEvent(at("mouseover", 80));
        expect(state()).toBe("closed");

        // Out of the window, from the place of the jump.
        jump();
        document.body.dispatchEvent(at("mouseout", 50, null));
        expect(state()).toBe("closed");

        const press = () =>
          document.body.dispatchEvent(
            new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
          );
        const ends = [() => tooltip.hide(), press, () => send(content, "mouseenter")];
        for (const end of ends) {
          jump();
          end();
          elementFromPoint.mockClear();
          document.body.dispatchEvent(at("mousemove", 80));
          expect(elementFromPoint).not.toHaveBeenCalled();
          tooltip.hide();
        }
      } finally {
        delete (document as Partial<Document>).elementFromPoint;
      }
    });

    it("keeps it when that jump goes back to the trigger", () => {
      document.elementFromPoint = (x) => (x === 0 ? content : trigger);
      try {
        showWithHover();
        send(trigger, "mouseleave");
        send(trigger, "mouseenter");
        trigger.dispatchEvent(new MouseEvent("mousemove", { clientX: 5, bubbles: true }));
        vi.advanceTimersByTime(1000);
        expect(content.getAttribute("data-state")).toBe("open");
      } finally {
        delete (document as Partial<Document>).elementFromPoint;
      }
    });

    // Safari tells the new content about the pointer only when the pointer moves.
    it("keeps it when another content takes its place under a pointer that does not move", () => {
      const at = (type: string, clientX: number) =>
        new MouseEvent(type, { clientX, bubbles: true, relatedTarget: document.body });
      const find = () => tooltip.querySelector<HeadlessTooltipContent>("hp-tooltip-content")!;
      const replace = () => {
        find().remove();
        tooltip.append(document.createElement("hp-tooltip-content"));
      };
      const state = () => {
        vi.advanceTimersByTime(1000);
        return find().getAttribute("data-state");
      };
      const moveOntoText = () => {
        showWithHover();
        send(trigger, "mouseleave");
        find().dispatchEvent(at("mouseenter", 10));
        find().dispatchEvent(at("mousemove", 60));
      };
      let end = 70;
      document.elementFromPoint = (x) => (x >= 50 && x < end ? find() : document.body);
      try {
        moveOntoText();
        replace();
        expect(state()).toBe("open");
        // It can leave with no move on the new one.
        document.body.dispatchEvent(at("mousemove", 80));
        expect(state()).toBe("closed");

        // The new one is not under the pointer.
        content = find();
        moveOntoText();
        end = 55;
        replace();
        expect(state()).toBe("closed");

        // The pointer left while there was none.
        content = find();
        end = 70;
        moveOntoText();
        content.remove();
        document.body.dispatchEvent(at("mousemove", 80));
        tooltip.append(content);
        expect(state()).toBe("closed");
      } finally {
        delete (document as Partial<Document>).elementFromPoint;
      }
    });

    it("cancels a click on the text only inside a label, and not on a link of the text", () => {
      const click = (element: Element) =>
        !element.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
      content.innerHTML = `<b>text</b> <a href="#there">link</a>`;
      expect(click(content.querySelector("b")!)).toBe(false);

      const label = document.createElement("label");
      document.body.append(label);
      label.append(tooltip);
      expect(click(content)).toBe(true);
      expect(click(content.querySelector("b")!)).toBe(true);
      expect(click(content.querySelector("a")!)).toBe(false);
      expect(click(trigger)).toBe(false);
      label.remove();

      // The label can be outside the shadow root that holds the tooltip.
      const host = document.createElement("div");
      host.attachShadow({ mode: "closed" }).append(tooltip);
      const outer = document.createElement("label");
      outer.append(host);
      document.body.append(outer);
      const clickThrough = (element: Element) =>
        !element.dispatchEvent(
          new MouseEvent("click", { bubbles: true, cancelable: true, composed: true }),
        );
      expect(clickThrough(content)).toBe(true);
      expect(clickThrough(content.querySelector("a")!)).toBe(false);
      outer.remove();
    });
  });

  describe("moved, or removed and added again, while it is visible", () => {
    const ways: [string, () => void][] = [
      ["hover", () => trigger.dispatchEvent(new MouseEvent("mouseenter"))],
      ["focus", () => trigger.focus()],
      ["show()", () => tooltip.show()],
    ];

    it.each(ways)("comes back closed, and the first %s shows it", (_, show) => {
      const onOpen = vi.fn();
      const onClose = vi.fn();
      tooltip.show();
      tooltip.addEventListener("hp-open", onOpen);
      tooltip.addEventListener("hp-close", onClose);

      const destination = document.createElement("div");
      document.body.append(destination);
      destination.append(tooltip);
      expect(content.getAttribute("data-state")).toBe("closed");
      expect(content.getAttribute("aria-hidden")).toBe("true");
      expect(trigger.hasAttribute("aria-describedby")).toBe(false);

      trigger.dispatchEvent(new MouseEvent("mouseleave"));
      vi.advanceTimersByTime(1000);
      expect(onClose).not.toHaveBeenCalled();

      show();
      vi.advanceTimersByTime(300);
      expect(content.getAttribute("data-state")).toBe("open");
      expect(content.getAttribute("aria-hidden")).toBe("false");
      expect(trigger.getAttribute("aria-describedby")).toBe(content.id);
      expect(onOpen).toHaveBeenCalledTimes(1);
      destination.remove();
    });

    it("is closed as soon as it leaves the document", () => {
      tooltip.show();
      tooltip.remove();
      expect(content.getAttribute("data-state")).toBe("closed");
    });
  });

  it("shown out of the document, it is open when it gets there, and closes with Escape", () => {
    tooltip.remove();
    tooltip.show();
    document.body.append(tooltip);
    expect(content.getAttribute("data-state")).toBe("open");
    expect(trigger.getAttribute("aria-describedby")).toBe(content.id);

    document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(content.getAttribute("data-state")).toBe("closed");
  });

  it("API pública show()/hide() funciona correctamente", () => {
    tooltip.show();
    expect(content.getAttribute("data-state")).toBe("open");

    tooltip.hide();
    expect(content.getAttribute("data-state")).toBe("closed");
  });

  it("no emite eventos duplicados en llamadas repetidas", () => {
    let openCount = 0;
    tooltip.addEventListener("hp-open", () => openCount++);
    tooltip.show();
    tooltip.show(); // no-op
    expect(openCount).toBe(1);
  });
});

describe("hp-tooltip-trigger disabled", () => {
  it("leaves the tab sequence while disabled", async () => {
    const root = document.createElement("hp-tooltip");
    const trigger = document.createElement("hp-tooltip-trigger") as any;
    trigger.disabled = true;
    root.append(trigger, document.createElement("hp-tooltip-content"));
    document.body.replaceChildren(root);
    await trigger.updateComplete;
    expect(trigger.hasAttribute("tabindex")).toBe(false);
    trigger.disabled = false;
    await trigger.updateComplete;
    expect(trigger.getAttribute("tabindex")).toBe("0");
  });
});

describe("tab stop of hp-tooltip-trigger", () => {
  // The trigger learns of what arrives inside it from a MutationObserver, and hp-tooltip
  // finds a trigger that arrived after it two frames later.
  const settle = async () => {
    for (let i = 0; i < 3; i++) {
      await new Promise((resolve) => setTimeout(resolve));
      await new Promise(requestAnimationFrame);
    }
  };

  async function mount(inner: string, attributes = "") {
    document.body.innerHTML = `
      <hp-tooltip>
        <hp-tooltip-trigger ${attributes}>${inner}</hp-tooltip-trigger>
        <hp-tooltip-content>Saves the file</hp-tooltip-content>
      </hp-tooltip>`;
    await settle();
    return document.querySelector("hp-tooltip-trigger") as HeadlessTooltipTrigger;
  }
  async function setDisabled(trigger: HeadlessTooltipTrigger, disabled: boolean) {
    trigger.toggleAttribute("disabled", disabled);
    await settle();
  }

  afterEach(() => (document.body.innerHTML = ""));

  it("is one when the trigger has no control inside", async () => {
    const trigger = await mount("Info");
    expect(trigger.getAttribute("tabindex")).toBe("0");
  });

  it.each([
    ["a button", `<button>Save</button>`],
    ["a link", `<a href="#">Docs</a>`],
    ["an input", `<input />`],
    ["a control that is not a direct child", `<span><button>Save</button></span>`],
    ["an element with a tabindex", `<span tabindex="0">Save</span>`],
    [
      "a link with a disabled attribute, which does not disable it",
      `<a href="#" disabled>Docs</a>`,
    ],
    ["a listbox that is itself the control", `<div role="listbox" tabindex="0"></div>`],
  ])("is not one around %s, so that Tab stops once", async (_, inner) => {
    const trigger = await mount(inner);
    expect(trigger.hasAttribute("tabindex")).toBe(false);
  });

  it("is not one for a button that arrives after the trigger connected", async () => {
    const trigger = document.createElement("hp-tooltip-trigger");
    document.body.append(trigger);
    expect(trigger.getAttribute("tabindex")).toBe("0");

    trigger.append(document.createElement("button"));
    await settle();
    expect(trigger.hasAttribute("tabindex")).toBe(false);
  });

  it("is one again when the button is removed", async () => {
    const trigger = await mount(`<button>Save</button>`);
    trigger.querySelector("button")!.remove();
    await settle();
    expect(trigger.getAttribute("tabindex")).toBe("0");
  });

  it("is one around a disabled button, until the button is enabled", async () => {
    const trigger = await mount(`<button disabled>Save</button>`);
    expect(trigger.getAttribute("tabindex")).toBe("0");

    trigger.querySelector("button")!.disabled = false;
    await settle();
    expect(trigger.hasAttribute("tabindex")).toBe(false);

    trigger.querySelector("button")!.disabled = true;
    await settle();
    expect(trigger.getAttribute("tabindex")).toBe("0");
  });

  it("is not one for an element inside it that gets a tabindex later", async () => {
    const trigger = await mount(`<span>Save</span>`);
    expect(trigger.getAttribute("tabindex")).toBe("0");

    trigger.querySelector("span")!.setAttribute("tabindex", "0");
    await settle();
    expect(trigger.hasAttribute("tabindex")).toBe(false);
  });

  it.each(["0", "-1", "5"])("keeps tabindex=%s of the author around a button", async (value) => {
    const trigger = await mount(`<button>Save</button>`, `tabindex="${value}"`);
    expect(trigger.getAttribute("tabindex")).toBe(value);

    trigger.querySelector("button")!.remove();
    await settle();
    expect(trigger.getAttribute("tabindex")).toBe(value);
  });

  it("keeps a tabindex that the author writes later", async () => {
    const trigger = await mount("Info");
    trigger.setAttribute("tabindex", "0");
    trigger.append(document.createElement("button"));
    await settle();
    expect(trigger.getAttribute("tabindex")).toBe("0");
  });

  it("keeps a tabindex written while the trigger was out of the document", async () => {
    const trigger = await mount("Info");
    trigger.remove();
    trigger.setAttribute("tabindex", "-1");
    trigger.append(document.createElement("button"));
    document.body.append(trigger);
    await settle();
    expect(trigger.getAttribute("tabindex")).toBe("-1");
  });

  it("keeps a tabindex written just before the trigger leaves the document", async () => {
    const trigger = await mount("Info");
    // The same value as its own: only the record of the write tells them apart.
    trigger.setAttribute("tabindex", "0");
    trigger.remove();
    trigger.append(document.createElement("button"));
    document.body.append(trigger);
    await settle();
    expect(trigger.getAttribute("tabindex")).toBe("0");
  });

  // A composite keeps one tab stop and writes -1 on its other items, which arrow keys reach.
  it.each(["toolbar", "tablist", "radiogroup", "menubar", "menu", "grid"])(
    "is not one around an item of a %s that has tabindex=-1",
    async (role) => {
      document.body.innerHTML = `
        <div role="${role}">
          <hp-tooltip>
            <hp-tooltip-trigger><button tabindex="-1">Save</button></hp-tooltip-trigger>
            <hp-tooltip-content>Saves the file</hp-tooltip-content>
          </hp-tooltip>
        </div>`;
      await settle();
      expect(document.querySelector("hp-tooltip-trigger")!.hasAttribute("tabindex")).toBe(false);
    },
  );

  it.each([
    ["an element with the role of a tab", "tablist", `<span role="tab" tabindex="-1">Files</span>`],
    [
      "an element with the role of a button",
      "toolbar",
      `<span role="button" tabindex="-1">B</span>`,
    ],
  ])("is not one around %s that has tabindex=-1 in a %s", async (_, role, inner) => {
    document.body.innerHTML = `
      <div role="${role}">
        <hp-tooltip>
          <hp-tooltip-trigger>${inner}</hp-tooltip-trigger>
          <hp-tooltip-content>Saves the file</hp-tooltip-content>
        </hp-tooltip>
      </div>`;
    await settle();
    expect(document.querySelector("hp-tooltip-trigger")!.hasAttribute("tabindex")).toBe(false);
  });

  // Only code can focus it: the composite does not take it for one of its items.
  it.each([
    ["an element with no role", `<span tabindex="-1">Info</span>`],
    ["an image", `<span role="img" tabindex="-1">i</span>`],
  ])("is one in a toolbar around %s that has tabindex=-1", async (_, inner) => {
    document.body.innerHTML = `
      <div role="toolbar">
        <button>Bold</button>
        <hp-tooltip>
          <hp-tooltip-trigger>${inner}</hp-tooltip-trigger>
          <hp-tooltip-content>Saves the file</hp-tooltip-content>
        </hp-tooltip>
      </div>`;
    await settle();
    expect(document.querySelector("hp-tooltip-trigger")!.getAttribute("tabindex")).toBe("0");
  });

  it("does not take the menu of a control for an item of the toolbar around it", async () => {
    document.body.innerHTML = `
      <div role="toolbar">
        <hp-tooltip>
          <hp-tooltip-trigger><div role="menu" tabindex="-1"></div></hp-tooltip-trigger>
          <hp-tooltip-content>Saves the file</hp-tooltip-content>
        </hp-tooltip>
      </div>`;
    await settle();
    expect(document.querySelector("hp-tooltip-trigger")!.getAttribute("tabindex")).toBe("0");
  });

  describe("around a control that Tab does not stop on", () => {
    it.each([
      ["a hidden button", `<button hidden>Save</button><span>icon</span>`],
      ["a button in a hidden element", `<span hidden><button>Save</button></span>`],
      ["a button in an inert element", `<span inert><button>Save</button></span>`],
      ["an element with tabindex=-1", `<span tabindex="-1">Info</span>`],
      ["a button with tabindex=-1", `<button tabindex="-1">Save</button>`],
      ["an element with a role and tabindex=-1", `<span role="img" tabindex="-1">i</span>`],
      ["an element with an empty tabindex", `<span tabindex="">Info</span>`],
      ["a hidden input", `<input type="hidden" />`],
      ["a link without href", `<a>Docs</a>`],
      ["a control that is only in a menu", `<div role="menu"><button>Item</button></div>`],
    ])("is one around %s", async (_, inner) => {
      const trigger = await mount(inner);
      expect(trigger.getAttribute("tabindex")).toBe("0");
    });

    it("is one around a button in a disabled fieldset", async () => {
      // happy-dom does not answer :disabled for the controls of a disabled fieldset.
      const matches = HTMLElement.prototype.matches;
      const spy = vi.spyOn(HTMLElement.prototype, "matches").mockImplementation(function (
        this: HTMLElement,
        selector: string,
      ) {
        if (selector.includes(":disabled") && this.closest("fieldset[disabled]")) return true;
        return matches.call(this, selector);
      });
      const trigger = await mount(`<fieldset disabled><button>Save</button></fieldset>`);
      spy.mockRestore();
      expect(trigger.getAttribute("tabindex")).toBe("0");
    });

    it.each(["hidden", "inert"])("is one again when the button gets %s later", async (name) => {
      const trigger = await mount(`<button>Save</button>`);
      expect(trigger.hasAttribute("tabindex")).toBe(false);

      trigger.querySelector("button")!.toggleAttribute(name, true);
      await settle();
      expect(trigger.getAttribute("tabindex")).toBe("0");

      trigger.querySelector("button")!.toggleAttribute(name, false);
      await settle();
      expect(trigger.hasAttribute("tabindex")).toBe(false);
    });

    describe("because of its styles", () => {
      type Checkable = { checkVisibility?: () => boolean };
      const proto = HTMLElement.prototype as Checkable;

      // happy-dom has no layout: `data-unrendered` stands for display: none or
      // visibility: hidden, which change with no mutation that the trigger could observe.
      beforeEach(() => {
        proto.checkVisibility = function (this: HTMLElement) {
          return this.closest("[data-unrendered]") === null;
        };
      });
      afterEach(() => {
        delete proto.checkVisibility;
      });

      it("is one around a button that is not rendered", async () => {
        const trigger = await mount(`<button data-unrendered>Save</button><span>icon</span>`);
        expect(trigger.getAttribute("tabindex")).toBe("0");
      });

      it("looks at the styles in the frame after it connects with the button already inside", async () => {
        const trigger = document.createElement("hp-tooltip-trigger");
        trigger.innerHTML = `<button data-unrendered>Save</button>`;
        document.body.append(trigger);
        // By the markup alone, so that connecting many triggers computes no styles.
        expect(trigger.hasAttribute("tabindex")).toBe(false);

        await new Promise(requestAnimationFrame);
        expect(trigger.getAttribute("tabindex")).toBe("0");
      });

      it("looks again when the pointer comes over the trigger", async () => {
        const trigger = await mount(`<button>Save</button>`);
        const button = trigger.querySelector("button")!;
        button.dataset.unrendered = "";
        expect(trigger.hasAttribute("tabindex")).toBe(false);

        trigger.dispatchEvent(new MouseEvent("mouseenter"));
        expect(trigger.getAttribute("tabindex")).toBe("0");

        delete button.dataset.unrendered;
        trigger.dispatchEvent(new MouseEvent("mouseenter"));
        expect(trigger.hasAttribute("tabindex")).toBe(false);
      });

      it("looks again before Tab moves the focus, wherever the focus is", async () => {
        const trigger = await mount(`<button>Save</button>`);
        const button = trigger.querySelector("button")!;
        const pressTab = () =>
          document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
        button.dataset.unrendered = "";

        document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "a", bubbles: true }));
        expect(trigger.hasAttribute("tabindex")).toBe(false);
        pressTab();
        expect(trigger.getAttribute("tabindex")).toBe("0");

        delete button.dataset.unrendered;
        pressTab();
        expect(trigger.hasAttribute("tabindex")).toBe(false);

        trigger.remove();
        button.dataset.unrendered = "";
        pressTab();
        expect(trigger.hasAttribute("tabindex")).toBe(false);
      });

      it("looks again when the focus comes into the trigger and when the tooltip shows", async () => {
        const trigger = await mount(`<button>Save</button><span tabindex="-1">icon</span>`);
        const button = trigger.querySelector("button")!;
        button.dataset.unrendered = "";
        trigger.querySelector("span")!.focus();
        expect(trigger.getAttribute("tabindex")).toBe("0");

        delete button.dataset.unrendered;
        const tooltip = trigger.closest("hp-tooltip") as HeadlessTooltip;
        tooltip.hide();
        tooltip.show();
        expect(trigger.hasAttribute("tabindex")).toBe(false);
      });

      it("takes the button as rendered while the trigger itself is not, as in a closed dialog", async () => {
        document.body.innerHTML = `
          <div data-unrendered>
            <hp-tooltip>
              <hp-tooltip-trigger><button>Save</button></hp-tooltip-trigger>
              <hp-tooltip-content>Saves the file</hp-tooltip-content>
            </hp-tooltip>
          </div>`;
        await settle();
        expect(document.querySelector("hp-tooltip-trigger")!.hasAttribute("tabindex")).toBe(false);
      });
    });
  });

  describe("aria-describedby while the tooltip is open", () => {
    const open = async (inner: string) => {
      const trigger = await mount(inner);
      const tooltip = trigger.closest("hp-tooltip") as HeadlessTooltip;
      const content = tooltip.querySelector("hp-tooltip-content")!;
      tooltip.show();
      return { trigger, tooltip, content };
    };

    it("is set on a control that arrives in the trigger", async () => {
      const { trigger, content } = await open(`<button>Save</button>`);
      const late = document.createElement("button");
      trigger.append(late);
      await settle();
      expect(late.getAttribute("aria-describedby")).toBe(content.id);
      expect(content.getAttribute("data-state")).toBe("open");
    });

    it("moves from the trigger to the first control that arrives", async () => {
      const { trigger, content } = await open("Info");
      expect(trigger.getAttribute("aria-describedby")).toBe(content.id);

      const late = document.createElement("button");
      trigger.append(late);
      await settle();
      expect(late.getAttribute("aria-describedby")).toBe(content.id);
      expect(trigger.hasAttribute("aria-describedby")).toBe(false);
    });

    it("is taken from a control that is moved out of the trigger", async () => {
      const { trigger, content } = await open(`<button>Save</button><button>Copy</button>`);
      const [save, copy] = trigger.querySelectorAll("button");
      document.body.append(save);
      await settle();
      expect(save.hasAttribute("aria-describedby")).toBe(false);
      expect(copy.getAttribute("aria-describedby")).toBe(content.id);
      expect(content.getAttribute("data-state")).toBe("open");
    });

    it("is taken from a control that stops being one", async () => {
      const { trigger, content } = await open(`<button>Save</button>`);
      const button = trigger.querySelector("button")!;
      button.disabled = true;
      await settle();
      expect(button.hasAttribute("aria-describedby")).toBe(false);
      expect(trigger.getAttribute("aria-describedby")).toBe(content.id);
    });

    it("is taken from a control that was moved out, when the tooltip is removed", async () => {
      const { trigger, tooltip, content } = await open(`<button>Save</button>`);
      const button = trigger.querySelector("button")!;
      // No time for the trigger to see the move: the tooltip goes in the same task.
      document.body.append(button);
      expect(button.getAttribute("aria-describedby")).toBe(content.id);

      tooltip.remove();
      expect(button.hasAttribute("aria-describedby")).toBe(false);
    });

    it("is taken from the controls and from the trigger when the tooltip is removed", async () => {
      const { trigger, tooltip } = await open(`<button>Save</button>`);
      const button = trigger.querySelector("button")!;
      tooltip.remove();
      expect(button.hasAttribute("aria-describedby")).toBe(false);

      const plain = await open("Info");
      plain.tooltip.remove();
      expect(plain.trigger.hasAttribute("aria-describedby")).toBe(false);
    });

    it("leaves what the author wrote when the tooltip is removed", async () => {
      const { trigger, tooltip, content } = await open(
        `<button aria-describedby="hint">Save</button>`,
      );
      const button = trigger.querySelector("button")!;
      expect(button.getAttribute("aria-describedby")).toBe(`hint ${content.id}`);

      tooltip.remove();
      expect(button.getAttribute("aria-describedby")).toBe("hint");
    });

    it("is not set again for a tooltip that came back to the document closed", async () => {
      const { trigger, tooltip, content } = await open(`<button>Save</button>`);
      const parent = tooltip.parentElement!;
      tooltip.remove();
      parent.append(tooltip);
      await settle();
      expect(content.getAttribute("data-state")).toBe("closed");

      const late = document.createElement("button");
      trigger.append(late);
      await settle();
      expect(late.hasAttribute("aria-describedby")).toBe(false);
      expect(trigger.querySelector("button")!.hasAttribute("aria-describedby")).toBe(false);
    });
  });

  describe("while the trigger has focus", () => {
    it("keeps its tabindex when the button inside becomes usable, so that focus is not lost", async () => {
      const trigger = await mount(`<button disabled>Save</button>`);
      const button = trigger.querySelector("button")!;
      trigger.focus();
      expect(document.activeElement).toBe(trigger);

      button.disabled = false;
      await settle();
      expect(trigger.getAttribute("tabindex")).toBe("0");
      expect(document.activeElement).toBe(trigger);
      expect(document.querySelector("hp-tooltip-content")!.getAttribute("data-state")).toBe("open");
    });

    it("gives it up when focus moves on to the button", async () => {
      const trigger = await mount(`<button disabled>Save</button>`);
      const button = trigger.querySelector("button")!;
      trigger.focus();
      button.disabled = false;
      await settle();

      const content = document.querySelector("hp-tooltip-content")!;
      expect(trigger.getAttribute("aria-describedby")).toBe(content.id);

      button.focus();
      expect(trigger.hasAttribute("tabindex")).toBe(false);
      expect(content.getAttribute("data-state")).toBe("open");
      // The description moves with the tab stop.
      expect(button.getAttribute("aria-describedby")).toBe(content.id);
      expect(trigger.hasAttribute("aria-describedby")).toBe(false);
    });

    it("gives it up when focus leaves the trigger", async () => {
      const trigger = await mount(`<button disabled>Save</button>`);
      trigger.focus();
      trigger.querySelector("button")!.disabled = false;
      await settle();

      trigger.blur();
      expect(trigger.hasAttribute("tabindex")).toBe(false);
    });
  });

  it("leaves the tabindex off after the author removes it", async () => {
    const trigger = await mount("Info");
    trigger.removeAttribute("tabindex");
    await settle();
    expect(trigger.hasAttribute("tabindex")).toBe(false);

    trigger.append(document.createElement("button"));
    trigger.querySelector("button")!.remove();
    await settle();
    trigger.dispatchEvent(new MouseEvent("mouseenter"));
    expect(trigger.hasAttribute("tabindex")).toBe(false);
  });

  it("keeps tabindex=0 written by the author while the trigger was out of the document", async () => {
    const trigger = await mount("Info");
    const parent = trigger.parentElement!;
    trigger.remove();
    // The same value as its own: only the record of the write tells them apart.
    trigger.setAttribute("tabindex", "0");
    trigger.append(document.createElement("button"));
    parent.prepend(trigger);
    await settle();
    expect(trigger.getAttribute("tabindex")).toBe("0");
  });

  it("does not become one when it is enabled around a button", async () => {
    const trigger = await mount(`<button>Save</button>`, "disabled");
    expect(trigger.hasAttribute("tabindex")).toBe(false);

    await setDisabled(trigger, false);
    expect(trigger.hasAttribute("tabindex")).toBe(false);

    await setDisabled(trigger, true);
    await setDisabled(trigger, false);
    expect(trigger.hasAttribute("tabindex")).toBe(false);
  });

  it("is one again when it is enabled without a control inside", async () => {
    const trigger = await mount("Info");
    await setDisabled(trigger, true);
    expect(trigger.hasAttribute("tabindex")).toBe(false);

    await setDisabled(trigger, false);
    expect(trigger.getAttribute("tabindex")).toBe("0");

    // The tabindex that came back is still its own: a button takes it away.
    trigger.append(document.createElement("button"));
    await settle();
    expect(trigger.hasAttribute("tabindex")).toBe(false);
  });

  it("gets back the tabindex of the author when it is enabled around a button", async () => {
    const trigger = await mount(`<button>Save</button>`, `tabindex="0"`);
    await setDisabled(trigger, true);
    expect(trigger.hasAttribute("tabindex")).toBe(false);

    await setDisabled(trigger, false);
    expect(trigger.getAttribute("tabindex")).toBe("0");
  });

  it("does not react to a button that arrives while it is disabled", async () => {
    const trigger = await mount("Info", "disabled");
    trigger.append(document.createElement("button"));
    await settle();
    expect(trigger.hasAttribute("tabindex")).toBe(false);

    await setDisabled(trigger, false);
    expect(trigger.hasAttribute("tabindex")).toBe(false);
  });
});

describe("hp-tooltip around a button of hp-toolbar", () => {
  const settle = async () => {
    for (let i = 0; i < 3; i++) {
      await new Promise((resolve) => setTimeout(resolve));
      await new Promise(requestAnimationFrame);
    }
  };
  const get = (id: string) => document.getElementById(id)!;
  const tabStops = () =>
    [...document.querySelectorAll("hp-toolbar [tabindex='0']")].map((el) => el.id || el.localName);

  beforeEach(async () => {
    await import("../../toolbar/src/index.js");
    document.body.innerHTML = `
      <hp-toolbar>
        <button id="a">A</button>
        <hp-tooltip>
          <hp-tooltip-trigger id="trigger"><button id="b">B</button></hp-tooltip-trigger>
          <hp-tooltip-content id="tip">Bold</hp-tooltip-content>
        </hp-tooltip>
        <button id="c">C</button>
      </hp-toolbar>`;
    await settle();
  });
  afterEach(() => (document.body.innerHTML = ""));

  it("stays a tab stop around an element that the toolbar does not take for an item", async () => {
    document.body.innerHTML = `
      <hp-toolbar>
        <button id="a">A</button>
        <hp-tooltip>
          <hp-tooltip-trigger id="trigger"><span tabindex="-1">Info</span></hp-tooltip-trigger>
          <hp-tooltip-content id="tip">Explains</hp-tooltip-content>
        </hp-tooltip>
      </hp-toolbar>`;
    await settle();
    expect(get("trigger").getAttribute("tabindex")).toBe("0");
  });

  it("leaves the toolbar with a single tab stop", () => {
    expect(get("trigger").hasAttribute("tabindex")).toBe(false);
    expect(tabStops()).toEqual(["a"]);
  });

  it("shows for the button that the arrow keys reach, and is still no tab stop", async () => {
    get("a").focus();
    get("a").dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    await settle();

    expect(document.activeElement).toBe(get("b"));
    expect(get("tip").getAttribute("data-state")).toBe("open");
    expect(get("b").getAttribute("aria-describedby")).toBe("tip");
    expect(get("trigger").hasAttribute("tabindex")).toBe(false);
    expect(tabStops()).toEqual(["b"]);
  });
});
