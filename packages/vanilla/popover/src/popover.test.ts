import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import "./index.js"; // triggers @customElement decorator registration
import type { HeadlessPopover, HeadlessPopoverTrigger, HeadlessPopoverContent } from "./popover.js";

/** A click outside closes the popover one task later, after the handlers of the page. */
const nextTask = () => new Promise((resolve) => setTimeout(resolve));

describe("HpPopover", () => {
  let popover: HeadlessPopover;
  let trigger: HeadlessPopoverTrigger;
  let content: HeadlessPopoverContent;

  beforeEach(() => {
    popover = document.createElement("hp-popover") as HeadlessPopover;
    trigger = document.createElement("hp-popover-trigger") as HeadlessPopoverTrigger;
    content = document.createElement("hp-popover-content") as HeadlessPopoverContent;
    popover.appendChild(trigger);
    popover.appendChild(content);
    document.body.appendChild(popover);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    popover.remove();
  });

  it("inicializa el trigger como focusable", () => {
    expect(trigger.getAttribute("tabindex")).toBe("0");
  });

  it("inicializa el content con role dialog y data-state closed", () => {
    expect(content.getAttribute("role")).toBe("dialog");
    expect(content.getAttribute("data-state")).toBe("closed");
    expect(content.getAttribute("aria-hidden")).toBe("true");
  });

  it("usa solo el atributo que base.css posiciona como fixed", () => {
    expect(content.hasAttribute("data-hp-overlay-content")).toBe(true);
    expect(content.hasAttribute("data-hp-popover-content")).toBe(false);
  });

  it("coloca el content en coordenadas del viewport, no de hp-popover", () => {
    popover.getBoundingClientRect = () => new DOMRect(250, 150, 80, 35);
    trigger.getBoundingClientRect = () => new DOMRect(250, 150, 80, 35);
    // happy-dom no calcula layout: sin esto, el ancho del viewport es 0
    vi.spyOn(document.documentElement, "clientWidth", "get").mockReturnValue(1000);
    popover.open();
    expect(content.style.left).toBe("250px");
    expect(content.style.top).toBe("193px");
  });

  it("is placed once more when it closes, unless the page moved it", () => {
    let top = 150;
    trigger.getBoundingClientRect = () => new DOMRect(250, top, 80, 35);
    const px = (value: string) => parseFloat(value) || 0;
    content.getBoundingClientRect = () =>
      new DOMRect(px(content.style.left), px(content.style.top), 200, 50);
    Object.defineProperty(content, "offsetWidth", { value: 200 });
    Object.defineProperty(content, "offsetHeight", { value: 50 });
    popover.open();
    top = 250;
    popover.close();
    expect(content.style.top).toBe("293px");
    popover.open();
    top = 350;
    window.dispatchEvent(new Event("resize"));
    expect(content.getAttribute("data-state")).toBe("closed");
    expect(content.style.top).toBe("293px");
  });

  it("gives its content no click that was for the trigger under it", () => {
    trigger.getBoundingClientRect = () => new DOMRect(250, 150, 80, 35);
    const button = document.createElement("button");
    const onClick = vi.fn();
    button.addEventListener("click", onClick);
    content.append(button);
    const click = (clientY: number) => {
      const init = { bubbles: true, cancelable: true, detail: 1, clientX: 260, clientY };
      button.dispatchEvent(new MouseEvent("click", init));
    };
    popover.open();
    click(160);
    expect(onClick).not.toHaveBeenCalled();
    expect(content.getAttribute("data-state")).toBe("open");
    click(200);
    button.click();
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it("counts the time for that click from each opening", () => {
    vi.useFakeTimers();
    try {
      trigger.getBoundingClientRect = () => new DOMRect(250, 150, 80, 35);
      const onClick = vi.fn();
      content.addEventListener("click", onClick);
      const click = () => {
        const init = { bubbles: true, cancelable: true, detail: 1, clientX: 260, clientY: 160 };
        content.dispatchEvent(new MouseEvent("click", init));
      };
      popover.open();
      vi.advanceTimersByTime(501);
      // It is open already.
      popover.open();
      click();
      expect(onClick).toHaveBeenCalledTimes(1);
      popover.close();
      popover.open();
      click();
      expect(onClick).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("abre el popover al hacer click en el trigger", () => {
    trigger.dispatchEvent(new MouseEvent("click"));
    expect(content.getAttribute("data-state")).toBe("open");
    expect(content.getAttribute("aria-hidden")).toBe("false");
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(trigger.getAttribute("aria-controls")).toBe(content.id);
  });

  it("cierra el popover al hacer click nuevamente en el trigger", () => {
    trigger.dispatchEvent(new MouseEvent("click"));
    trigger.dispatchEvent(new MouseEvent("click"));
    expect(content.getAttribute("data-state")).toBe("closed");
    expect(content.getAttribute("aria-hidden")).toBe("true");
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
  });

  it("cierra el popover al presionar Escape", () => {
    trigger.dispatchEvent(new MouseEvent("click"));
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(content.getAttribute("data-state")).toBe("closed");
  });

  it("cierra el popover al hacer click fuera del contenido", async () => {
    trigger.dispatchEvent(new MouseEvent("click"));
    document.body.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await nextTask();
    expect(content.getAttribute("data-state")).toBe("closed");
  });

  it("emite hp-open y hp-close en cada transición", () => {
    let openCount = 0;
    let closeCount = 0;
    popover.addEventListener("hp-open", () => openCount++);
    popover.addEventListener("hp-close", () => closeCount++);

    trigger.dispatchEvent(new MouseEvent("click"));
    expect(openCount).toBe(1);

    trigger.dispatchEvent(new MouseEvent("click"));
    expect(closeCount).toBe(1);
  });

  it("open()/close()/toggle() API pública funciona correctamente", () => {
    popover.open();
    expect(content.getAttribute("data-state")).toBe("open");

    popover.close();
    expect(content.getAttribute("data-state")).toBe("closed");

    popover.toggle();
    expect(content.getAttribute("data-state")).toBe("open");

    popover.toggle();
    expect(content.getAttribute("data-state")).toBe("closed");
  });

  it("no emite eventos duplicados en llamadas repetidas", () => {
    let openCount = 0;
    popover.addEventListener("hp-open", () => openCount++);
    popover.open();
    popover.open(); // no-op
    expect(openCount).toBe(1);
  });

  it("no tiene inline styles de visibilidad en el content", () => {
    popover.open();
    expect(content.style.visibility).toBe("");
    expect(content.style.display).toBe("");
    expect(content.style.opacity).toBe("");
    expect(content.style.zIndex).toBe("");
  });

  it("popover content has no aria-modal attribute", async () => {
    popover.open();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    expect(content.hasAttribute("aria-modal")).toBe(false);
  });

  it("popover trigger has aria-haspopup=dialog", () => {
    expect(trigger.getAttribute("aria-haspopup")).toBe("dialog");
  });

  it("removing open popover does not throw on subsequent global events", () => {
    popover.open();
    popover.remove();
    expect(() => {
      window.dispatchEvent(new Event("scroll"));
      document.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    }).not.toThrow();
  });

  it("popover content has aria-labelledby/describedby when title/description present", () => {
    document.body.innerHTML = `
      <hp-popover>
        <hp-popover-trigger>Open</hp-popover-trigger>
        <hp-popover-content>
          <hp-popover-title>Hello</hp-popover-title>
          <hp-popover-description>World</hp-popover-description>
        </hp-popover-content>
      </hp-popover>
    `;
    return new Promise<void>((resolve) => {
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          const content = document.querySelector("hp-popover-content") as HTMLElement;
          const title = document.querySelector("hp-popover-title") as HTMLElement;
          const description = document.querySelector("hp-popover-description") as HTMLElement;
          expect(title.id).toBeTruthy();
          expect(description.id).toBeTruthy();
          expect(content.getAttribute("aria-labelledby")).toBe(title.id);
          expect(content.getAttribute("aria-describedby")).toBe(description.id);
          resolve();
        }),
      );
    });
  });
});

describe("hp-popover trigger and content that connect after the root", () => {
  let popover: HeadlessPopover;
  let trigger: HeadlessPopoverTrigger;
  let content: HeadlessPopoverContent;
  let opens: number;

  const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));

  // happy-dom 20 keeps the answer of a query on the root until the new child has connected, so
  // the child does not find itself in the root, as it does in a browser. Any other change in
  // the root first, like the white space of the markup, drops that answer.
  const appendTo = (root: HTMLElement, part: HTMLElement) => root.append("\n", part);

  // The order of the parser when the definitions are loaded before the markup:
  // the root connects with no children, then each child connects.
  const mountRootFirst = () => {
    popover = document.createElement("hp-popover") as HeadlessPopover;
    trigger = document.createElement("hp-popover-trigger") as HeadlessPopoverTrigger;
    content = document.createElement("hp-popover-content") as HeadlessPopoverContent;
    opens = 0;
    popover.addEventListener("hp-open", () => opens++);
    document.body.replaceChildren(popover);
    popover.append(trigger);
    popover.append(content);
  };

  afterEach(() => {
    document.body.replaceChildren();
  });

  it("hides the content as soon as it connects", () => {
    mountRootFirst();
    expect(content.getAttribute("role")).toBe("dialog");
    expect(content.hasAttribute("data-hp-overlay-content")).toBe(true);
    expect(content.getAttribute("data-state")).toBe("closed");
    expect(content.getAttribute("aria-hidden")).toBe("true");
  });

  it("hides a content that connects before the trigger", () => {
    popover = document.createElement("hp-popover") as HeadlessPopover;
    content = document.createElement("hp-popover-content") as HeadlessPopoverContent;
    document.body.replaceChildren(popover);
    appendTo(popover, content);
    expect(content.getAttribute("data-state")).toBe("closed");
  });

  it("hides the content of a popover that has no trigger, and opens it from code", () => {
    popover = document.createElement("hp-popover") as HeadlessPopover;
    content = document.createElement("hp-popover-content") as HeadlessPopoverContent;
    popover.append(content);
    document.body.replaceChildren(popover);
    expect(content.getAttribute("data-state")).toBe("closed");
    popover.open();
    expect(content.getAttribute("data-state")).toBe("open");
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(content.getAttribute("data-state")).toBe("closed");
    popover.toggle();
    expect(content.getAttribute("data-state")).toBe("open");
  });

  it("opens on a click on the trigger", () => {
    mountRootFirst();
    expect(trigger.getAttribute("aria-haspopup")).toBe("dialog");
    trigger.click();
    expect(content.getAttribute("data-state")).toBe("open");
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
  });

  it("opens with Enter on the trigger", () => {
    mountRootFirst();
    trigger.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    expect(content.getAttribute("data-state")).toBe("open");
  });

  it("toggles once per click after a later frame and after the root connects again", async () => {
    mountRootFirst();
    await nextFrame();
    popover.remove();
    document.body.append(popover);
    trigger.click();
    expect(content.getAttribute("data-state")).toBe("open");
    expect(opens).toBe(1);
    trigger.click();
    expect(content.getAttribute("data-state")).toBe("closed");
  });

  it("follows a trigger that replaces the first one", () => {
    mountRootFirst();
    const next = document.createElement("hp-popover-trigger") as HeadlessPopoverTrigger;
    trigger.replaceWith(next);
    next.click();
    expect(content.getAttribute("data-state")).toBe("open");
    expect(next.getAttribute("aria-expanded")).toBe("true");
    trigger.click();
    expect(content.getAttribute("data-state")).toBe("open");
  });

  it("keeps an open popover open when another part connects", () => {
    mountRootFirst();
    trigger.click();
    content.append(document.createElement("hp-popover-title"));
    popover.append(document.createElement("hp-popover-content"));
    expect(content.getAttribute("data-state")).toBe("open");
  });

  it("shows a content that replaces the first one while the popover is open", () => {
    mountRootFirst();
    let closes = 0;
    popover.addEventListener("hp-close", () => closes++);
    trigger.click();
    const next = document.createElement("hp-popover-content") as HeadlessPopoverContent;
    content.replaceWith(next);
    expect(next.getAttribute("data-state")).toBe("open");
    expect(next.getAttribute("aria-hidden")).toBe("false");
    expect(trigger.getAttribute("aria-controls")).toBe(next.id);
    trigger.click();
    expect(next.getAttribute("data-state")).toBe("closed");
    expect(closes).toBe(1);
    trigger.click();
    expect(next.getAttribute("data-state")).toBe("open");
    expect(opens).toBe(2);
  });

  it("shows a content that arrives after a click on the trigger", () => {
    popover = document.createElement("hp-popover") as HeadlessPopover;
    trigger = document.createElement("hp-popover-trigger") as HeadlessPopoverTrigger;
    content = document.createElement("hp-popover-content") as HeadlessPopoverContent;
    document.body.replaceChildren(popover);
    appendTo(popover, trigger);
    trigger.click();
    appendTo(popover, content);
    expect(content.getAttribute("data-state")).toBe("open");
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(trigger.getAttribute("aria-controls")).toBe(content.id);
    trigger.click();
    expect(content.getAttribute("data-state")).toBe("closed");
  });

  it("stays closed when the content arrives after an Escape", () => {
    popover = document.createElement("hp-popover") as HeadlessPopover;
    trigger = document.createElement("hp-popover-trigger") as HeadlessPopoverTrigger;
    content = document.createElement("hp-popover-content") as HeadlessPopoverContent;
    let closes = 0;
    popover.addEventListener("hp-close", () => closes++);
    document.body.replaceChildren(popover);
    appendTo(popover, trigger);
    trigger.click();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(closes).toBe(1);
    appendTo(popover, content);
    expect(content.getAttribute("data-state")).toBe("closed");
  });

  describe("a root that leaves the document while it is open", () => {
    let closes: number;

    const expectOpen = () => {
      expect(content.getAttribute("data-state")).toBe("open");
      expect(content.getAttribute("aria-hidden")).toBe("false");
      expect(trigger.getAttribute("aria-expanded")).toBe("true");
      expect(trigger.getAttribute("aria-controls")).toBe(content.id);
    };

    beforeEach(() => {
      mountRootFirst();
      closes = 0;
      popover.addEventListener("hp-close", () => closes++);
      trigger.click();
      popover.remove();
    });

    it("is open when it connects again, with no event", async () => {
      await nextFrame();
      document.body.append(popover);
      expectOpen();
      expect(opens).toBe(1);
      expect(closes).toBe(0);
    });

    it("closes with the next click on the trigger, and opens with the one after", () => {
      document.body.append(popover);
      trigger.click();
      expect(content.getAttribute("data-state")).toBe("closed");
      expect(closes).toBe(1);
      trigger.click();
      expectOpen();
      expect(opens).toBe(2);
    });

    it.each([
      ["an Escape", () => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))],
      ["a click outside", () => document.body.click()],
      ["a scroll", () => window.dispatchEvent(new Event("scroll"))],
    ])("closes with %s once it is back, and not before", async (_name, act) => {
      act();
      await nextTask();
      expect(closes).toBe(0);
      document.body.append(popover);
      act();
      await nextTask();
      expect(content.getAttribute("data-state")).toBe("closed");
      expect(closes).toBe(1);
    });

    it("is closed when it connects again if close() was called meanwhile", () => {
      popover.close();
      document.body.append(popover);
      expect(content.getAttribute("data-state")).toBe("closed");
      expect(trigger.getAttribute("aria-expanded")).toBe("false");
      expect(closes).toBe(1);
    });

    it("is closed when it comes back if the click outside that removed it closes it", async () => {
      document.body.append(popover);
      const outside = document.createElement("button");
      outside.addEventListener("click", () => popover.remove());
      document.body.append(outside);
      outside.click();
      await nextTask();
      expect(closes).toBe(1);
      document.body.append(popover);
      expect(content.getAttribute("data-state")).toBe("closed");
      expect(trigger.getAttribute("aria-expanded")).toBe("false");
      await nextTask();
      expect(closes).toBe(1);
      expect(opens).toBe(1);
    });

    it("stops computing its position while it is out", async () => {
      await nextFrame();
      const measure = vi.spyOn(trigger, "getClientRects");
      await nextFrame();
      expect(measure).not.toHaveBeenCalled();
      document.body.append(popover);
      await nextFrame();
      expect(measure).toHaveBeenCalled();
    });
  });

  it("computes its position once in each frame, and only while it is open and connected", async () => {
    mountRootFirst();
    popover.remove();
    const measure = vi.spyOn(trigger, "getClientRects");
    const countInOneFrame = async () => {
      await nextFrame();
      measure.mockClear();
      await nextFrame();
      return measure.mock.calls.length;
    };
    popover.open();
    expect(await countInOneFrame()).toBe(0);
    document.body.append(popover);
    expect(await countInOneFrame()).toBe(1);
    content.replaceWith(
      (content = document.createElement("hp-popover-content") as HeadlessPopoverContent),
    );
    expect(content.getAttribute("data-state")).toBe("open");
    expect(await countInOneFrame()).toBe(1);
    popover.close();
    expect(await countInOneFrame()).toBe(0);
  });

  it("shows a popover that was opened before it connects", () => {
    popover = document.createElement("hp-popover") as HeadlessPopover;
    trigger = document.createElement("hp-popover-trigger") as HeadlessPopoverTrigger;
    content = document.createElement("hp-popover-content") as HeadlessPopoverContent;
    popover.append(trigger, content);
    popover.open();
    document.body.replaceChildren(popover);
    expect(content.getAttribute("data-state")).toBe("open");
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(content.getAttribute("data-state")).toBe("closed");
  });

  describe("parts that move to another root", () => {
    let other: HeadlessPopover;
    let otherContent: HeadlessPopoverContent;

    const mountOther = () => {
      other = document.createElement("hp-popover") as HeadlessPopover;
      otherContent = document.createElement("hp-popover-content") as HeadlessPopoverContent;
      document.body.append(other);
    };

    const move = (part: HTMLElement, root: HTMLElement) => {
      appendTo(root, part);
    };

    it("releases a trigger that moves to another root", () => {
      mountRootFirst();
      mountOther();
      other.append(otherContent);
      move(trigger, other);
      trigger.click();
      expect(otherContent.getAttribute("data-state")).toBe("open");
      expect(content.getAttribute("data-state")).toBe("closed");
      expect(opens).toBe(0);
    });

    it("releases a trigger that leaves a root that is out of the document", () => {
      mountRootFirst();
      mountOther();
      other.append(otherContent);
      popover.remove();
      other.append(trigger);
      trigger.click();
      expect(otherContent.getAttribute("data-state")).toBe("open");
      expect(opens).toBe(0);
    });

    it("releases a content that moves to another root", () => {
      mountRootFirst();
      mountOther();
      move(content, other);
      popover.open();
      expect(content.getAttribute("data-state")).toBe("closed");
      other.open();
      expect(content.getAttribute("data-state")).toBe("open");
    });
  });
});

describe("hp-popover focus on close", () => {
  let popover: HeadlessPopover;
  let trigger: HeadlessPopoverTrigger;
  let content: HeadlessPopoverContent;
  let inside: HTMLButtonElement;
  let outside: HTMLButtonElement;

  const mount = (triggerChild?: HTMLElement) => {
    popover = document.createElement("hp-popover") as HeadlessPopover;
    trigger = document.createElement("hp-popover-trigger") as HeadlessPopoverTrigger;
    content = document.createElement("hp-popover-content") as HeadlessPopoverContent;
    inside = document.createElement("button");
    outside = document.createElement("button");
    if (triggerChild) trigger.append(triggerChild);
    content.append(inside);
    popover.append(trigger, content);
    document.body.replaceChildren(popover, outside);
  };

  const pressEscape = () =>
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));

  beforeEach(() => mount());

  afterEach(() => {
    vi.restoreAllMocks();
    document.body.replaceChildren();
  });

  it("returns focus to the trigger when Escape closes it with focus inside the content", () => {
    trigger.focus();
    trigger.click();
    inside.focus();
    pressEscape();
    expect(content.getAttribute("data-state")).toBe("closed");
    expect(document.activeElement).toBe(trigger);
  });

  it("returns focus from a nested component inside the content", () => {
    const nested = document.createElement("hp-popover");
    const nestedTrigger = document.createElement("hp-popover-trigger");
    nested.append(nestedTrigger, document.createElement("hp-popover-content"));
    content.append(nested);
    popover.open();
    nestedTrigger.focus();
    pressEscape();
    expect(document.activeElement).toBe(trigger);
  });

  it("returns focus to the native button that opened it, when the trigger wraps one", () => {
    const button = document.createElement("button");
    mount(button);
    button.focus();
    button.click();
    expect(content.getAttribute("data-state")).toBe("open");
    inside.focus();
    pressEscape();
    expect(document.activeElement).toBe(button);
  });

  it("falls back to the trigger when the button that opened it is disabled on close", () => {
    const button = document.createElement("button");
    mount(button);
    button.focus();
    button.click();
    inside.focus();
    button.disabled = true;
    // happy-dom focuses disabled buttons; a browser ignores the call
    vi.spyOn(button, "focus").mockImplementation(() => {});
    pressEscape();
    expect(document.activeElement).toBe(trigger);
  });

  it("falls back to the trigger when the element that opened it does not take focus", () => {
    // A custom element with the real button in its shadow root: the opener is the host
    const host = document.createElement("span");
    const shadowButton = document.createElement("button");
    host.attachShadow({ mode: "open" }).append(shadowButton);
    mount(host);
    shadowButton.focus();
    host.click();
    expect(content.getAttribute("data-state")).toBe("open");
    inside.focus();
    // happy-dom focuses any element; a browser ignores the call on a host without delegatesFocus
    vi.spyOn(host, "focus").mockImplementation(() => {});
    pressEscape();
    expect(document.activeElement).toBe(trigger);
  });

  it("does not follow the button that opened it out of the trigger", () => {
    const button = document.createElement("button");
    mount(button);
    button.focus();
    button.click();
    inside.focus();
    document.body.append(button);
    pressEscape();
    expect(document.activeElement).toBe(trigger);
  });

  it("returns focus to the trigger element when it was opened from code", () => {
    mount(document.createElement("button"));
    outside.focus();
    popover.open();
    inside.focus();
    popover.close();
    expect(document.activeElement).toBe(trigger);
  });

  it("returns focus when a control inside the content calls close()", () => {
    inside.addEventListener("click", () => popover.close());
    trigger.focus();
    trigger.click();
    inside.focus();
    inside.click();
    expect(content.getAttribute("data-state")).toBe("closed");
    expect(document.activeElement).toBe(trigger);
  });

  it("has moved focus before hp-close, so a listener can send it elsewhere", () => {
    let activeOnClose: Element | null = null;
    popover.addEventListener("hp-close", () => {
      activeOnClose = document.activeElement;
      outside.focus();
    });
    popover.open();
    inside.focus();
    pressEscape();
    expect(activeOnClose).toBe(trigger);
    expect(document.activeElement).toBe(outside);
  });

  it("does not steal focus from the element clicked outside", async () => {
    trigger.focus();
    trigger.click();
    inside.focus();
    // A real click moves focus on mousedown, before the click event
    outside.focus();
    outside.click();
    await nextTask();
    expect(content.getAttribute("data-state")).toBe("closed");
    expect(document.activeElement).toBe(outside);
  });

  it("leaves focus alone when Escape is pressed with focus outside the content", () => {
    popover.open();
    outside.focus();
    pressEscape();
    expect(content.getAttribute("data-state")).toBe("closed");
    expect(document.activeElement).toBe(outside);
  });

  it("stays open when the focus leaves it", async () => {
    popover.open();
    inside.focus();
    outside.focus();
    await nextTask();
    expect(content.getAttribute("data-state")).toBe("open");
  });

  it("returns focus to the trigger when Escape closes it with no element focused", () => {
    // A press on text of the content takes the focus to the body.
    popover.open();
    expect(document.activeElement).toBe(document.body);
    pressEscape();
    expect(document.activeElement).toBe(trigger);
  });

  it.each([
    ["isComposing", { isComposing: true }],
    ["key code 229", { keyCode: 229 }],
  ])("stays open on the Escape of an input method, with %s", (_name, init) => {
    popover.open();
    inside.focus();
    const key = { key: "Escape", bubbles: true, cancelable: true };
    const event = new KeyboardEvent("keydown", key);
    // happy-dom takes neither of them from the constructor
    for (const [name, value] of Object.entries(init)) Object.defineProperty(event, name, { value });
    inside.dispatchEvent(event);
    expect(content.getAttribute("data-state")).toBe("open");
    expect(event.defaultPrevented).toBe(false);
    inside.dispatchEvent(new KeyboardEvent("keydown", key));
    expect(content.getAttribute("data-state")).toBe("closed");
  });

  describe("when the trigger has a focus listener that", () => {
    let events: string[];

    beforeEach(() => {
      events = [];
      for (const type of ["hp-open", "hp-close"]) {
        popover.addEventListener(type, () => events.push(type));
      }
      popover.open();
      inside.focus();
    });

    it("closes it, closes once", () => {
      trigger.addEventListener("focus", () => popover.close());
      popover.close();
      expect(content.getAttribute("data-state")).toBe("closed");
      expect(events).toEqual(["hp-open", "hp-close"]);
    });

    it("opens it, stays closed", () => {
      trigger.addEventListener("focus", () => popover.open());
      popover.close();
      expect(content.getAttribute("data-state")).toBe("closed");
      expect(events).toEqual(["hp-open", "hp-close"]);
      trigger.click();
      expect(content.getAttribute("data-state")).toBe("open");
    });

    it.each([
      ["close()", () => popover.close()],
      ["Escape", () => pressEscape()],
    ])("closes it and opens it again, stays open after %s", (_name, close) => {
      const again = () => {
        popover.close();
        popover.open();
      };
      trigger.addEventListener("focus", again, { once: true });
      close();
      expect(content.getAttribute("data-state")).toBe("open");
      expect(events).toEqual(["hp-open", "hp-close", "hp-open"]);
      pressEscape();
      expect(content.getAttribute("data-state")).toBe("closed");
    });
  });

  describe("on a click outside", () => {
    const state = () => content.getAttribute("data-state");
    let closes: number;

    beforeEach(() => {
      closes = 0;
      popover.addEventListener("hp-close", () => closes++);
    });

    it("stays open after the click whose handler opens it", async () => {
      outside.addEventListener("click", () => popover.open());
      outside.click();
      await nextTask();
      expect(state()).toBe("open");
      expect(closes).toBe(0);
    });

    it("stays open after the click whose handler calls open() while it is open", async () => {
      outside.addEventListener("click", () => popover.open(), { once: true });
      popover.open();
      outside.click();
      await nextTask();
      expect(state()).toBe("open");
      expect(closes).toBe(0);
      outside.click();
      await nextTask();
      expect(state()).toBe("closed");
    });

    it("closes also when a part arrives during the click", async () => {
      outside.addEventListener("click", () => {
        const next = document.createElement("hp-popover-content") as HeadlessPopoverContent;
        content.replaceWith(next);
        content = next;
      });
      popover.open();
      outside.click();
      await nextTask();
      expect(state()).toBe("closed");
    });

    it("opens and closes with a button outside that toggles it", async () => {
      outside.addEventListener("click", () => popover.toggle());
      for (const expected of ["open", "closed", "open"]) {
        outside.click();
        await nextTask();
        expect(state()).toBe(expected);
      }
      expect(closes).toBe(1);
    });

    it("closes also when a handler of the page stops the click", async () => {
      outside.addEventListener("click", (event) => event.stopPropagation());
      popover.open();
      outside.click();
      await nextTask();
      expect(state()).toBe("closed");
    });

    it("closes when it is the trigger of another popover", async () => {
      const other = document.createElement("hp-popover");
      const otherTrigger = document.createElement("hp-popover-trigger");
      const otherContent = document.createElement("hp-popover-content");
      other.append(otherTrigger, otherContent);
      document.body.append(other);
      popover.open();
      otherTrigger.click();
      await nextTask();
      expect(state()).toBe("closed");
      expect(otherContent.getAttribute("data-state")).toBe("open");
    });
  });

  describe("with a layer around it or inside it", () => {
    /** Stands for the content of a dialog around the popover. */
    let around: HTMLElement;

    const escapeKey = () =>
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });

    const state = (el: Element) => el.getAttribute("data-state");

    beforeEach(() => {
      around = document.createElement("div");
      document.body.append(around);
      around.append(popover, outside);
    });

    it.each([
      ["the trigger", () => trigger],
      ["the content", () => inside],
    ])("cancels the Escape from %s before a dialog around the popover gets it", (_name, target) => {
      // hp-dialog listens on its content and ignores an Escape that is already cancelled.
      const seenAround: boolean[] = [];
      around.addEventListener("keydown", (event) => seenAround.push(event.defaultPrevented));
      popover.open();
      target().focus();
      target().dispatchEvent(escapeKey());
      expect(state(content)).toBe("closed");
      expect(seenAround).toEqual([true]);
      expect(document.activeElement).toBe(trigger);
    });

    it("stays open when a component nested in the content uses the Escape", () => {
      // An open hp-select or hp-dialog cancels the Escape that closes it.
      inside.addEventListener("keydown", (event) => event.preventDefault());
      popover.open();
      inside.dispatchEvent(escapeKey());
      expect(state(content)).toBe("open");
    });

    it("closes one popover for each Escape when they are nested", () => {
      const nested = document.createElement("hp-popover") as HeadlessPopover;
      const nestedTrigger = document.createElement("hp-popover-trigger");
      const nestedContent = document.createElement("hp-popover-content");
      const nestedInside = document.createElement("button");
      nestedContent.append(nestedInside);
      nested.append(nestedTrigger, nestedContent);
      content.append(nested);
      popover.open();
      nested.open();

      nestedInside.focus();
      nestedInside.dispatchEvent(escapeKey());
      expect(state(nestedContent)).toBe("closed");
      expect(state(content)).toBe("open");
      expect(document.activeElement).toBe(nestedTrigger);

      nestedTrigger.dispatchEvent(escapeKey());
      expect(state(content)).toBe("closed");
      expect(document.activeElement).toBe(trigger);
    });

    it("closes what is open inside it before it closes", () => {
      const nested = document.createElement("hp-popover") as HeadlessPopover;
      const nestedContent = document.createElement("hp-popover-content");
      nested.append(document.createElement("hp-popover-trigger"), nestedContent);
      content.append(nested);
      popover.open();
      nested.open();
      const closed: EventTarget[] = [];
      popover.addEventListener("hp-close", (event) => closed.push(event.target!));
      popover.close();
      expect(closed).toEqual([nested, popover]);
      popover.open();
      expect(state(nestedContent)).toBe("closed");
    });

    it("comes back closed inside one that closed while both were out of the document", () => {
      const nested = document.createElement("hp-popover") as HeadlessPopover;
      const nestedContent = document.createElement("hp-popover-content");
      nested.append(document.createElement("hp-popover-trigger"), nestedContent);
      content.append(nested);
      popover.open();
      nested.open();
      popover.remove();
      popover.close();
      around.append(popover);
      expect(state(content)).toBe("closed");
      expect(state(nestedContent)).toBe("closed");
    });

    it("leaves open what its hp-close opens on the same Escape", () => {
      const other = document.createElement("hp-popover") as HeadlessPopover;
      const otherContent = document.createElement("hp-popover-content");
      other.append(document.createElement("hp-popover-trigger"), otherContent);
      around.append(other);
      popover.addEventListener("hp-close", () => other.open());
      popover.open();
      inside.focus();
      inside.dispatchEvent(escapeKey());
      expect(state(content)).toBe("closed");
      expect(state(otherContent)).toBe("open");
    });

    it("stays open when the Escape is stopped before it reaches the document", () => {
      around.addEventListener("keydown", (event) => event.stopPropagation());
      popover.open();
      inside.dispatchEvent(escapeKey());
      expect(state(content)).toBe("open");
    });

    it("closes on an Escape from outside the popover, also when it was cancelled", () => {
      // With focus elsewhere in a dialog, the dialog closes first: the popover goes with it.
      outside.addEventListener("keydown", (event) => event.preventDefault());
      popover.open();
      outside.dispatchEvent(escapeKey());
      expect(state(content)).toBe("closed");
    });

    describe.each([
      ["hp-dialog-content", "dialog"],
      ["hp-alert-dialog-content", "alertdialog"],
      ["hp-drawer-content", "dialog"],
    ])("with %s opened from its content", (tag, role) => {
      /** As hp-dialog, hp-alert-dialog and hp-drawer leave their content. */
      let modal: HTMLElement;

      beforeEach(() => {
        modal = document.createElement(tag);
        modal.setAttribute("role", role);
        modal.setAttribute("aria-modal", "true");
        modal.setAttribute("data-hp-overlay-content", "");
        modal.setAttribute("data-state", "closed");
        content.append(modal);
        popover.open();
      });

      it.each(["scroll", "resize"])("stays open on %s while it is open", (type) => {
        modal.setAttribute("data-state", "open");
        window.dispatchEvent(new Event(type));
        expect(state(content)).toBe("open");
        expect(trigger.getAttribute("aria-expanded")).toBe("true");
      });

      it.each(["scroll", "resize"])("closes on %s once it is closed", (type) => {
        modal.setAttribute("data-state", "open");
        window.dispatchEvent(new Event(type));
        modal.setAttribute("data-state", "closed");
        window.dispatchEvent(new Event(type));
        expect(state(content)).toBe("closed");
      });
    });
  });

  it.each(["scroll", "resize"])("returns focus without scrolling when %s closes it", (type) => {
    const focus = vi.spyOn(trigger, "focus");
    popover.open();
    inside.focus();
    window.dispatchEvent(new Event(type));
    expect(content.getAttribute("data-state")).toBe("closed");
    expect(document.activeElement).toBe(trigger);
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
  });
});

describe("hp-popover in a shadow root", () => {
  let shadow: ShadowRoot;
  let popover: HeadlessPopover;
  let content: HeadlessPopoverContent;
  let field: HTMLInputElement;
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
    popover = document.createElement("hp-popover") as HeadlessPopover;
    content = document.createElement("hp-popover-content") as HeadlessPopoverContent;
    field = document.createElement("input");
    sibling = document.createElement("button");
    inPage = document.createElement("button");
    content.append(field);
    popover.append(document.createElement("hp-popover-trigger"), content);
    shadow.append(popover, sibling);
    document.body.replaceChildren(host, inPage);
    restore = retarget("click");
    popover.open();
  });

  afterEach(() => {
    restore();
    document.body.replaceChildren();
  });

  it("stays open on a click inside the content", async () => {
    field.click();
    await nextTask();
    expect(content.getAttribute("data-state")).toBe("open");
  });

  it("closes on a click outside it in the same shadow root", async () => {
    sibling.click();
    await nextTask();
    expect(content.getAttribute("data-state")).toBe("closed");
  });

  it("closes on a click in the page", async () => {
    inPage.click();
    await nextTask();
    expect(content.getAttribute("data-state")).toBe("closed");
  });
});

describe("hp-popover in a closed shadow root", () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  it.each<[string, (popover: HeadlessPopover, field: HTMLElement) => void]>([
    [
      "Escape",
      (_popover, field) =>
        field.dispatchEvent(
          new KeyboardEvent("keydown", {
            key: "Escape",
            bubbles: true,
            composed: true,
            cancelable: true,
          }),
        ),
    ],
    ["close()", (popover) => popover.close()],
    ["a resize", () => window.dispatchEvent(new Event("resize"))],
  ])("gives the focus back to the trigger after %s", (_name, act) => {
    const host = document.createElement("div");
    const shadow = host.attachShadow({ mode: "closed" });
    const popover = document.createElement("hp-popover") as HeadlessPopover;
    const trigger = document.createElement("hp-popover-trigger") as HeadlessPopoverTrigger;
    const content = document.createElement("hp-popover-content") as HeadlessPopoverContent;
    const field = document.createElement("input");
    content.append(field);
    popover.append(trigger, content);
    shadow.append(popover);
    document.body.replaceChildren(host);
    popover.open();
    field.focus();
    act(popover, field);
    expect(content.getAttribute("data-state")).toBe("closed");
    expect(shadow.activeElement).toBe(trigger);
  });
});

describe("hp-popover with an element in the content that its click handler removes", () => {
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

  it("stays open on a click on that element", async () => {
    const popover = document.createElement("hp-popover") as HeadlessPopover;
    const content = document.createElement("hp-popover-content") as HeadlessPopoverContent;
    const button = document.createElement("button");
    button.addEventListener("click", () => button.remove());
    content.append(button);
    popover.append(document.createElement("hp-popover-trigger"), content);
    document.body.replaceChildren(popover);
    popover.open();
    click(button);
    await nextTask();
    expect(button.isConnected).toBe(false);
    expect(content.getAttribute("data-state")).toBe("open");
  });
});

describe("hp-popover-trigger disabled", () => {
  it("neither opens nor closes the popover with a click", async () => {
    const root = document.createElement("hp-popover") as HeadlessPopover;
    const trigger = document.createElement("hp-popover-trigger") as HeadlessPopoverTrigger;
    const content = document.createElement("hp-popover-content");
    root.append(trigger, content);
    document.body.replaceChildren(root);
    trigger.disabled = true;
    trigger.click();
    await nextTask();
    expect(content.getAttribute("data-state")).toBe("closed");
    root.open();
    trigger.click();
    await nextTask();
    expect(content.getAttribute("data-state")).toBe("open");
  });

  it("leaves the tab sequence while disabled", async () => {
    const root = document.createElement("hp-popover");
    const trigger = document.createElement("hp-popover-trigger") as any;
    trigger.disabled = true;
    root.append(trigger, document.createElement("hp-popover-content"));
    document.body.replaceChildren(root);
    await trigger.updateComplete;
    expect(trigger.hasAttribute("tabindex")).toBe(false);
    trigger.disabled = false;
    await trigger.updateComplete;
    expect(trigger.getAttribute("tabindex")).toBe("0");
  });
});
