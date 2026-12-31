import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Layer, type LayerCloseReason, type LayerOptions } from "./layer.js";
import { layerRegistry, type LayerRecord } from "./layer-stack.js";

type LayerClass = typeof Layer;

/** A component as small as possible: it writes `data-state` and notes why it closed. */
class Panel {
  readonly root: HTMLElement;
  readonly trigger: HTMLButtonElement;
  readonly content: HTMLElement;
  readonly field: HTMLInputElement;
  readonly backdrop: HTMLElement;
  readonly layer: Layer;

  constructor(
    readonly name: string,
    options: Partial<LayerOptions> = {},
    { parent = document.body as ParentNode, LayerClass = Layer as LayerClass } = {},
  ) {
    this.root = document.createElement("x-panel");
    this.trigger = document.createElement("button");
    this.backdrop = document.createElement("div");
    this.content = document.createElement("section");
    this.field = document.createElement("input");
    this.content.append(this.field);
    this.root.append(this.trigger, this.backdrop, this.content);
    parent.append(this.root);
    this.layer = new LayerClass({
      root: this.root,
      content: () => this.content,
      trigger: () => this.trigger,
      backdrop: options.modal ? () => this.backdrop : undefined,
      ...options,
      onClose: (reason, event) => {
        this.content.dataset.state = "closed";
        closed.push(`${name} ${reason}`);
        options.onClose?.(reason, event);
      },
    });
    panels.push(this);
  }

  open() {
    this.content.dataset.state = "open";
    this.layer.open();
    return this;
  }

  /** What a component does in its two callbacks when its element is moved. */
  moveTo(parent: ParentNode) {
    parent.append(this.root);
    this.layer.disconnect();
    this.layer.reconnect();
  }

  remove() {
    this.root.remove();
    this.layer.disconnect();
  }
}

let panels: Panel[] = [];
/** `<name> <reason>` of each layer that closed, in order. */
let closed: string[] = [];
let outside: HTMLButtonElement;

const task = () => new Promise((resolve) => setTimeout(resolve));

function add<Name extends keyof HTMLElementTagNameMap>(name: Name, parent: ParentNode) {
  const element = document.createElement(name);
  parent.append(element);
  return element;
}

function escape(target: EventTarget = document.body, init: KeyboardEventInit = {}) {
  const event = new KeyboardEvent("keydown", {
    key: "Escape",
    bubbles: true,
    composed: true,
    cancelable: true,
    ...init,
  });
  target.dispatchEvent(event);
  return event;
}

function pointer(type: string, target: EventTarget) {
  target.dispatchEvent(new PointerEvent(type, { bubbles: true, composed: true }));
}

function click(target: EventTarget, detail = 1) {
  target.dispatchEvent(new MouseEvent("click", { bubbles: true, composed: true, detail }));
}

/** A whole press, up to the task after its click. */
async function press(start: EventTarget, end = start) {
  pointer("pointerdown", start);
  pointer("pointerup", end);
  // The click of a press that ends somewhere else goes to an ancestor of both.
  click(start === end ? start : document.body);
  await task();
}

/** Another copy of the module, as another package brings. */
async function anotherCopy(): Promise<LayerClass> {
  vi.resetModules();
  const copy = await import("./layer.js");
  expect(copy.Layer).not.toBe(Layer);
  return copy.Layer;
}

/** The listeners that are added from now on and have not ended. */
function watchListeners() {
  const added: { type: string; signal?: AbortSignal }[] = [];
  for (const target of [document, window, document.body]) {
    const add = target.addEventListener.bind(target);
    vi.spyOn(target, "addEventListener").mockImplementation(
      (type: string, listener: unknown, options?: unknown) => {
        added.push({ type, signal: (options as AddEventListenerOptions)?.signal });
        add(type, listener as EventListener, options as AddEventListenerOptions);
      },
    );
  }
  return () => added.filter(({ signal }) => !signal?.aborted).map(({ type }) => type);
}

beforeEach(() => {
  panels = [];
  closed = [];
  outside = add("button", document.body);
});

afterEach(async () => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  for (const { layer } of panels) layer.close();
  await task();
  expect(layerRegistry().open).toEqual([]);
  layerRegistry().press = null;
  document.body.innerHTML = "";
});

describe("Layer", () => {
  it("opens, closes from code and opens again", () => {
    const panel = new Panel("a");
    expect(panel.layer.isOpen).toBe(false);
    panel.open();
    expect(panel.layer.isOpen).toBe(true);
    panel.layer.close();
    expect(panel.layer.isOpen).toBe(false);
    expect(closed, "a close from code does not call onClose").toEqual([]);
    panel.open();
    escape();
    expect(closed).toEqual(["a escape"]);
    expect(panel.layer.isOpen).toBe(false);
  });

  it("does not open without content, and opens when it arrives", () => {
    let content: HTMLElement | null = null;
    const panel = new Panel("a", { content: () => content });
    panel.layer.open();
    expect(panel.layer.isOpen).toBe(false);
    content = panel.content;
    panel.layer.open();
    expect(panel.layer.isOpen).toBe(true);
  });

  it("reads its content on each use", async () => {
    let content = document.createElement("section");
    const panel = new Panel("a", { content: () => content });
    panel.root.append(content);
    panel.open();
    const next = document.createElement("section");
    content.replaceWith(next);
    content = next;
    await press(next);
    expect(closed).toEqual([]);
  });

  it("gives onClose the event that closed it", () => {
    const events: (Event | undefined)[] = [];
    new Panel("a", { onClose: (_reason, event) => events.push(event) }).open();
    expect(events).toEqual([]);
    const event = escape();
    expect(events).toEqual([event]);
  });
});

describe("the Escape key", () => {
  it("closes only the top layer", () => {
    new Panel("a").open();
    new Panel("b").open();
    escape();
    expect(closed).toEqual(["b escape"]);
    escape();
    expect(closed).toEqual(["b escape", "a escape"]);
    expect(escape().defaultPrevented, "nothing is open").toBe(false);
  });

  it("closes the layer inside first, also when the one around it opened later", () => {
    const outer = new Panel("outer");
    new Panel("inner", {}, { parent: outer.content }).open();
    new Panel("beside").open();
    outer.open();
    escape();
    escape();
    escape();
    expect(closed).toEqual(["inner escape", "outer escape", "beside escape"]);
  });

  it("is used by a layer that blocks it", () => {
    new Panel("a").open();
    const alert = new Panel("alert", { escape: "block" }).open();
    expect(escape().defaultPrevented).toBe(true);
    expect(closed).toEqual([]);
    expect(alert.layer.isOpen).toBe(true);
  });

  it("closes with the others a layer that asks for it", () => {
    new Panel("tip", { closesWithOthers: true }).open();
    new Panel("a").open();
    escape();
    expect(closed).toEqual(["tip escape", "a escape"]);
  });

  it("closes only that one when it is on top", () => {
    new Panel("a").open();
    new Panel("tip", { closesWithOthers: true }).open();
    escape();
    expect(closed).toEqual(["tip escape"]);
  });

  it("is not for a layer that is not active", () => {
    new Panel("a").open();
    let isActive = false;
    new Panel("hidden", { isActive: () => isActive }).open();
    escape();
    expect(closed).toEqual(["a escape"]);
    expect(escape().defaultPrevented).toBe(false);
    isActive = true;
    escape();
    expect(closed).toEqual(["a escape", "hidden escape"]);
  });

  it("is not for a layer whose content is not rendered", () => {
    const panel = new Panel("a").open();
    panel.content.checkVisibility = () => false;
    expect(escape().defaultPrevented).toBe(false);
    expect(closed).toEqual([]);
  });

  it("does nothing when a widget in the layer cancels it", () => {
    const { field } = new Panel("a").open();
    field.addEventListener("keydown", (event) => event.preventDefault());
    escape(field);
    expect(closed).toEqual([]);
  });

  it("closes, also cancelled, a layer that closes with the others", () => {
    const { field } = new Panel("tip", { closesWithOthers: true }).open();
    field.addEventListener("keydown", (event) => event.preventDefault());
    escape(field);
    expect(closed).toEqual(["tip escape"]);
  });

  it("cannot be cancelled or stopped by the page around the layer", () => {
    const around = add("div", document.body);
    const heard = vi.fn((event: Event) => {
      event.preventDefault();
      event.stopPropagation();
    });
    around.addEventListener("keydown", heard, true);
    around.append(outside);
    new Panel("a").open();
    escape(outside);
    expect(closed).toEqual(["a escape"]);
    expect(heard).not.toHaveBeenCalled();
  });

  it("reaches the root before an element around it can stop it", () => {
    const around = add("div", document.body);
    around.addEventListener("keydown", (event) => event.stopPropagation());
    const { field } = new Panel("a", {}, { parent: around }).open();
    escape(field);
    expect(closed).toEqual(["a escape"]);
  });

  it("closes nothing else when a handler in the top layer closes it from code", () => {
    const outer = new Panel("outer").open();
    const inner = new Panel("inner", {}, { parent: outer.content }).open();
    inner.field.addEventListener("keydown", () => inner.layer.close());
    escape(inner.field);
    expect(inner.layer.isOpen).toBe(false);
    expect(closed).toEqual([]);
  });

  it.each(["the layer", "the page"])("is cancelled and stopped, with the focus on %s", (focus) => {
    const heard = vi.fn();
    const around = add("div", document.body);
    around.addEventListener("keydown", heard);
    const { field } = new Panel("a", {}, { parent: around }).open();
    around.append(outside);
    expect(escape(focus === "the layer" ? field : outside).defaultPrevented).toBe(true);
    expect(closed).toEqual(["a escape"]);
    expect(heard).not.toHaveBeenCalled();
  });

  // happy-dom does not have the two selectors.
  describe("with something native open", () => {
    let known: string[];
    const native = (kind: "dialog:modal" | ":popover-open", parent: ParentNode) => {
      const element = add(kind === "dialog:modal" ? "dialog" : "div", parent);
      element.setAttribute("open", "");
      element.dataset.native = kind;
      return element;
    };

    beforeEach(() => {
      known = ["dialog:modal", ":popover-open"];
      const { matches } = Element.prototype;
      vi.spyOn(Element.prototype, "matches").mockImplementation(function (this: Element, selector) {
        if (!selector.includes(":modal") && !selector.includes(":popover-open")) {
          return matches.call(this, selector);
        }
        if (!known.includes(selector)) throw new SyntaxError(selector);
        return (this as HTMLElement).dataset.native === selector;
      });
    });

    it("is left to a modal over the layer, wherever the focus is", () => {
      const { field } = new Panel("a").open();
      const button = add("button", native("dialog:modal", document.body));
      for (const target of [button, document.body, field]) {
        expect(escape(target).defaultPrevented).toBe(false);
      }
      expect(closed).toEqual([]);
    });

    it("is left to a modal inside the layer, and the next one closes the layer", () => {
      const { content, field } = new Panel("a").open();
      const dialog = native("dialog:modal", content);
      for (const target of [add("button", dialog), document.body, field]) {
        expect(escape(target).defaultPrevented).toBe(false);
      }
      expect(closed).toEqual([]);
      dialog.remove();
      escape();
      expect(closed).toEqual(["a escape"]);
    });

    it.each(["dialog:modal", ":popover-open"] as const)("closes a layer inside %s", (kind) => {
      const { field } = new Panel("a", {}, { parent: native(kind, document.body) }).open();
      expect(escape(field).defaultPrevented).toBe(true);
      expect(closed).toEqual(["a escape"]);
    });

    it("closes a layer with a popover inside that has the focus", () => {
      const { content } = new Panel("a").open();
      expect(escape(add("button", native(":popover-open", content))).defaultPrevented).toBe(true);
      expect(closed).toEqual(["a escape"]);
    });

    it("is left to a popover that has the focus, and only then", () => {
      new Panel("a").open();
      const button = add("button", native(":popover-open", document.body));
      expect(escape(button).defaultPrevented).toBe(false);
      expect(closed).toEqual([]);
      escape(outside);
      expect(closed).toEqual(["a escape"]);
    });

    it("closes the layer in a browser that does not know the selectors", () => {
      known = [];
      new Panel("a").open();
      const button = add("button", native("dialog:modal", document.body));
      escape(button);
      expect(closed).toEqual(["a escape"]);
    });
  });

  it.each([{ isComposing: true }, { keyCode: 229 }])("is not one with %o", (init) => {
    const { field } = new Panel("tip", { closesWithOthers: true }).open();
    new Panel("a").open();
    for (const target of [field, document.body]) {
      expect(escape(target, init).defaultPrevented).toBe(false);
    }
    expect(closed).toEqual([]);
  });
});

describe("a press", () => {
  it("does nothing with a click of the mouse that nobody saw start", async () => {
    new Panel("a").open();
    click(outside);
    await task();
    expect(closed).toEqual([]);
  });

  it("can be only a click, from the keyboard or from code", async () => {
    new Panel("a").open();
    click(outside, 0);
    await task();
    expect(closed).toEqual(["a outside-press"]);
  });

  it("is over when the browser cancels it", async () => {
    new Panel("a").open();
    pointer("pointerdown", outside);
    pointer("pointercancel", outside);
    click(outside);
    await task();
    expect(closed).toEqual([]);
  });

  it.each(["pointerup", "contextmenu"])("is over one second after %s", (release) => {
    vi.useFakeTimers();
    new Panel("a").open();
    pointer("pointerdown", outside);
    pointer(release, outside);
    vi.advanceTimersByTime(999);
    expect(layerRegistry().press).not.toBeNull();
    vi.advanceTimersByTime(1);
    expect(layerRegistry().press).toBeNull();
    click(outside);
    vi.runAllTimers();
    expect(closed).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each([0, 1])("includes the second click of a label, with detail %i", async (detail) => {
    const later = new Panel("later");
    new Panel("a").open();
    outside.addEventListener("click", () => later.open(), { once: true });
    pointer("pointerdown", outside);
    pointer("pointerup", outside);
    click(outside);
    click(outside, detail);
    await task();
    expect(closed).toEqual(["a outside-press"]);
  });

  it("does not take a click from code for its own", async () => {
    new Panel("a").open();
    pointer("pointerdown", outside);
    click(outside, 0);
    await task();
    expect(closed).toEqual([]);
    pointer("pointerup", outside);
    click(outside);
    await task();
    expect(closed).toEqual(["a outside-press"]);
  });

  it.each(["pointerdown", "click"])("does not close the layer that its %s opens", async (type) => {
    const panel = new Panel("a");
    outside.addEventListener(type, () => panel.open(), { once: true });
    await press(outside);
    expect(closed).toEqual([]);
    await press(outside);
    expect(closed).toEqual(["a outside-press"]);
  });

  it("does not close a layer that opens again while it lasts", async () => {
    const panel = new Panel("a").open();
    outside.addEventListener("click", () => {
      panel.layer.close();
      panel.open();
    });
    await press(outside);
    expect(closed).toEqual([]);
    expect(panel.layer.isOpen).toBe(true);
  });

  it("closes every layer that does not contain it, from the top down", async () => {
    const outer = new Panel("outer").open();
    new Panel("inner", {}, { parent: outer.content }).open();
    new Panel("beside").open();
    await press(outside);
    expect(closed).toEqual(["beside outside-press", "inner outside-press", "outer outside-press"]);
  });

  it("stops at the layer that contains it", async () => {
    new Panel("below").open();
    const outer = new Panel("outer").open();
    new Panel("inner", {}, { parent: outer.content }).open();
    await press(outer.field);
    expect(closed).toEqual(["inner outside-press"]);
  });

  it("stops at a layer that blocks it, and goes past one that ignores it", async () => {
    new Panel("below").open();
    const block = new Panel("block", { outsidePress: "block" }).open();
    new Panel("ignore", { outsidePress: "ignore" }).open();
    new Panel("above").open();
    await press(outside);
    expect(closed).toEqual(["above outside-press"]);
    block.layer.close();
    await press(outside);
    expect(closed).toEqual(["above outside-press", "below outside-press"]);
  });

  it("on the trigger of one layer closes the others", async () => {
    new Panel("a").open();
    const tip = new Panel("tip", { outsidePress: "ignore" }).open();
    const b = new Panel("b").open();
    await press(tip.trigger);
    expect(closed).toEqual(["b outside-press", "a outside-press"]);
    b.open();
    await press(b.trigger);
    expect(b.layer.isOpen).toBe(true);
  });

  it("goes past a modal that is not on screen", async () => {
    new Panel("a").open();
    new Panel("hidden", { modal: true, isActive: () => false }).open();
    await press(outside);
    expect(closed).toEqual(["a outside-press"]);
  });

  it("closes a modal only on a backdrop", async () => {
    const modal = new Panel("modal", { modal: true }).open();
    new Panel("above").open();
    await press(outside);
    expect(closed, "blocked, as with a toast over it").toEqual(["above outside-press"]);
    await press(modal.backdrop);
    expect(closed).toEqual(["above outside-press", "modal outside-press"]);
  });

  it("closes the inner one of two modals on the backdrop of the outer one", async () => {
    const outer = new Panel("outer", { modal: true }).open();
    new Panel("inner", { modal: true }, { parent: outer.content }).open();
    await press(outer.backdrop);
    expect(closed).toEqual(["inner outside-press"]);
  });

  it("does not close a modal that blocks it", async () => {
    const outer = new Panel("outer", { modal: true }).open();
    const alert = new Panel(
      "alert",
      { modal: true, outsidePress: "block" },
      { parent: outer.content },
    ).open();
    await press(alert.backdrop);
    await press(outer.backdrop);
    expect(closed).toEqual([]);
  });

  it("closes after the handlers of the click, and once", async () => {
    const panel = new Panel("a").open();
    const states: boolean[] = [];
    outside.addEventListener("click", () => states.push(panel.layer.isOpen));
    await press(outside);
    expect(states).toEqual([true]);
    expect(closed).toEqual(["a outside-press"]);
  });

  it("has to start and end outside", async () => {
    const outer = new Panel("outer").open();
    const inner = new Panel("inner", {}, { parent: outer.content }).open();
    await press(inner.field, outside);
    await press(outside, inner.field);
    expect(closed).toEqual([]);
    await press(outside, outer.field);
    expect(closed).toEqual(["inner outside-press"]);
  });

  it("closes a layer with `pointerdown` when it starts", () => {
    new Panel("menu", { pressEvent: "pointerdown" }).open();
    new Panel("a").open();
    pointer("pointerdown", outside);
    expect(closed).toEqual(["menu outside-press"]);
  });

  it("is seen when the page stops its events", async () => {
    new Panel("a").open();
    for (const type of ["pointerdown", "pointerup", "click", "focusin"]) {
      outside.addEventListener(type, (event) => event.stopPropagation());
    }
    await press(outside);
    expect(closed).toEqual(["a outside-press"]);
  });

  it("is inside when it starts in a shadow root inside", async () => {
    const panel = new Panel("a").open();
    const host = add("div", panel.content);
    const button = add("button", host.attachShadow({ mode: "open" }) as unknown as ParentNode);
    const slotted = new Panel("slotted", {}, { parent: host });
    await press(button);
    expect(closed).toEqual([]);
    // The page sees the host as the target.
    await press(slotted.field);
    expect(closed).toEqual([]);
  });

  it("uses the option that says what is inside", async () => {
    new Panel("a", { isInside: (path) => path.includes(outside) }).open();
    await press(outside);
    expect(closed).toEqual([]);
  });
});

describe("the focus that leaves", () => {
  it("closes the layer when it goes from inside to an element outside", () => {
    const panel = new Panel("a").open();
    outside.focus();
    expect(closed, "it was never inside").toEqual([]);
    panel.field.focus();
    panel.trigger.focus();
    expect(closed, "the trigger is inside").toEqual([]);
    outside.focus();
    expect(closed).toEqual(["a focus-out"]);
  });

  it("counts from the trigger that has it when the layer opens", () => {
    const panel = new Panel("a");
    panel.trigger.focus();
    panel.open();
    outside.focus();
    expect(closed).toEqual(["a focus-out"]);
  });

  it("does not close when it goes to a layer inside, whatever counts as inside there", () => {
    const outer = new Panel("outer").open();
    const isInside = (path: readonly EventTarget[]) => path.includes(outside);
    new Panel("inner", { isInside }, { parent: outer.content }).open();
    outer.field.focus();
    outside.focus();
    expect(closed).toEqual([]);
    add("button", document.body).focus();
    expect(closed).toEqual(["inner parent", "outer focus-out"]);
  });

  it("does not count during a press, until its click", async () => {
    const panel = new Panel("a", { outsidePress: "ignore" }).open();
    const press = (moveOnClick: boolean) => {
      panel.field.focus();
      pointer("pointerdown", outside);
      outside.focus();
      pointer("pointerup", outside);
      if (moveOnClick) panel.field.focus();
      click(outside);
    };
    press(false);
    await task();
    expect(closed).toEqual([]);

    outside.addEventListener("click", () => outside.focus());
    press(true);
    expect(closed).toEqual(["a focus-out"]);
  });

  it("counts in the handler of a click from the keyboard, also for another copy", async () => {
    const LayerClass = await anotherCopy();
    const [a, b] = [new Panel("a"), new Panel("b", {}, { LayerClass })];
    outside.addEventListener("click", () => outside.focus());
    for (const panel of [a, b]) {
      panel.open();
      panel.field.focus();
      click(panel.field, 0);
      outside.click();
      panel.layer.close();
      await task();
    }
    expect(closed).toEqual(["a focus-out", "b focus-out"]);
  });

  it("is not the window that loses it, or an element that is removed", () => {
    const panel = new Panel("a").open();
    panel.field.focus();
    window.dispatchEvent(new Event("blur"));
    panel.field.remove();
    expect(closed).toEqual([]);
    outside.focus();
    expect(closed, "it was last inside").toEqual(["a focus-out"]);
  });

  it("does nothing with `ignore`", () => {
    const panel = new Panel("a", { focusOut: "ignore" }).open();
    panel.field.focus();
    outside.focus();
    expect(closed).toEqual([]);
  });

  // A browser does not send this event to the document.
  it("is seen when it moves inside one shadow root", () => {
    const host = add("div", document.body);
    const shadow = host.attachShadow({ mode: "open" });
    const parent = shadow as unknown as ParentNode;
    const panel = new Panel("a", {}, { parent }).open();
    const other = add("button", parent);
    const enter = (target: Element) =>
      target.dispatchEvent(new FocusEvent("focusin", { bubbles: true, composed: false }));
    enter(panel.field);
    expect(closed).toEqual([]);
    enter(other);
    expect(closed).toEqual(["a focus-out"]);
  });
});

describe("a close", () => {
  it("closes the layers inside first, the top one first", () => {
    const outer = new Panel("outer").open();
    const middle = new Panel("middle", {}, { parent: outer.content }).open();
    new Panel("inner", {}, { parent: middle.content }).open();
    new Panel("beside").open();
    outer.layer.close();
    expect(closed).toEqual(["inner parent", "middle parent"]);
    expect(layerRegistry().open).toHaveLength(1);
  });

  it("happens once and with one reason", () => {
    const outer = new Panel("outer").open();
    const again = () => {
      escape();
      outside.focus();
      window.dispatchEvent(new Event("scroll"));
    };
    new Panel("inner", { onClose: again }, { parent: outer.content }).open();
    outer.field.focus();
    window.dispatchEvent(new Event("resize"));
    expect(closed).toEqual(["inner parent", "outer resize"]);
  });

  it("closes the overlays inside that do not use Layer", () => {
    const outer = new Panel("outer").open();
    outer.content.insertAdjacentHTML(
      "beforeend",
      `<hp-popover><hp-popover-content data-state="open"></hp-popover-content></hp-popover>`,
    );
    const close = vi.fn();
    Object.assign(outer.content.querySelector("hp-popover")!, { close });
    escape(outside);
    expect(close, "the first Escape is for the popover").not.toHaveBeenCalled();
    outer.layer.close();
    expect(close).toHaveBeenCalled();
  });

  describe("gives the focus back", () => {
    /** Closes a layer for `reason` with the focus on `focused`, and says if it goes back. */
    async function returns(
      reason: LayerCloseReason | "code",
      focused: "inside" | "body" | "outside" | "trigger",
      options: Partial<LayerOptions> = {},
    ) {
      const order: string[] = [];
      const returnFocus = vi.fn(() => order.push("focus"));
      const outer = new Panel("outer", { focusOut: "ignore" }).open();
      const panel = new Panel(
        "a",
        { focusOut: "ignore", ...options, returnFocus, onClose: () => order.push("onClose") },
        { parent: outer.content },
      ).open();
      const { field, trigger } = panel;
      const other = add("button", document.body);
      (document.activeElement as HTMLElement).blur();
      if (focused !== "body") ({ inside: field, outside: other, trigger })[focused].focus();
      const ways: Record<string, () => unknown> = {
        code: () => panel.layer.close(),
        escape: () => escape(document.activeElement!),
        "outside-press": () => press(outer.field),
        scroll: () => window.dispatchEvent(new Event("scroll")),
        resize: () => window.dispatchEvent(new Event("resize")),
        parent: () => outer.layer.close(),
        disabled: () => panel.root.setAttribute("disabled", ""),
      };
      await ways[reason]();
      await task();
      expect(panel.layer.isOpen).toBe(false);
      if (returnFocus.mock.calls.length && reason !== "code") {
        expect(order).toEqual(["focus", "onClose"]);
      }
      outer.layer.close();
      return returnFocus.mock.calls.length === 1;
    }

    it("after Escape, from inside or from the body", async () => {
      expect(await returns("escape", "inside")).toBe(true);
      expect(await returns("escape", "body")).toBe(true);
      expect(await returns("escape", "outside")).toBe(false);
      expect(await returns("escape", "trigger")).toBe(false);
    });

    it.each(["code", "outside-press", "scroll", "resize", "parent", "disabled"] as const)(
      "after %s, only from inside",
      async (reason) => {
        expect(await returns(reason, "inside")).toBe(true);
        expect(await returns(reason, "body")).toBe(false);
        expect(await returns(reason, "outside")).toBe(false);
      },
    );

    it("never after a press with `pointerdown`", async () => {
      expect(await returns("outside-press", "inside", { pressEvent: "pointerdown" })).toBe(false);
    });

    it("never when the focus left", () => {
      const returnFocus = vi.fn();
      const panel = new Panel("a", { returnFocus }).open();
      panel.field.focus();
      outside.focus();
      expect(closed).toEqual(["a focus-out"]);
      expect(returnFocus).not.toHaveBeenCalled();
      expect(document.activeElement).toBe(outside);
    });

    it("to the trigger, without a scroll, or nowhere with null", () => {
      const panel = new Panel("a").open();
      const focus = vi.spyOn(panel.trigger, "focus");
      panel.field.focus();
      escape(panel.field);
      expect(focus).toHaveBeenCalledWith({ preventScroll: true });
      expect(document.activeElement).toBe(panel.trigger);

      const none = new Panel("b", { returnFocus: null }).open();
      none.field.focus();
      escape(none.field);
      expect(closed).toEqual(["a escape", "b escape"]);
      expect(document.activeElement).toBe(none.field);
    });
  });

  it("follows `disabled` on the root", async () => {
    const panel = new Panel("a").open();
    panel.root.setAttribute("title", "x");
    await task();
    expect(closed).toEqual([]);
    panel.root.setAttribute("disabled", "");
    await task();
    expect(closed).toEqual(["a disabled"]);
  });
});

describe("a scroll and a resize", () => {
  const scroll = (target: EventTarget) => target.dispatchEvent(new Event("scroll"));

  it("close the layer when what scrolls holds its trigger", () => {
    const scroller = add("div", document.body);
    const sibling = add("div", document.body);
    const panel = new Panel("a", {}, { parent: scroller }).open();
    scroll(sibling);
    scroll(panel.content);
    expect(closed).toEqual([]);
    scroll(scroller);
    expect(closed).toEqual(["a scroll"]);
    panel.open();
    scroll(document);
    expect(closed).toEqual(["a scroll", "a scroll"]);
    panel.open();
    window.dispatchEvent(new Event("resize"));
    expect(closed).toEqual(["a scroll", "a scroll", "a resize"]);
  });

  it("are seen in a shadow root, which they do not leave", () => {
    const shadow = add("div", document.body).attachShadow({ mode: "open" });
    const scroller = add("div", shadow as unknown as ParentNode);
    new Panel("a", {}, { parent: scroller }).open();
    scroll(scroller);
    expect(closed).toEqual(["a scroll"]);
  });

  it("do nothing with `ignore`", () => {
    new Panel("a", { scroll: "ignore" }).open();
    scroll(document);
    window.dispatchEvent(new Event("resize"));
    expect(closed).toEqual([]);
  });

  it("do nothing for two frames after a scroll of the component", async () => {
    const frame = () => new Promise(requestAnimationFrame);
    const panel = new Panel("a").open();
    expect(() =>
      panel.layer.ignoreScroll(() => {
        throw new Error("action");
      }),
    ).toThrow("action");
    scroll(document);
    await frame();
    panel.layer.ignoreScroll(() => scroll(document));
    await frame();
    scroll(document);
    expect(closed).toEqual([]);
    await frame();
    await frame();
    scroll(document);
    expect(closed).toEqual(["a scroll"]);
  });

  it("do nothing while a modal is open inside", () => {
    const panel = new Panel("a").open();
    const modal = new Panel("modal", { modal: true, scroll: "ignore" }, { parent: panel.content });
    modal.open();
    scroll(document);
    window.dispatchEvent(new Event("resize"));
    expect(closed).toEqual([]);
    modal.layer.close();
    scroll(document);
    expect(closed).toEqual(["a scroll"]);
  });

  it("do nothing while a modal that does not use Layer is open inside", () => {
    const panel = new Panel("a").open();
    const modal = add("div", panel.content);
    modal.setAttribute("aria-modal", "true");
    modal.dataset.state = "open";
    scroll(document);
    expect(closed).toEqual([]);
    modal.dataset.state = "closed";
    scroll(document);
    expect(closed).toEqual(["a scroll"]);
  });
});

describe("an element that moves or leaves", () => {
  it("stays open and in its place when it is moved", async () => {
    const [a, b] = [new Panel("a").open(), new Panel("b").open()];
    const destination = add("div", document.body);
    a.moveTo(destination);
    expect(a.layer.isOpen).toBe(true);
    escape();
    expect(closed).toEqual(["b escape"]);
    b.open();
    b.moveTo(destination);
    await press(outside);
    expect(closed).toEqual(["b escape", "b outside-press", "a outside-press"]);
  });

  it("closes with the press that was in progress when it was moved", async () => {
    const panel = new Panel("a").open();
    pointer("pointerdown", outside);
    panel.moveTo(add("div", document.body));
    pointer("pointerup", outside);
    click(outside);
    await task();
    expect(closed).toEqual(["a outside-press"]);
  });

  it("leaves nothing behind when it is removed", async () => {
    vi.useFakeTimers();
    const listeners = watchListeners();
    const panel = new Panel("a").open();
    expect(listeners()).toEqual(expect.arrayContaining(["keydown", "focusin", "scroll", "resize"]));
    panel.remove();
    expect(listeners()).toEqual([]);
    expect(layerRegistry().open).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);

    escape(panel.field);
    escape();
    window.dispatchEvent(new Event("scroll"));
    panel.root.setAttribute("disabled", "");
    await Promise.resolve();
    expect(closed).toEqual([]);
    expect(panel.layer.isOpen, "it keeps its state for when it comes back").toBe(true);

    document.body.append(panel.root);
    panel.layer.reconnect();
    escape();
    expect(closed).toEqual(["a escape"]);
  });

  it("can be closed while it is out, and does not come back open", () => {
    const panel = new Panel("a").open();
    panel.remove();
    panel.layer.close();
    document.body.append(panel.root);
    panel.layer.reconnect();
    expect(panel.layer.isOpen).toBe(false);
    expect(layerRegistry().open).toEqual([]);
  });

  it("enters when it connects, if it opened before", () => {
    const panel = new Panel("a");
    panel.root.remove();
    panel.open();
    expect(layerRegistry().open).toEqual([]);
    document.body.append(panel.root);
    panel.layer.reconnect();
    escape();
    expect(closed).toEqual(["a escape"]);
  });
});

describe("the listeners of the page", () => {
  it("end with the last open layer, and a layer that never opens adds none", () => {
    const listeners = watchListeners();
    const [a, b] = [new Panel("a"), new Panel("b")];
    expect(listeners()).toEqual([]);
    a.open();
    b.open();
    a.layer.close();
    expect(listeners()).toContain("keydown");
    escape();
    expect(listeners()).toEqual([]);
  });

  it("are one set of presses for each copy, from its first layer", async () => {
    const listeners = watchListeners();
    const LayerClass = await anotherCopy();
    expect(listeners()).toEqual([]);
    for (const name of ["a", "b"]) new Panel(name, {}, { LayerClass });
    expect(listeners().sort()).toEqual([
      "click",
      "contextmenu",
      "pointercancel",
      "pointerdown",
      "pointerup",
    ]);
  });
});

describe("hasLayersInside and onLayersInsideClosed", () => {
  it("count the layers inside, except the ones that do not hold", async () => {
    const onLayersInsideClosed = vi.fn();
    const outer = new Panel("outer", { onLayersInsideClosed }).open();
    const parent = outer.content;
    const loose = new Panel("loose", { holdsParent: false }, { parent }).open();
    new Panel("beside").open();
    expect(outer.layer.hasLayersInside).toBe(false);
    loose.layer.close();
    await task();
    expect(onLayersInsideClosed).not.toHaveBeenCalled();

    const [one, two] = [new Panel("one", {}, { parent }), new Panel("two", {}, { parent })];
    one.open();
    two.open();
    expect(outer.layer.hasLayersInside).toBe(true);
    one.layer.close();
    await task();
    expect(onLayersInsideClosed).not.toHaveBeenCalled();
    two.layer.close();
    await task();
    expect(onLayersInsideClosed).toHaveBeenCalledTimes(1);
    expect(outer.layer.hasLayersInside).toBe(false);
  });

  it("know when the last one is removed or moved out, and not when it moves inside", async () => {
    const onLayersInsideClosed = vi.fn();
    const outer = new Panel("outer", { onLayersInsideClosed }).open();
    const wrapper = add("div", outer.content);
    const inner = new Panel("inner", {}, { parent: wrapper }).open();
    inner.moveTo(outer.content);
    await task();
    expect(onLayersInsideClosed).not.toHaveBeenCalled();
    inner.moveTo(document.body);
    await task();
    expect(onLayersInsideClosed).toHaveBeenCalledTimes(1);
    inner.moveTo(wrapper);
    wrapper.remove();
    inner.layer.disconnect();
    await task();
    expect(onLayersInsideClosed).toHaveBeenCalledTimes(2);
  });

  it("do not call a layer that closes too", async () => {
    const onLayersInsideClosed = vi.fn();
    const outer = new Panel("outer", { onLayersInsideClosed }).open();
    new Panel("inner", {}, { parent: outer.content }).open();
    outer.layer.close();
    await task();
    expect(onLayersInsideClosed).not.toHaveBeenCalled();
  });
});

describe("a callback of the component", () => {
  it("can close its own layer again in onClose", () => {
    const panel: Panel = new Panel("a", { onClose: () => panel.layer.close() }).open();
    escape();
    expect(closed).toEqual(["a escape"]);
  });

  it("can open its own layer again in onClose", () => {
    let times = 0;
    const panel: Panel = new Panel("a", { onClose: () => times++ || panel.open() }).open();
    new Panel("below").open();
    panel.layer.close();
    panel.open();
    escape();
    expect(closed).toEqual(["a escape"]);
    expect(panel.layer.isOpen).toBe(true);
    escape();
    escape();
    expect(closed).toEqual(["a escape", "a escape", "below escape"]);
  });

  it("can open another layer in onClose, which the same action does not close", async () => {
    const other = new Panel("other");
    new Panel("below").open();
    new Panel("a", { onClose: () => other.open() }).open();
    await press(outside);
    expect(closed).toEqual(["a outside-press", "below outside-press"]);
    expect(other.layer.isOpen).toBe(true);
    escape();
    expect(closed.at(-1)).toBe("other escape");
  });

  it("does not leave open the layer that it opens inside one that closes", () => {
    const outer = new Panel("outer").open();
    const parent = outer.content;
    const late = new Panel("late", {}, { parent });
    new Panel("inner", { onClose: () => late.open() }, { parent }).open();
    outer.layer.close();
    expect(closed).toEqual(["inner parent", "late parent"]);
  });

  it("can close the layer that is closing, and open it again", () => {
    const outer = new Panel("outer").open();
    const onClose = () => {
      outer.layer.close();
      outer.open();
    };
    new Panel("inner", { onClose }, { parent: outer.content }).open();
    window.dispatchEvent(new Event("resize"));
    expect(closed).toEqual(["inner parent"]);
    expect(outer.layer.isOpen).toBe(true);
    expect(layerRegistry().open).toHaveLength(1);
  });

  it("can end the close of the layer around it, which leaves nothing open inside", () => {
    const outer = new Panel("outer").open();
    const parent = outer.content;
    new Panel("one", {}, { parent }).open();
    new Panel("two", { onClose: () => outer.layer.close() }, { parent }).open();
    outer.field.focus();
    window.dispatchEvent(new Event("resize"));
    expect(closed).toEqual(["two parent", "one parent"]);
    expect(layerRegistry().open).toEqual([]);
    expect(document.activeElement).toBe(outer.trigger);
  });

  it("can open again the layer around it, with what is inside", () => {
    const outer = new Panel("outer").open();
    const parent = outer.content;
    const one = new Panel("one", { scroll: "ignore" }, { parent }).open();
    const onClose = () => {
      outer.layer.close();
      outer.open();
      one.open();
    };
    new Panel("two", { onClose }, { parent }).open();
    window.dispatchEvent(new Event("resize"));
    expect(closed).toEqual(["two parent", "one parent"]);
    expect([outer, one].map(({ layer }) => layer.isOpen)).toEqual([true, true]);
  });

  it("can close its layer in returnFocus", () => {
    const returnFocus = vi.fn(() => panel.layer.close());
    const panel: Panel = new Panel("a", { returnFocus }).open();
    panel.field.focus();
    escape(panel.field);
    expect(returnFocus).toHaveBeenCalledTimes(1);
    expect(panel.layer.isOpen).toBe(false);
    expect(closed, "it closed itself").toEqual([]);
  });

  it.each(["onClose", "returnFocus"] as const)("can throw in %s", async (name) => {
    vi.useFakeTimers();
    const fail = () => {
      throw new Error("callback");
    };
    const below = new Panel("below").open();
    const panel = new Panel("a", { [name]: fail }).open();
    panel.field.focus();
    pointer("pointerdown", outside);
    pointer("pointerup", outside);
    click(outside);
    expect(() => vi.runAllTimers()).toThrow("callback");
    vi.runAllTimers();
    expect(closed).toEqual(["a outside-press", "below outside-press"]);
    below.open();
    escape();
    expect(closed.at(-1)).toBe("below escape");
  });
});

describe("two copies of the module", () => {
  it("close one layer with one Escape, wherever the focus is", async () => {
    const LayerClass = await anotherCopy();
    for (const [first, second] of [
      [Layer, LayerClass],
      [LayerClass, Layer],
    ]) {
      closed = [];
      const outer = new Panel("outer", {}, { LayerClass: first }).open();
      const inner = new Panel("inner", {}, { LayerClass: second, parent: outer.content }).open();
      escape(inner.field);
      expect(closed).toEqual(["inner escape"]);
      inner.open();
      escape();
      expect(closed).toEqual(["inner escape", "inner escape"]);
      escape(outer.field);
      expect(closed).toEqual(["inner escape", "inner escape", "outer escape"]);
    }
  });

  it("close each layer once with one press", async () => {
    const LayerClass = await anotherCopy();
    const outer = new Panel("outer").open();
    const parent = outer.content;
    const inner = new Panel("inner", {}, { LayerClass, parent }).open();
    await press(outer.field);
    expect(closed).toEqual(["inner outside-press"]);
    inner.open();
    await press(outside);
    expect(closed.slice(1)).toEqual(["inner outside-press", "outer outside-press"]);
  });

  it("decide on an event once", async () => {
    const LayerClass = await anotherCopy();
    // Each copy still has an open layer when the other one gets the event.
    new Panel("x").open();
    new Panel("y", {}, { LayerClass }).open();
    new Panel("z").open();
    escape();
    expect(closed).toEqual(["z escape"]);
    escape();
    expect(closed).toEqual(["z escape", "y escape"]);
    // An event from code may not be cancelable, so its state does not say that it was used.
    new Panel("w", {}, { LayerClass }).open();
    new Panel("z").open();
    escape(document.body, { cancelable: false });
    expect(closed).toEqual(["z escape", "y escape", "z escape"]);

    const first = new Panel("first", {}, { LayerClass });
    new Panel("a", { pressEvent: "pointerdown" }, { LayerClass }).open();
    new Panel("b", { pressEvent: "pointerdown", onClose: () => first.open() }).open();
    await press(outside);
    expect(first.layer.isOpen, "the press started before it").toBe(true);
  });

  it("tell each other that the last layer inside has closed", async () => {
    const LayerClass = await anotherCopy();
    const onLayersInsideClosed = vi.fn();
    const outer = new Panel("outer", { onLayersInsideClosed }).open();
    const inner = new Panel("inner", {}, { LayerClass, parent: outer.content }).open();
    expect(outer.layer.hasLayersInside).toBe(true);
    inner.layer.close();
    await task();
    expect(onLayersInsideClosed).toHaveBeenCalledTimes(1);
  });

  it("work with the registry and the records of a newer version", async () => {
    const key = Symbol.for("headless-primitives.layers");
    const shared = document as unknown as Record<symbol, unknown>;
    const before = shared[key];
    const newer = { version: 2, open: [], decided: new WeakSet(), press: null, more: "kept" };
    shared[key] = newer;
    try {
      const panel = new Panel("a").open();
      const requestClose = vi.fn(() => void newer.open.splice(1, 1));
      const record = {
        ...layerRegistry().open[0],
        root: outside,
        outsidePress: "a new value",
        newField: true,
        content: () => outside,
        contains: () => false,
        isActive: () => true,
        requestClose,
      } as unknown as LayerRecord;
      (newer.open as LayerRecord[]).push(record);
      await press(document.body);
      expect(closed, "a value that it does not know lets the press through").toEqual([
        "a outside-press",
      ]);
      panel.open();
      (newer.open as LayerRecord[]).reverse();
      escape();
      expect(requestClose).toHaveBeenCalledTimes(1);
      expect(closed).toHaveLength(1);
      expect(newer).toMatchObject({ version: 2, more: "kept", press: null });
      panel.layer.close();
    } finally {
      shared[key] = before;
    }
  });
});

describe("overlays of packages that do not use Layer", () => {
  function overlay(name: string, parent: ParentNode) {
    const root = document.createElement(`hp-${name}`);
    const content = document.createElement(`hp-${name}-content`);
    content.dataset.state = "open";
    const button = add("button", content);
    root.append(content);
    parent.append(root);
    return { root, content, button };
  }

  it("keep the Escape when they are open inside the top layer", () => {
    const panel = new Panel("a").open();
    const { content } = overlay("select", panel.content);
    for (const target of [panel.field, document.body]) {
      expect(escape(target).defaultPrevented).toBe(false);
    }
    expect(closed).toEqual([]);
    content.dataset.state = "closed";
    escape();
    expect(closed).toEqual(["a escape"]);
  });

  it("keep it when they have the focus, unless the top layer is inside them", () => {
    const { button, root } = overlay("dropdown-menu", document.body);
    new Panel("a").open();
    expect(escape(button).defaultPrevented).toBe(false);
    expect(closed).toEqual([]);
    escape(outside);
    expect(closed).toEqual(["a escape"]);

    root.remove();
    const around = overlay("dialog", document.body);
    new Panel("inside", {}, { parent: around.content }).open();
    escape(around.button);
    expect(closed).toEqual(["a escape", "inside escape"]);
  });

  it.each(["hover-card", "tooltip"])("keep it when they are an open %s anywhere", (name) => {
    const { content } = overlay(name, document.body);
    new Panel("a").open();
    expect(escape().defaultPrevented).toBe(false);
    content.checkVisibility = () => false;
    escape();
    expect(closed).toEqual(["a escape"]);
  });

  it("have used an Escape that is cancelled when it gets to the document", () => {
    const { content } = overlay("tooltip", document.body);
    const use = (event: Event) => {
      event.preventDefault();
      content.dataset.state = "closed";
    };
    window.addEventListener("keydown", use, { capture: true, once: true });
    new Panel("a").open();
    escape();
    expect(closed).toEqual([]);
  });

  it("do not keep it when their package uses Layer", () => {
    const { root, content } = overlay("hover-card", document.body);
    new Panel("new", { root, content: () => content }).open();
    new Panel("a").open();
    escape();
    escape();
    expect(closed).toEqual(["a escape", "new escape"]);
  });
});
