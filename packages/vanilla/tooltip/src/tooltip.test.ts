import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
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
    trigger.dispatchEvent(new FocusEvent("focus"));
    expect(content.getAttribute("data-state")).toBe("open");
    expect(trigger.getAttribute("aria-describedby")).toBe(content.id);
  });

  it("oculta el tooltip tras el delay de blur", () => {
    trigger.dispatchEvent(new FocusEvent("focus"));
    trigger.dispatchEvent(new FocusEvent("blur"));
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
      trigger.dispatchEvent(new FocusEvent("focus"));
      trigger.dispatchEvent(new FocusEvent("blur"));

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
      trigger.dispatchEvent(new FocusEvent("focus"));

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

    it("ignores other keys and an Escape that belongs to a text composition", () => {
      tooltip.show();

      expect(press(trigger, "Enter").defaultPrevented).toBe(false);
      const composing = new KeyboardEvent("keydown", {
        key: "Escape",
        bubbles: true,
        cancelable: true,
        isComposing: true,
      });
      document.body.dispatchEvent(composing);

      expect(composing.defaultPrevented).toBe(false);
      expect(content.getAttribute("data-state")).toBe("open");
    });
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
