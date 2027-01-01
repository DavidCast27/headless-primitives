import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { composedPathOf, deepActiveElement } from "./composed-tree.js";
import { Layer, type LayerCloseReason, type LayerOptions } from "./layer.js";
import { layerRegistry, type LayerPress, type LayerRecord } from "./layer-stack.js";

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

function pointer(type: string, target: EventTarget, init: PointerEventInit = {}) {
  target.dispatchEvent(new PointerEvent(type, { bubbles: true, composed: true, ...init }));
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
  let added: { target: EventTarget; type: string; listener: unknown; signal?: AbortSignal }[] = [];
  for (const target of [document, window, document.body]) {
    const add = target.addEventListener.bind(target);
    vi.spyOn(target, "addEventListener").mockImplementation(
      (type: string, listener: unknown, options?: unknown) => {
        const { signal } = (options ?? {}) as AddEventListenerOptions;
        added.push({ target, type, listener, signal });
        add(type, listener as EventListener, options as AddEventListenerOptions);
      },
    );
    const remove = target.removeEventListener.bind(target);
    vi.spyOn(target, "removeEventListener").mockImplementation(
      (type: string, listener: unknown, options?: unknown) => {
        added = added.filter(
          (one) => one.target !== target || one.type !== type || one.listener !== listener,
        );
        remove(type, listener as EventListener, options as EventListenerOptions);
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

  it("closes first the layer that a shadow root or a slot puts inside", () => {
    const outer = new Panel("outer");
    const shadow = add("div", outer.content).attachShadow({ mode: "open" });
    new Panel("in shadow", {}, { parent: shadow as unknown as ParentNode }).open();
    outer.open();
    escape();
    expect(closed).toEqual(["in shadow escape"]);

    // The host is not in the content, but the slot that shows its child is.
    const host = add("div", document.body);
    const around = new Panel(
      "around slot",
      {},
      { parent: host.attachShadow({ mode: "open" }) as unknown as ParentNode },
    );
    const slotted = new Panel("in slot", {}, { parent: host }).open();
    // happy-dom does not have this property.
    Object.defineProperty(slotted.root, "assignedSlot", { value: add("slot", around.content) });
    around.open();
    escape();
    expect(closed).toEqual(["in shadow escape", "in slot escape"]);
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

  // With `display: contents`, for a page that gives the box to an element inside.
  it("is for a layer whose content has no box and shows what is in it", async () => {
    const panel = new Panel("a", { modal: true }).open();
    panel.content.style.display = "contents";
    panel.content.checkVisibility = () => false;
    expect(escape().defaultPrevented).toBe(true);
    panel.open();
    await press(panel.backdrop);
    expect(closed).toEqual(["a escape", "a outside-press"]);
  });

  describe("with a layer that is inert", () => {
    it("is left to the page, whatever the component says", () => {
      const parent = add("div", document.body);
      const shadow = add("div", parent).attachShadow({ mode: "open" }) as unknown as ParentNode;
      const { root, content } = new Panel("a", { isActive: () => true }, { parent: shadow }).open();
      for (const inert of [content, root, parent]) {
        inert.toggleAttribute("inert", true);
        for (const target of [document.body, outside]) {
          expect(escape(target).defaultPrevented).toBe(false);
        }
        expect(closed).toEqual([]);
        inert.toggleAttribute("inert", false);
      }
      escape();
      expect(closed).toEqual(["a escape"]);
    });

    it("is left to the page when what is inert is around the slot that shows it", () => {
      const host = add("div", document.body);
      const { root } = new Panel("a", {}, { parent: host }).open();
      const around = add("div", host.attachShadow({ mode: "open" }) as unknown as ParentNode);
      // happy-dom does not have this property.
      Object.defineProperty(root, "assignedSlot", { value: add("slot", around) });
      around.toggleAttribute("inert", true);
      expect(escape().defaultPrevented).toBe(false);
      expect(closed).toEqual([]);
    });

    it("is not used by one that blocks it", () => {
      const { root } = new Panel("alert", { escape: "block" }).open();
      root.toggleAttribute("inert", true);
      expect(escape().defaultPrevented).toBe(false);
    });

    it("closes the next one that is not", () => {
      new Panel("a").open();
      new Panel("inert").open().root.toggleAttribute("inert", true);
      expect(escape().defaultPrevented).toBe(true);
      expect(closed).toEqual(["a escape"]);
    });

    it.each(["around it", "on its content"])("keeps open the one that holds it, %s", (where) => {
      for (const options of [{}, { modal: true, escape: "block" }] as const) {
        const outer = new Panel("outer").open();
        const wrapper = add("div", outer.content);
        const inner = new Panel("inner", options, { parent: wrapper }).open();
        (where === "around it" ? wrapper : inner.content).toggleAttribute("inert", true);
        // The button is as one of a modal of the page inside the outer layer.
        for (const target of [document.body, outer.field, add("button", outer.content)]) {
          expect(escape(target).defaultPrevented).toBe(false);
        }
        expect(closed).toEqual([]);
        inner.layer.close();
        escape(outer.field);
        expect(closed).toEqual(["outer escape"]);
        closed = [];
      }
    });

    it("closes the next one that does not hold it", () => {
      new Panel("free").open();
      const outer = new Panel("outer").open();
      const middle = new Panel("middle", {}, { parent: outer.content }).open();
      const inner = new Panel("inner", {}, { parent: middle.content }).open();
      inner.root.toggleAttribute("inert", true);
      expect(escape().defaultPrevented).toBe(true);
      expect(closed).toEqual(["free escape"]);
    });

    it.each([
      ["does not hold the ones around", { holdsParent: false }],
      ["is not on screen", { isActive: () => false }],
    ])("closes the one around it, if the inert one %s", (_, options) => {
      const outer = new Panel("outer").open();
      new Panel("inner", options, { parent: outer.content })
        .open()
        .root.toggleAttribute("inert", true);
      expect(escape().defaultPrevented).toBe(true);
      expect(closed).toEqual(["inner parent", "outer escape"]);
    });

    it("keeps open one that closes with the others, if it holds the inert one", () => {
      const tip = new Panel("tip", { closesWithOthers: true }).open();
      const inner = new Panel("inner", {}, { parent: tip.content }).open();
      inner.root.toggleAttribute("inert", true);
      expect(escape().defaultPrevented).toBe(false);
      expect(closed).toEqual([]);
    });

    it("closes one that closes with the others, and is still for the page", () => {
      new Panel("tip", { closesWithOthers: true }).open().root.toggleAttribute("inert", true);
      expect(escape().defaultPrevented).toBe(false);
      expect(closed).toEqual(["tip escape"]);
    });
  });

  it("does nothing when a widget in the layer cancels it", () => {
    const { field } = new Panel("a").open();
    field.addEventListener("keydown", (event) => event.preventDefault());
    escape(field);
    expect(closed).toEqual([]);
  });

  it("closes a layer that closes with the others, whatever uses it", () => {
    const { trigger } = new Panel("tip", { closesWithOthers: true }).open();
    const use = vi.fn((event: Event) => {
      event.preventDefault();
      event.stopPropagation();
    });
    trigger.addEventListener("keydown", use);
    escape(trigger);
    expect(closed).toEqual(["tip escape"]);
    expect(use, "it is for one of them").not.toHaveBeenCalled();

    panels[0].open();
    window.addEventListener("keydown", (event) => event.preventDefault(), {
      capture: true,
      once: true,
    });
    escape(trigger);
    expect(closed).toEqual(["tip escape", "tip escape"]);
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

  // As React does, with one listener on the element where it renders.
  it("goes from the layer to the elements around it, which can stop it", async () => {
    const around = add("div", document.body);
    const LayerClass = await anotherCopy();
    const outer = new Panel("outer", {}, { parent: around, LayerClass }).open();
    const { field } = new Panel("a", {}, { parent: outer.content }).open();
    const heard = vi.fn((event: Event) => {
      expect(event.defaultPrevented).toBe(true);
      expect(closed, "it closes later").toEqual([]);
      event.stopPropagation();
    });
    around.addEventListener("keydown", heard, { once: true });
    escape(field);
    expect(heard).toHaveBeenCalledTimes(1);
    expect(closed).toEqual([]);

    const reads = vi.fn();
    around.addEventListener("keydown", reads);
    escape(field);
    expect(reads).toHaveBeenCalledTimes(1);
    expect(closed).toEqual(["a escape"]);
  });

  it("closes the layer that was on top when it was sent", async () => {
    const around = add("div", document.body);
    const LayerClass = await anotherCopy();
    const below = new Panel("below", {}, { parent: around, LayerClass }).open();
    const top = new Panel("top", {}, { parent: around }).open();
    const later = new Panel("later", {}, { parent: around, LayerClass });
    around.addEventListener("keydown", () => later.open(), { once: true });
    escape(top.field);
    expect(closed).toEqual(["top escape"]);
    later.layer.close();

    top.open();
    around.addEventListener("keydown", () => top.layer.close(), { once: true });
    escape(top.field);
    expect(closed).toEqual(["top escape"]);
    expect(below.layer.isOpen).toBe(true);
  });

  it("closes nothing else when a handler in the top layer closes it from code", () => {
    const outer = new Panel("outer").open();
    const inner = new Panel("inner", {}, { parent: outer.content }).open();
    inner.field.addEventListener("keydown", () => inner.layer.close());
    escape(inner.field);
    expect(inner.layer.isOpen).toBe(false);
    expect(closed).toEqual([]);
  });

  it("is cancelled and stopped, with the focus on the page", () => {
    const heard = vi.fn();
    window.addEventListener("keydown", heard);
    outside.addEventListener("keydown", heard);
    new Panel("a").open();
    expect(escape(outside).defaultPrevented).toBe(true);
    window.removeEventListener("keydown", heard);
    expect(closed).toEqual(["a escape"]);
    expect(heard).not.toHaveBeenCalled();
  });

  // As React does when it renders the whole document.
  it.each(["before", "after"])("can be stopped on the document, by a listener added %s", (when) => {
    const panel = new Panel("a");
    if (when === "after") panel.open();
    const stop = vi.fn((event: Event) => {
      expect(event.defaultPrevented).toBe(true);
      expect(closed, "it closes later").toEqual([]);
      event.stopPropagation();
    });
    document.addEventListener("keydown", stop, { once: true });
    panel.open();
    escape(panel.field);
    expect(stop).toHaveBeenCalledTimes(1);
    expect(closed).toEqual([]);
    escape(panel.field);
    expect(closed).toEqual(["a escape"]);
  });

  it("closes the layer also when something above it sends another key meanwhile", () => {
    const around = add("div", document.body);
    const { field } = new Panel("a", {}, { parent: around }).open();
    const later = new Panel("later", {}, { parent: around });
    const send = vi.fn(() => {
      // happy-dom ends a listener with `once` after it runs, and this one hears its own keys.
      around.removeEventListener("keydown", send);
      document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "a", bubbles: true }));
      expect(closed).toEqual([]);
      // Another Escape, which closes another layer.
      escape(later.open().field);
      expect(closed).toEqual(["later escape"]);
    });
    around.addEventListener("keydown", send);
    escape(field);
    expect(send).toHaveBeenCalledTimes(1);
    expect(closed).toEqual(["later escape", "a escape"]);
  });

  it("leaves nothing on the window when it is stopped, and a later one closes once", async () => {
    const around = add("div", document.body);
    const { field } = new Panel("a", {}, { parent: around }).open();
    const listeners = watchListeners();
    const stop = (event: Event) => event.stopPropagation();
    around.addEventListener("keydown", stop);
    for (let times = 0; times < 3; times++) escape(field);
    await task();
    expect(listeners()).toEqual([]);
    expect(closed).toEqual([]);

    escape(field);
    around.removeEventListener("keydown", stop);
    escape(field);
    expect(closed).toEqual(["a escape"]);
    await task();
    expect(listeners()).toEqual([]);
    expect(closed).toEqual(["a escape"]);
  });

  it("closes the layer when something above it only cancels the key", () => {
    const around = add("div", document.body);
    const { field } = new Panel("a", {}, { parent: around }).open();
    around.addEventListener("keydown", (event) => event.preventDefault());
    escape(field);
    expect(closed).toEqual(["a escape"]);
  });

  it("is used by a layer that blocks it, with the focus in it", () => {
    const { field } = new Panel("a", { escape: "block" }).open();
    expect(escape(field).defaultPrevented).toBe(true);
    expect(closed).toEqual([]);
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

    it.each(["over", "inside"])("is left to a modal %s the layer, in a shadow root", (where) => {
      const { content } = new Panel("a").open();
      const host = add("div", where === "over" ? document.body : content);
      const shadow = host.attachShadow({ mode: "open" }) as unknown as ParentNode;
      const dialog = native("dialog:modal", shadow);
      expect(escape(add("button", dialog)).defaultPrevented).toBe(false);
      expect(closed).toEqual([]);
      dialog.remove();
      escape();
      expect(closed).toEqual(["a escape"]);
    });

    it("closes a layer inside a modal in a shadow root", () => {
      const shadow = add("div", document.body).attachShadow({ mode: "open" });
      const dialog = native("dialog:modal", shadow as unknown as ParentNode);
      const { field } = new Panel("a", {}, { parent: dialog }).open();
      expect(escape(field).defaultPrevented).toBe(true);
      expect(closed).toEqual(["a escape"]);
    });

    it("closes a layer inside one of two modals, unless the other one has the focus", () => {
      const [first, second] = [1, 2].map(() => native("dialog:modal", document.body));
      const { content, field } = new Panel("a", {}, { parent: second }).open();
      expect(escape(add("button", first)).defaultPrevented).toBe(false);
      expect(closed).toEqual([]);
      const inside = native("dialog:modal", content);
      expect(escape().defaultPrevented, "it is over the layer").toBe(false);
      inside.remove();
      for (const target of [field, document.body]) {
        panels[0].open();
        expect(escape(target).defaultPrevented).toBe(true);
      }
      expect(closed).toEqual(["a escape", "a escape"]);
    });

    it("closes the layer with the focus in a manual popover, which does not use it", () => {
      new Panel("a").open();
      const popover = native(":popover-open", document.body);
      // happy-dom does not have this property.
      Object.assign(popover, { popover: "manual" });
      escape(add("button", popover));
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

    it("closes a layer inside a modal that is in something inert, which it is not", () => {
      const parent = add("div", document.body);
      parent.toggleAttribute("inert", true);
      const dialog = native("dialog:modal", parent);
      const panel = new Panel("a", {}, { parent: dialog }).open();
      expect(escape().defaultPrevented).toBe(true);
      expect(closed).toEqual(["a escape"]);
      panel.open();
      dialog.toggleAttribute("inert", true);
      expect(escape().defaultPrevented, "the modal itself is inert").toBe(false);
    });

    it("is left to a modal over inert layers, also by one that closes with the others", () => {
      for (const options of [{ closesWithOthers: true }, {}]) {
        new Panel("inert", options).open().root.toggleAttribute("inert", true);
      }
      native("dialog:modal", document.body);
      expect(escape().defaultPrevented).toBe(false);
      expect(closed).toEqual([]);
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

  const key = (init: KeyboardEventInit) =>
    outside.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true, ...init }));

  it.each<[string, () => void]>([
    ["the browser cancels it", () => pointer("pointercancel", outside)],
    ["a context menu opens", () => pointer("contextmenu", outside)],
    ["another button is released", () => pointer("pointerup", outside, { button: 2 })],
    ["the pointer comes back with no button down", () => pointer("pointerover", outside)],
  ])("is over when %s", async (_when, end) => {
    const panel = new Panel("a", { focusOut: "ignore" }).open();
    pointer("pointerdown", outside);
    end();
    click(outside);
    await task();
    expect(closed).toEqual([]);
    panel.layer.close();

    const other = new Panel("b").open();
    other.field.focus();
    pointer("pointerdown", outside);
    end();
    outside.focus();
    expect(closed).toEqual(["b focus-out"]);
  });

  it.each(["a", "Shift", "Tab"])("goes on after the key %s, but the focus counts", async (name) => {
    const block = new Panel("a", { focusOut: "ignore" }).open();
    pointer("pointerdown", outside);
    key({ key: name });
    pointer("pointerup", outside);
    click(outside);
    await task();
    expect(closed).toEqual(["a outside-press"]);
    block.layer.close();

    // The release can be lost, and then the key is the first sign that the press is over.
    closed = [];
    const panel = new Panel("b").open();
    panel.field.focus();
    pointer("pointerdown", outside);
    key({ key: name });
    expect(closed).toEqual([]);
    outside.focus();
    expect(closed).toEqual(["b focus-out"]);

    closed = [];
    panel.open();
    panel.field.focus();
    pointer("pointerdown", outside);
    outside.focus();
    key({ key: name, repeat: true });
    expect(closed).toEqual([]);
    key({ key: name });
    expect(closed).toEqual(["b focus-out"]);
  });

  it("goes on with a key that is held, a button that is down, and after its release", async () => {
    new Panel("a").open();
    pointer("pointerdown", outside);
    key({ repeat: true });
    pointer("pointerover", outside, { buttons: 1 });
    pointer("pointerup", outside);
    pointer("pointerover", outside);
    click(outside);
    await task();
    expect(closed).toEqual(["a outside-press"]);
  });

  it("does not close a layer that the page asks to open while it lasts", async () => {
    new Panel("below").open();
    const panel = new Panel("a").open();
    outside.addEventListener("pointerdown", () => panel.open(), { once: true });
    await press(outside);
    expect(closed).toEqual(["below outside-press"]);
    outside.addEventListener("click", () => panel.open());
    await press(outside);
    expect(closed).toEqual(["below outside-press"]);
    click(outside, 0);
    await task();
    expect(closed).toEqual(["below outside-press"]);
    await press(document.body);
    expect(closed).toEqual(["below outside-press", "a outside-press"]);
  });

  it("is over one second after its release", () => {
    vi.useFakeTimers();
    new Panel("a").open();
    pointer("pointerdown", outside);
    pointer("pointerup", outside);
    vi.advanceTimersByTime(999);
    expect(layerRegistry().press).not.toBeNull();
    vi.advanceTimersByTime(1);
    expect(layerRegistry().press).toBeNull();
    click(outside);
    vi.runAllTimers();
    expect(closed).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);

    pointer("pointerdown", outside);
    pointer("pointerup", outside);
    vi.advanceTimersByTime(500);
    pointer("pointerdown", outside);
    vi.advanceTimersByTime(500);
    expect(layerRegistry().press, "it is another one").not.toBeNull();
  });

  // A browser gives the second click the detail of the first one.
  it.each([0, 1])("includes the second click of a label, with detail %i", async (detail) => {
    const label = add("label", document.body);
    const control = add("input", document.body);
    label.htmlFor = control.id = "control";
    const later = new Panel("later");
    new Panel("a").open();
    label.addEventListener("click", (event) => {
      event.preventDefault();
      later.open();
    });
    if (detail) {
      pointer("pointerdown", label);
      pointer("pointerup", label);
    }
    click(label, detail);
    click(control, detail);
    await task();
    expect(closed).toEqual(["a outside-press"]);
    click(control, 0);
    await task();
    expect(closed).toEqual(["a outside-press", "later outside-press"]);
  });

  it("is another one with each click from code, in the same task", async () => {
    const panel = new Panel("a");
    panel.trigger.addEventListener("click", () => panel.open());
    panel.trigger.click();
    outside.click();
    expect(closed).toEqual([]);
    await task();
    expect(closed).toEqual(["a outside-press"]);
  });

  it("goes on after a click from code, which is another one", async () => {
    new Panel("a").open();
    pointer("pointerdown", outside);
    const later = new Panel("later").open();
    click(outside, 0);
    await task();
    expect(closed).toEqual(["later outside-press", "a outside-press"]);
    for (const panel of [panels[0], later]) panel.open();
    pointer("pointerdown", outside);
    later.layer.close();
    later.open();
    click(later.field, 0);
    pointer("pointerup", outside);
    click(outside);
    await task();
    expect(closed.slice(2)).toEqual(["a outside-press"]);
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

  it("stops at a modal that is inert, and does not close it with the layer around it", async () => {
    const outer = new Panel("outer").open();
    new Panel("modal", { modal: true }, { parent: outer.content }).open();
    outer.root.toggleAttribute("inert", true);
    await press(outside);
    expect(closed).toEqual([]);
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

  describe("that closes a layer when it starts", () => {
    const menu = () => new Panel("menu", { pressEvent: "pointerdown" }).open();

    it("is known up to the handlers of its click", async () => {
      const { layer } = menu();
      const states: Record<string, boolean> = { open: layer.isClosedByPress };
      for (const type of ["pointerdown", "pointerup", "click"]) {
        outside.addEventListener(type, () => (states[type] = layer.isClosedByPress));
      }
      await press(outside);
      expect(states).toEqual({ open: false, pointerdown: true, pointerup: true, click: true });
      expect(layer.isClosedByPress, "it is over").toBe(false);
      expect(closed).toEqual(["menu outside-press"]);
    });

    it("is known in a click with no press before it", async () => {
      const { layer } = menu();
      const states: boolean[] = [];
      outside.addEventListener("click", () => states.push(layer.isClosedByPress));
      click(outside, 0);
      expect(states).toEqual([true]);
      await task();
      expect(layer.isClosedByPress).toBe(false);
      click(outside, 0);
      expect(states, "the next one found it closed").toEqual([true, false]);
    });

    it("is known in the click that a label sends to its control", async () => {
      const label = add("label", document.body);
      const control = add("input", document.body);
      label.htmlFor = control.id = "control";
      const { layer } = menu();
      const states: boolean[] = [];
      control.addEventListener("click", () => states.push(layer.isClosedByPress));
      pointer("pointerdown", label);
      pointer("pointerup", label);
      // The browser sends the second one, and so does happy-dom.
      click(label);
      expect(states).toEqual([true]);
      await task();
    });

    it("is another one with each press", async () => {
      const { layer } = menu();
      pointer("pointerdown", document.body);
      pointer("pointerdown", outside);
      expect(layer.isClosedByPress).toBe(false);
    });

    it("is forgotten when the layer opens again", async () => {
      const { layer } = menu();
      pointer("pointerdown", outside);
      layer.open();
      expect(layer.isClosedByPress).toBe(false);
      layer.close();
      expect(layer.isClosedByPress, "code closed it").toBe(false);
    });

    it.each<[string, () => void]>([
      ["the browser cancels it", () => pointer("pointercancel", outside)],
      ["a context menu opens", () => pointer("contextmenu", outside)],
      ["the pointer comes back with no button down", () => pointer("pointerover", outside)],
      // The release can be lost, for example when an alert opens with the press.
      [
        "a key is pressed",
        () => outside.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })),
      ],
    ])("is over when %s", (_when, end) => {
      const { layer } = menu();
      pointer("pointerdown", outside);
      expect(layer.isClosedByPress).toBe(true);
      end();
      expect(layer.isClosedByPress).toBe(false);
    });

    it("goes on in its click after a key such as Shift", () => {
      const { layer } = menu();
      pointer("pointerdown", outside);
      outside.dispatchEvent(new KeyboardEvent("keydown", { key: "Shift", bubbles: true }));
      pointer("pointerup", outside);
      const states: boolean[] = [];
      outside.addEventListener("click", () => states.push(layer.isClosedByPress));
      click(outside);
      expect(states).toEqual([true]);
    });

    it("says nothing about a layer that something else closed", async () => {
      const { layer, field } = menu();
      field.focus();
      escape(field);
      expect(closed).toEqual(["menu escape"]);
      pointer("pointerdown", outside);
      expect(layer.isClosedByPress).toBe(false);

      // It waits for the click, so here the page closed it.
      const panel = new Panel("a").open();
      pointer("pointerdown", outside);
      panel.layer.close();
      expect(panel.layer.isClosedByPress).toBe(false);
    });
  });

  it("is seen when the page stops its events before the document", async () => {
    new Panel("a").open();
    const stop = (event: Event) => event.stopPropagation();
    const types = ["pointerdown", "pointerup", "click"];
    for (const type of types) window.addEventListener(type, stop, true);
    await press(outside);
    for (const type of types) window.removeEventListener(type, stop, true);
    expect(closed).toEqual(["a outside-press"]);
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

  it("counts for each opening", () => {
    const panel = new Panel("a").open();
    panel.field.focus();
    panel.layer.close();
    outside.focus();
    panel.open();
    add("button", document.body).focus();
    expect(closed, "it was inside only the time before").toEqual([]);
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

  it("counts after a press that ends without its click", async () => {
    const LayerClass = await anotherCopy();
    const panel = new Panel("a").open();
    const other = new Panel("b", {}, { LayerClass });
    const pressOutside = (back: boolean) => {
      panel.field.focus();
      pointer("pointerdown", outside, { button: 2 });
      outside.focus();
      if (back) panel.field.focus();
      expect(closed).toEqual([]);
      pointer("pointerup", outside, { button: 2 });
    };
    pressOutside(true);
    expect(closed, "it came back").toEqual([]);
    pressOutside(false);
    expect(closed).toEqual(["a focus-out"]);

    closed = [];
    other.open();
    other.field.focus();
    pointer("pointerdown", outside);
    outside.focus();
    other.layer.close();
    other.open();
    pointer("pointercancel", outside);
    expect(closed, "it left the opening before").toEqual([]);

    // A press that the layer ignores, and then another one with the focus already outside.
    other.layer.close();
    const ignores = new Panel("c", { outsidePress: "ignore" }).open();
    ignores.field.focus();
    pointer("pointerdown", outside);
    outside.focus();
    pointer("pointerup", outside);
    click(outside);
    await task();
    pointer("pointerdown", outside);
    pointer("contextmenu", outside);
    expect(closed).toEqual([]);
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

  it("does not count when a listener of the page brings it back at once", () => {
    const panel = new Panel("a");
    const guard = vi.fn((event: Event) => {
      if (event.target === outside) panel.field.focus();
    });
    document.addEventListener("focusin", guard, true);
    panel.open();
    panel.field.focus();
    outside.focus();
    document.removeEventListener("focusin", guard, true);
    expect(guard).toHaveBeenCalledTimes(3);
    expect(document.activeElement).toBe(panel.field);
    expect(closed).toEqual([]);
    outside.focus();
    expect(closed, "it is still last inside").toEqual(["a focus-out"]);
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

    panel.open();
    enter(panel.field);
    enter(host);
    expect(closed, "the host is outside").toEqual(["a focus-out", "a focus-out"]);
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

  it("gives the layers inside the event that closes the one around them", () => {
    const events: (Event | undefined)[] = [];
    const outer = new Panel("outer").open();
    const options = { onClose: (_reason: LayerCloseReason, event?: Event) => events.push(event) };
    const middle = new Panel("middle", options, { parent: outer.content }).open();
    const inner = new Panel("inner", options, { parent: middle.content }).open();
    const event = new Event("resize");
    window.dispatchEvent(event);
    expect(closed).toEqual(["inner parent", "middle parent", "outer resize"]);
    expect(events).toEqual([event, event]);

    for (const panel of [outer, middle, inner]) panel.open();
    outer.layer.close();
    expect(events.slice(2), "nothing sent it").toEqual([undefined, undefined]);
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

    it("to what was pressed, when an overlay inside takes it from there", async () => {
      const LayerClass = await anotherCopy();
      for (const copy of [Layer, LayerClass]) {
        const panel = new Panel("a", {}, { LayerClass: copy }).open();
        const giveBack = () => panel.field.focus();
        document.addEventListener("click", giveBack, { once: true });
        pointer("pointerdown", outside);
        outside.focus();
        pointer("pointerup", outside);
        click(outside);
        expect(document.activeElement).toBe(panel.field);
        await task();
        expect(document.activeElement).toBe(outside);
      }
      expect(closed).toEqual(["a outside-press", "a outside-press"]);

      // Nothing had the focus.
      outside.blur();
      const panel = new Panel("b").open();
      document.addEventListener("click", () => panel.field.focus(), { once: true });
      await press(outside);
      expect(document.activeElement).toBe(panel.trigger);
    });

    it("each time that the layer closes", () => {
      const panel = new Panel("a");
      for (let times = 0; times < 2; times++) {
        panel.open();
        panel.field.focus();
        escape(panel.field);
        expect(document.activeElement).toBe(panel.trigger);
      }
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

  // Lit writes the attribute of a property in a later microtask.
  describe("with the property set before it opens, and the attribute after", () => {
    const setDisabled = (panel: Panel, disabled: boolean) => {
      Object.assign(panel.root, { disabled });
      queueMicrotask(() => {
        const isDisabled = Boolean((panel.root as { disabled?: boolean }).disabled);
        panel.root.toggleAttribute("disabled", isDisabled);
      });
    };

    it("stays open, and closes with the next `disabled`", async () => {
      const panel = new Panel("a");
      setDisabled(panel, true);
      panel.open();
      await task();
      expect(panel.root.hasAttribute("disabled")).toBe(true);
      expect(closed).toEqual([]);
      setDisabled(panel, false);
      await task();
      setDisabled(panel, true);
      await task();
      expect(closed).toEqual(["a disabled"]);
    });

    it.each(["before", "after"])(
      "stays open when both come before it connects, %s",
      async (when) => {
        const panel = new Panel("a");
        panel.remove();
        if (when === "after") panel.open();
        Object.assign(panel.root, { disabled: true });
        panel.open();
        await task();
        panel.moveTo(document.body);
        setDisabled(panel, true);
        await task();
        expect(panel.root.hasAttribute("disabled")).toBe(true);
        expect(closed).toEqual([]);
      },
    );

    it("stays open when it is moved before the attribute comes", async () => {
      const panel = new Panel("a");
      setDisabled(panel, true);
      panel.open();
      panel.moveTo(add("div", document.body));
      await task();
      expect(panel.root.hasAttribute("disabled")).toBe(true);
      expect(closed).toEqual([]);
    });

    it("closes with a later `disabled` when the first one was undone at once", async () => {
      const panel = new Panel("a");
      setDisabled(panel, true);
      panel.open();
      setDisabled(panel, false);
      await task();
      setDisabled(panel, true);
      await task();
      expect(closed).toEqual(["a disabled"]);
    });

    it("closes when it was open before, also if it is moved meanwhile", async () => {
      const panel = new Panel("a").open();
      setDisabled(panel, true);
      panel.moveTo(add("div", document.body));
      await task();
      expect(closed).toEqual(["a disabled"]);
    });
  });

  it("does not follow a `disabled` that is written again", async () => {
    const panel = new Panel("a");
    panel.root.setAttribute("disabled", "");
    panel.open();
    panel.root.setAttribute("disabled", "");
    await task();
    expect(closed).toEqual([]);
    panel.root.removeAttribute("disabled");
    await task();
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
    scroller.style.overflow = sibling.style.overflow = "auto";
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

  it("do nothing when only code can scroll what holds the trigger", () => {
    const scroller = add("div", document.body);
    scroller.style.overflow = "hidden";
    new Panel("a", {}, { parent: scroller }).open();
    scroll(scroller);
    expect(closed).toEqual([]);
    scroll(document);
    expect(closed).toEqual(["a scroll"]);
  });

  it("do nothing when what scrolls is the trigger, or the root of a layer without one", () => {
    const panel = new Panel("a").open();
    for (const element of [panel.root, panel.trigger]) element.style.overflow = "auto";
    scroll(panel.trigger);
    expect(closed).toEqual([]);
    scroll(panel.root);
    expect(closed).toEqual(["a scroll"]);
    const area = new Panel("b", { trigger: undefined }).open();
    area.root.style.overflow = "auto";
    scroll(area.root);
    expect(closed).toEqual(["a scroll"]);
    scroll(document);
    expect(closed).toEqual(["a scroll", "b scroll"]);
  });

  it("are seen in a shadow root, which they do not leave", () => {
    const shadow = add("div", document.body).attachShadow({ mode: "open" });
    const scroller = add("div", shadow as unknown as ParentNode);
    scroller.style.overflowY = "scroll";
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

  it("do nothing to the layers around the one that ignores a scroll", async () => {
    const LayerClass = await anotherCopy();
    const outer = new Panel("outer").open();
    const inner = new Panel("inner", {}, { parent: outer.content, LayerClass }).open();
    new Panel("beside").open();
    inner.layer.ignoreScroll(() => scroll(document));
    expect(closed).toEqual(["beside scroll"]);
    inner.layer.ignoreScroll(() => window.dispatchEvent(new Event("resize")));
    expect(closed.slice(1)).toEqual(["inner parent", "outer resize"]);
  });

  it("do nothing while a modal is open inside", () => {
    const panel = new Panel("a").open();
    const modal = new Panel("modal", { modal: true, scroll: "ignore" }, { parent: panel.content });
    expect(panel.layer.hasModalInside).toBe(false);
    modal.open();
    expect(panel.layer.hasModalInside).toBe(true);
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
    expect(panel.layer.hasModalInside).toBe(true);
    scroll(document);
    expect(closed).toEqual([]);
    modal.dataset.state = "closed";
    expect(panel.layer.hasModalInside).toBe(false);
    scroll(document);
    expect(closed).toEqual(["a scroll"]);
  });
});

describe("a layer in a closed shadow root", () => {
  let host: HTMLElement;
  let shadow: ParentNode;

  beforeEach(() => {
    host = add("div", document.body);
    shadow = host.attachShadow({ mode: "closed" }) as unknown as ParentNode;
    expect(host.shadowRoot).toBeNull();
    // happy-dom gives the element inside, and a browser the host.
    const active = Object.getOwnPropertyDescriptor(Document.prototype, "activeElement")!;
    const root = shadow as unknown as ShadowRoot;
    vi.spyOn(Document.prototype, "activeElement", "get").mockImplementation(
      function (this: Document) {
        const element = active.get!.call(this) as Element | null;
        return element?.getRootNode() === root ? host : element;
      },
    );
  });

  it.each(["escape", "code"])("gives the focus back after %s", (how) => {
    const { layer, field, trigger } = new Panel("a", {}, { parent: shadow }).open();
    const focus = vi.spyOn(trigger, "focus");
    field.focus();
    if (how === "code") layer.close();
    else escape(field);
    expect(layer.isOpen).toBe(false);
    expect(focus).toHaveBeenCalledTimes(1);
  });

  it("does not take the focus from an element beside it", () => {
    const { layer, trigger } = new Panel("a", {}, { parent: shadow }).open();
    const focus = vi.spyOn(trigger, "focus");
    add("button", shadow).focus();
    layer.close();
    expect(focus).not.toHaveBeenCalled();
  });

  it("gives the focus back after a press that does not move it", async () => {
    const { field, trigger } = new Panel("a", {}, { parent: shadow }).open();
    const focus = vi.spyOn(trigger, "focus");
    field.focus();
    await press(outside);
    expect(closed).toEqual(["a outside-press"]);
    expect(focus).toHaveBeenCalledTimes(1);
  });

  it("finds the focus also in a component inside, or in another closed root around", () => {
    const inner = add("div", shadow).attachShadow({ mode: "closed" }) as unknown as ParentNode;
    const { layer, content, trigger } = new Panel("a", {}, { parent: inner }).open();
    const focus = vi.spyOn(trigger, "focus");
    const component = add("div", content).attachShadow({ mode: "open" });
    const field = add("input", component as unknown as ParentNode);
    field.focus();
    vi.mocked(
      Object.getOwnPropertyDescriptor(Document.prototype, "activeElement")!.get!,
    ).mockReturnValue(host);
    expect(deepActiveElement(content)).toBe(field);
    layer.close();
    expect(focus).toHaveBeenCalledTimes(1);
  });

  it("knows that it has the focus when it opens", () => {
    const panel = new Panel("a", {}, { parent: shadow });
    panel.trigger.focus();
    panel.open();
    outside.focus();
    expect(closed).toEqual(["a focus-out"]);
  });

  // The window gives the focus back with an event that leaves the shadow root.
  it("does not close when the focus comes back to it with the window", () => {
    const { field } = new Panel("a", {}, { parent: shadow }).open();
    field.focus();
    const event = new FocusEvent("focusin", { bubbles: true, composed: true });
    const { composedPath } = event;
    vi.spyOn(event, "composedPath").mockImplementation(function (this: Event) {
      const path = composedPath.call(this);
      return event.currentTarget === document ? path.slice(path.indexOf(host)) : path;
    });
    field.dispatchEvent(event);
    expect(closed).toEqual([]);
    outside.focus();
    expect(closed).toEqual(["a focus-out"]);
  });

  it("closes when the focus goes to an element around the shadow root", () => {
    const { field } = new Panel("a", {}, { parent: shadow }).open();
    field.focus();
    document.body.tabIndex = -1;
    document.body.focus();
    document.body.removeAttribute("tabindex");
    expect(closed).toEqual(["a focus-out"]);
  });
});

describe("a key or a press in a closed shadow root", () => {
  let host: HTMLElement;
  let shadow: ParentNode;

  beforeEach(() => {
    host = add("div", document.body);
    shadow = host.attachShadow({ mode: "closed" }) as unknown as ParentNode;
    // happy-dom shows everything to every listener. In a browser, only what is in a closed root,
    // or in one inside it, sees what the root has.
    const { composedPath } = Event.prototype;
    vi.spyOn(Event.prototype, "composedPath").mockImplementation(function (this: Event) {
      const path = composedPath.call(this);
      const { currentTarget } = this;
      if (!currentTarget) return path;
      const around = currentTarget instanceof Node ? composedPathOf(currentTarget) : [];
      const isHidden = (root: EventTarget) =>
        root instanceof ShadowRoot && root.mode === "closed" && !around.includes(root);
      return path.slice(path.findLastIndex(isHidden) + 1);
    });
    const active = Object.getOwnPropertyDescriptor(Document.prototype, "activeElement")!;
    vi.spyOn(Document.prototype, "activeElement", "get").mockImplementation(
      function (this: Document) {
        let element = active.get!.call(this) as Element | null;
        for (let root = element?.getRootNode(); root instanceof ShadowRoot; ) {
          element = root.host;
          root = element.getRootNode();
        }
        return element;
      },
    );
  });

  const closedRootIn = (parent: ParentNode) =>
    add("div", parent).attachShadow({ mode: "closed" }) as unknown as ParentNode;

  /**
   * What a copy that hears only the window does with a press, when it gets it first: it decides
   * with a path that ends at the host, and `closes` is what it finds.
   */
  async function pressWithOldCopy(target: EventTarget, closes: LayerRecord[], isAlone = false) {
    const registry = layerRegistry();
    const seen = () => [host, document.body, document.documentElement, document, window];
    const press = { endPath: null, holdsFocus: true, focusLeft: new Set(), closes } as LayerPress;
    const send = (type: string, detail: number) => {
      const init = { bubbles: true, composed: true, detail };
      const event =
        type === "click" ? new MouseEvent(type, init) : new PointerEvent(type, { ...init });
      registry.decided.add(event);
      target.dispatchEvent(event);
    };
    if (!isAlone) {
      registry.press = press;
      send("pointerdown", 0);
      press.endPath = seen();
      send("pointerup", 0);
      registry.press = null;
    }
    const endPath = (press.endPath ??= seen());
    registry.clicked.add(press);
    setTimeout(() => {
      registry.clicked.delete(press);
      for (const layer of press.closes) {
        if (layer.modal || !layer.contains(endPath)) layer.requestClose("outside-press");
      }
    });
    send("click", isAlone ? 0 : 1);
    await task();
  }

  it("closes a modal with a press on its backdrop, and not on its content", async () => {
    for (const parent of [shadow, closedRootIn(shadow)]) {
      closed = [];
      const { content, field, backdrop, layer } = new Panel("a", { modal: true }, { parent });
      content.dataset.state = "open";
      layer.open();
      await press(field);
      await press(field, backdrop);
      await press(backdrop, field);
      expect(closed).toEqual([]);
      await press(backdrop);
      expect(closed).toEqual(["a outside-press"]);
      layer.open();
      click(backdrop, 0);
      await task();
      expect(closed).toEqual(["a outside-press", "a outside-press"]);
    }
  });

  it("keeps a modal that uses the press open", async () => {
    const { layer, backdrop } = new Panel(
      "a",
      { modal: true, outsidePress: "block" },
      { parent: shadow },
    ).open();
    await press(backdrop);
    expect(layer.isOpen).toBe(true);
  });

  it.each(["click", "pointerdown"] as const)(
    "knows what is inside a layer that closes with %s",
    async (pressEvent) => {
      const outer = new Panel("outer", { pressEvent }).open();
      const { field, trigger } = new Panel("a", { pressEvent }, { parent: shadow }).open();
      const beside = add("button", shadow);
      await press(field);
      await press(trigger);
      // The host is outside of the first one, wherever the press is in it.
      expect(closed).toEqual(["outer outside-press"]);
      outer.open();
      await press(beside);
      expect(closed.slice(1).toSorted()).toEqual(["a outside-press", "outer outside-press"]);
    },
  );

  it("decides once, also with another copy", async () => {
    const LayerClass = await anotherCopy();
    for (const [first, second] of [
      [Layer, LayerClass],
      [LayerClass, Layer],
    ]) {
      closed = [];
      const outer = new Panel("outer", { modal: true }, { parent: shadow, LayerClass: first });
      outer.open();
      const parent = outer.content;
      const inner = new Panel("inner", { modal: true }, { parent, LayerClass: second }).open();
      for (const pressEvent of ["click", "pointerdown"] as const) {
        const menu = new Panel("menu", { pressEvent }, { parent: inner.content }).open();
        await press(inner.field);
        expect(closed).toEqual(["menu outside-press"]);
        menu.root.remove();
        closed = [];
      }
      await press(outer.backdrop);
      expect(closed).toEqual(["inner outside-press"]);
      await press(outer.backdrop);
      expect(closed).toEqual(["inner outside-press", "outer outside-press"]);
    }
  });

  it.each([false, true])(
    "corrects a copy that hears only the window (click alone: %s)",
    async (isAlone) => {
      const modal = new Panel("modal", { modal: true }, { parent: shadow }).open();
      await pressWithOldCopy(modal.field, [], isAlone);
      expect(closed).toEqual([]);
      const popover = new Panel("popover", {}, { parent: modal.content }).open();
      const record = layerRegistry().open.at(-1)!;
      await pressWithOldCopy(popover.field, [record], isAlone);
      expect(closed).toEqual([]);
      popover.layer.close();
      await pressWithOldCopy(modal.backdrop, [], isAlone);
      expect(closed).toEqual(["modal outside-press"]);
    },
  );

  it("knows the click that a label in it sends to its control", async () => {
    const label = add("label", shadow);
    const control = add("input", shadow);
    Object.defineProperty(label, "control", { value: control });
    label.addEventListener("click", (event) => event.preventDefault());
    new Panel("a", {}, { parent: shadow }).open();
    const later = new Panel("later", {}, { parent: shadow });
    label.addEventListener("click", () => later.open());
    click(label, 0);
    click(control, 0);
    await task();
    expect(closed).toEqual(["a outside-press"]);
  });

  // As with an open root, where the press is read before the page can stop it.
  it("still closes with a press that does not get to the root", async () => {
    const { field } = new Panel("a", {}, { parent: shadow }).open();
    const menu = new Panel("menu", { pressEvent: "pointerdown" }).open();
    const stop = (event: Event) => event.stopPropagation();
    document.addEventListener("pointerdown", stop, true);
    await press(add("button", shadow));
    document.removeEventListener("pointerdown", stop, true);
    expect(closed.toSorted()).toEqual(["a outside-press", "menu outside-press"]);
    expect(menu.layer.isOpen).toBe(false);
    field.remove();
  });

  it("stays open if the page opens it again before the press gets to the root", async () => {
    const { layer } = new Panel("a", {}, { parent: shadow }).open();
    const reopen = () => layer.open();
    document.addEventListener("pointerdown", reopen, true);
    await press(add("button", shadow));
    document.removeEventListener("pointerdown", reopen, true);
    expect(closed).toEqual([]);
  });

  it("leaves no listener on the root", async () => {
    const { field } = new Panel("a", {}, { parent: shadow }).open();
    const root = shadow as unknown as ShadowRoot;
    const [added, removed] = [
      vi.spyOn(root, "addEventListener"),
      vi.spyOn(root, "removeEventListener"),
    ];
    await press(field);
    expect(added).toHaveBeenCalled();
    const types = (calls: unknown[][]) =>
      new Set(calls.map(([type, listener]) => `${type} ${String(listener)}`));
    expect(types(removed.mock.calls)).toEqual(types(added.mock.calls));
  });

  it("lets a field use the Escape first", () => {
    for (const parent of [shadow, closedRootIn(shadow)]) {
      closed = [];
      const { field } = new Panel("a", { modal: true }, { parent }).open();
      const use = (event: Event) => event.preventDefault();
      field.addEventListener("keydown", use);
      field.focus();
      escape(field);
      expect(closed).toEqual([]);
      field.removeEventListener("keydown", use);
      expect(escape(field).defaultPrevented).toBe(true);
      expect(closed).toEqual(["a escape"]);
    }
  });

  it("closes with an Escape from outside the layer", () => {
    const panel = new Panel("a", { modal: true }, { parent: shadow }).open();
    const beside = add("button", shadow);
    beside.focus();
    escape(beside);
    expect(closed).toEqual(["a escape"]);
    panel.open();
    panel.field.focus();
    escape(document.body);
    expect(closed).toEqual(["a escape", "a escape"]);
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

  it("keeps its place among the others, whatever the order in which they come back", () => {
    const wrapper = add("div", document.body);
    // The document has them in the opposite order.
    const c = new Panel("c", {}, { parent: wrapper });
    const b = new Panel("b", {}, { parent: wrapper });
    const a = new Panel("a", {}, { parent: wrapper });
    for (const panel of [a, b, c]) panel.open();
    b.moveTo(wrapper);
    wrapper.remove();
    for (const { layer } of [c, a]) layer.disconnect();
    document.body.append(wrapper);
    for (const { layer } of [c, a]) layer.reconnect();
    for (let times = 0; times < 3; times++) escape();
    expect(closed).toEqual(["c escape", "b escape", "a escape"]);
  });

  it("closes when it comes back, if the one around it closed while both were out", async () => {
    const LayerClass = await anotherCopy();
    const outer = new Panel("outer").open();
    const inner = new Panel("inner", {}, { parent: outer.content, LayerClass }).open();
    const last = new Panel("last", {}, { parent: inner.content }).open();
    const both = [outer, inner, last];
    const leaveAndReturn = (whileOut: () => void) => {
      outer.root.remove();
      for (const { layer } of both) layer.disconnect();
      whileOut();
      document.body.append(outer.root);
      for (const { layer } of both) layer.reconnect();
    };
    leaveAndReturn(() => {});
    expect(closed).toEqual([]);
    leaveAndReturn(() => outer.layer.close());
    expect(closed).toEqual(["inner parent", "last parent"]);
    expect(layerRegistry().open).toEqual([]);

    for (const panel of both) panel.open();
    last.remove();
    outer.layer.close();
    document.body.append(last.root);
    last.layer.reconnect();
    expect(last.layer.isOpen, "it comes back somewhere else").toBe(true);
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

  // Vue does it to what a <KeepAlive> holds, and gives the same element back later.
  describe("is removed by the page, when it was already decided that it closes", () => {
    const comeBack = (panel: Panel) => {
      document.body.append(panel.root);
      panel.layer.reconnect();
      expect(panel.layer.isOpen).toBe(false);
      expect(layerRegistry().open).toEqual([]);
    };

    it.each(["pointerdown", "pointerup", "click"])("with a press, on its %s", async (type) => {
      const panel = new Panel("a").open();
      outside.addEventListener(type, () => panel.remove());
      await press(outside);
      expect(closed).toEqual(["a outside-press"]);
      comeBack(panel);
      expect(closed).toHaveLength(1);
    });

    it("with a press on its backdrop", async () => {
      const panel = new Panel("a", { modal: true }).open();
      panel.backdrop.addEventListener("click", () => panel.remove());
      await press(panel.backdrop);
      expect(closed).toEqual(["a outside-press"]);
      comeBack(panel);
    });

    it("but not with a press that ends inside, or that it blocks", async () => {
      const panel = new Panel("a").open();
      pointer("pointerdown", outside);
      pointer("pointerup", panel.field);
      window.addEventListener("click", () => panel.remove(), { once: true });
      click(document.body);
      await task();
      const alert = new Panel("b", { modal: true, outsidePress: "block" }).open();
      alert.backdrop.addEventListener("click", () => alert.remove());
      await press(alert.backdrop);
      expect(closed).toEqual([]);
    });

    it.each(["click", "pointerdown"] as const)(
      "by the close of the one inside, with `%s`",
      async (pressEvent) => {
        const outer = new Panel("outer", { pressEvent }).open();
        const onClose = () => outer.remove();
        new Panel("inner", { pressEvent, onClose }, { parent: outer.content }).open();
        await press(outside);
        expect(closed).toEqual(["inner outside-press", "outer outside-press"]);
        comeBack(outer);
      },
    );

    it("by the close of another one in the same layer", () => {
      const outer = new Panel("outer").open();
      const one = new Panel("one", {}, { parent: outer.content }).open();
      new Panel("two", { onClose: () => one.remove() }, { parent: outer.content }).open();
      outer.layer.close();
      expect(closed).toEqual(["two parent", "one parent"]);
      comeBack(one);
    });

    it("on the way of the Escape that it has used", () => {
      const around = add("div", document.body);
      const panel = new Panel("a", {}, { parent: around }).open();
      around.addEventListener("keydown", () => panel.remove());
      escape(panel.field);
      expect(closed).toEqual(["a escape"]);
      comeBack(panel);
    });

    it("after the focus left with a press that gives no click", () => {
      const panel = new Panel("a").open();
      panel.field.focus();
      pointer("pointerdown", outside);
      outside.focus();
      panel.remove();
      expect(closed).toEqual([]);
      pointer("pointercancel", outside);
      expect(closed).toEqual(["a focus-out"]);
      comeBack(panel);
    });
  });

  it("stays open while it is out, also where a listener ignores its signal", () => {
    // As in happy-dom 14.
    for (const target of [document, window]) {
      const add = target.addEventListener.bind(target);
      vi.spyOn(target, "addEventListener").mockImplementation(
        (type: string, listener: unknown, options?: unknown) =>
          add(type, listener as EventListener, {
            ...(options as AddEventListenerOptions),
            signal: undefined,
          }),
      );
    }
    const panel = new Panel("a").open();
    panel.field.focus();
    panel.remove();
    for (const type of ["scroll", "resize"]) window.dispatchEvent(new Event(type));
    outside.focus();
    escape();
    expect(closed).toEqual([]);
    expect(panel.layer.isOpen).toBe(true);
  });

  it("stays open when it is removed in a press that does not close it", async () => {
    const panel = new Panel("a", { outsidePress: "ignore" }).open();
    panel.field.focus();
    pointer("pointerdown", outside);
    panel.remove();
    pointer("pointercancel", outside);
    await press(outside);
    expect(closed).toEqual([]);
    document.body.append(panel.root);
    panel.layer.reconnect();
    expect(panel.layer.isOpen).toBe(true);
  });

  it("leaves nothing behind when it is removed", async () => {
    vi.useFakeTimers();
    const listeners = watchListeners();
    const stopObserving = vi.spyOn(MutationObserver.prototype, "disconnect");
    const panel = new Panel("a").open();
    expect(listeners()).toEqual(expect.arrayContaining(["keydown", "focusin", "scroll", "resize"]));
    expect(stopObserving).not.toHaveBeenCalled();
    panel.remove();
    expect(listeners()).toEqual([]);
    expect(stopObserving).toHaveBeenCalledTimes(1);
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
    escape(a.open().field);
    expect(closed).toEqual(["b escape", "a escape"]);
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
      "keydown",
      "pointercancel",
      "pointerdown",
      "pointerover",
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
    inner.layer.close();
    await task();
    expect(onLayersInsideClosed, "it was no longer inside").toHaveBeenCalledTimes(1);
    inner.open();
    inner.moveTo(wrapper);
    wrapper.remove();
    inner.layer.disconnect();
    await task();
    expect(onLayersInsideClosed).toHaveBeenCalledTimes(2);
  });

  it("tell a layer that opened after the one inside, and once", async () => {
    const LayerClass = await anotherCopy();
    const onLayersInsideClosed = vi.fn();
    const outer = new Panel("outer", { onLayersInsideClosed });
    const inner = new Panel("inner", {}, { parent: outer.content, LayerClass }).open();
    outer.open();
    inner.remove();
    await task();
    expect(onLayersInsideClosed).toHaveBeenCalledTimes(1);
    inner.layer.close();
    await task();
    expect(onLayersInsideClosed).toHaveBeenCalledTimes(1);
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

  it("waits for a click with no need of the document", () => {
    vi.useFakeTimers();
    new Panel("a").open();
    pointer("pointerdown", outside);
    pointer("pointerup", outside);
    // A test runner can take the page away before the wait ends.
    vi.stubGlobal("document", undefined);
    try {
      expect(() => vi.runAllTimers()).not.toThrow();
    } finally {
      vi.unstubAllGlobals();
    }
    expect(layerRegistry().press).toBeNull();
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

  it("leave to the page the Escape of an inert layer, whichever copy it comes from", async () => {
    const LayerClass = await anotherCopy();
    for (const [first, second] of [
      [Layer, LayerClass],
      [LayerClass, Layer],
    ]) {
      const outer = new Panel("outer", {}, { LayerClass: first }).open();
      const inner = new Panel("inner", {}, { LayerClass: second, parent: outer.content }).open();
      inner.root.toggleAttribute("inert", true);
      expect(escape().defaultPrevented, "the one around it leaves it too").toBe(false);
      outer.root.toggleAttribute("inert", true);
      const event = escape();
      expect(event.defaultPrevented).toBe(false);
      expect(closed).toEqual([]);
      // A copy that does not know about `inert` must not decide after this one.
      expect(layerRegistry().decided.has(event)).toBe(true);
      inner.layer.close();
      outer.layer.close();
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

  it("know the press that closed a layer, also when another copy has decided on it", async () => {
    const LayerClass = await anotherCopy();
    const options: Partial<LayerOptions> = { pressEvent: "pointerdown" };
    const both = [
      new Panel("a", options).open(),
      new Panel("b", options, { LayerClass }).open(),
    ].map(({ layer }) => layer);
    const states: boolean[] = [];
    outside.addEventListener("click", () => {
      states.push(...both.map((layer) => layer.isClosedByPress));
    });
    await press(outside);
    expect(states).toEqual([true, true]);
    expect(both.map((layer) => layer.isClosedByPress)).toEqual([false, false]);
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

  // An older copy reads only the window. Outside of closed shadow roots, what it decides is right.
  it.each(["pointerdown", "click"])("leave a %s that an older one has decided", async (type) => {
    const registry = layerRegistry();
    const popover = new Panel("popover");
    // Also with a closed shadow root in another place of the page.
    const shadow = add("div", document.body).attachShadow({ mode: "closed" });
    new Panel("far", { focusOut: "ignore" }, { parent: shadow as unknown as ParentNode }).open();
    const onClose = () => popover.open();
    new Panel("menu", { pressEvent: "pointerdown", onClose }).open();
    const event = new MouseEvent(type, { bubbles: true, composed: true });
    registry.decided.add(event);
    const [far, menu] = registry.open;
    const endPath = [outside, document.body, document.documentElement, document, window];
    const press: LayerPress = {
      endPath: type === "click" ? endPath : null,
      holdsFocus: true,
      focusLeft: new Set(),
      closes: [menu, far],
    };
    if (type === "click") registry.clicked.add(press);
    else registry.press = press;
    menu.requestClose("outside-press", event);
    outside.dispatchEvent(event);
    expect(press.closes).toEqual([menu, far]);
    registry.clicked.delete(press);
  });

  it("know the backdrop of each other", async () => {
    const LayerClass = await anotherCopy();
    const outer = new Panel("outer", { modal: true }, { LayerClass }).open();
    new Panel("inner", { modal: true }, { parent: outer.content }).open();
    await press(outer.backdrop);
    expect(closed).toEqual(["inner outside-press"]);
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
    const newer = { ...layerRegistry(), version: 2, open: [], press: null, more: "kept" };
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

describe("a modal of the page that is not inside or around the layer", () => {
  function pageModal(mark = "aria-modal") {
    const modal = add("div", document.body);
    modal.setAttribute(mark, "true");
    return { modal, button: add("button", modal) };
  }

  it.each(["close", "block"] as const)("keeps its Escape from a modal, with %s", (use) => {
    new Panel("a", { modal: true, escape: use }).open();
    const { modal, button } = pageModal();
    // With `new FocusTrap()` of its own.
    const trapped = pageModal("data-hp-focus-trap");
    expect(escape(button).defaultPrevented).toBe(false);
    expect(escape(trapped.button).defaultPrevented).toBe(false);
    expect(closed).toEqual([]);
    // The key of any other place is for the layer.
    expect(escape().defaultPrevented).toBe(true);
    expect(closed).toEqual(use === "close" ? ["a escape"] : []);
    modal.remove();
    trapped.modal.remove();
  });

  it("does not keep it when the layer is inside", () => {
    const { modal, button } = pageModal();
    new Panel("a", { modal: true }, { parent: modal }).open();
    expect(escape(button).defaultPrevented).toBe(true);
    expect(closed).toEqual(["a escape"]);
  });

  it("does not keep it when it is another layer", () => {
    const below = new Panel("below", { modal: true }).open();
    below.content.setAttribute("aria-modal", "true");
    new Panel("top", { modal: true }).open();
    escape(below.field);
    expect(closed).toEqual(["top escape"]);
  });

  it("does not keep it from a layer that is not a modal", () => {
    new Panel("a").open();
    escape(pageModal().button);
    expect(closed).toEqual(["a escape"]);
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

  it.each(["dialog", "menubar"])("do not keep it for an open %s without the focus", (name) => {
    const panel = new Panel("a").open();
    const { button } = overlay(name, panel.content);
    expect(escape(button).defaultPrevented).toBe(false);
    expect(closed).toEqual([]);
    escape();
    expect(closed).toEqual(["a escape"]);
  });

  describe("that are modals inside a modal", () => {
    const names = ["dialog", "alert-dialog", "drawer"];

    /** The old one, with the method that closes it. */
    function oldModal(name: string, parent: ParentNode) {
      const modal = overlay(name, parent);
      const close = vi.fn(() => (modal.content.dataset.state = "closed"));
      Object.assign(modal.root, { [name === "drawer" ? "hide" : "close"]: close });
      return { ...modal, close };
    }

    it.each(names)("get the press on its backdrop, as an old %s", async (name) => {
      const outer = new Panel("a", { modal: true }).open();
      const { content, close } = oldModal(name, outer.content);
      await press(outer.backdrop);
      expect(close).toHaveBeenCalledTimes(name === "alert-dialog" ? 0 : 1);
      expect(closed).toEqual([]);

      content.dataset.state = "closed";
      await press(outer.backdrop);
      expect(closed).toEqual(["a outside-press"]);
    });

    // It closes each layer that it finds, and does not look for an old modal.
    it.each(names)("get it also from an older copy of Layer, as an old %s", (name) => {
      new Panel("a", { modal: true }).open();
      const [record] = layerRegistry().open;
      const { content, close } = oldModal(name, panels[0].content);
      record.requestClose("outside-press");
      expect(close).toHaveBeenCalledTimes(name === "alert-dialog" ? 0 : 1);
      expect(closed).toEqual([]);
      content.dataset.state = "closed";
      record.requestClose("outside-press");
      expect(closed).toEqual(["a outside-press"]);
    });

    it("get it from the one on top to the one below", async () => {
      const outer = new Panel("a", { modal: true }).open();
      const middle = oldModal("dialog", outer.content);
      const inner = oldModal("drawer", middle.content);
      await press(outer.backdrop);
      expect([inner.close, middle.close].map(({ mock }) => mock.calls.length)).toEqual([1, 0]);
      await press(outer.backdrop);
      expect([inner.close, middle.close].map(({ mock }) => mock.calls.length)).toEqual([1, 1]);
      expect(closed).toEqual([]);
    });

    it.each(names)("get it also from inside a popover, as an old %s", async (name) => {
      const outer = new Panel("a", { modal: true }).open();
      const popover = new Panel("popover", {}, { parent: outer.content }).open();
      const { content, close } = oldModal(name, popover.content);
      new Panel("beside", {}, { parent: outer.content }).open();
      await press(outer.backdrop);
      expect(close).toHaveBeenCalledTimes(name === "alert-dialog" ? 0 : 1);
      expect(closed).toEqual(["beside outside-press"]);

      content.dataset.state = "closed";
      await press(outer.backdrop);
      expect(closed.slice(1)).toEqual(["popover outside-press", "a outside-press"]);
    });

    it.each(names)("keep the Escape without the focus, as an old %s", (name) => {
      const outer = new Panel("a", { modal: true }).open();
      const { content } = oldModal(name, outer.content);
      expect(escape().defaultPrevented).toBe(false);
      expect(closed).toEqual([]);
      content.dataset.state = "closed";
      escape();
      expect(closed).toEqual(["a escape"]);
    });

    it("do not get either when their package uses Layer", async () => {
      const outer = new Panel("a", { modal: true }).open();
      const { root, content, close } = oldModal("dialog", outer.content);
      // Not on screen, so it is not the one on top.
      const onClose = () => void (content.dataset.state = "closed");
      const isActive = () => false;
      new Panel("new", { root, content: () => content, modal: true, isActive, onClose }).open();
      await press(outer.backdrop);
      expect(close).not.toHaveBeenCalled();
      expect(closed).toEqual(["new parent", "a outside-press"]);
    });
  });

  describe("inside a layer that waits for the ones inside", () => {
    const modals = ["dialog", "alert-dialog", "drawer"];
    const panelNames = ["popover", "select", "combobox", "dropdown-menu", "context-menu"];
    const held = [...modals, ...panelNames, "navigation-menu"];
    const onLayersInsideClosed = vi.fn();
    let card: Panel;

    beforeEach(() => {
      onLayersInsideClosed.mockClear();
      card = new Panel("card", { onLayersInsideClosed }).open();
    });

    it.each(held)("count, and tell when they close or go, as an old %s", async (name) => {
      const { root, content } = overlay(name, card.content);
      await task();
      expect(card.layer.hasLayersInside).toBe(true);
      content.dataset.state = "closed";
      await task();
      expect(card.layer.hasLayersInside).toBe(false);
      expect(onLayersInsideClosed).toHaveBeenCalledTimes(1);

      content.dataset.state = "open";
      await task();
      root.remove();
      await task();
      expect(onLayersInsideClosed).toHaveBeenCalledTimes(2);
    });

    it("tell it once, when the last one closes, with a new one inside too", async () => {
      const { content } = overlay("dialog", card.content);
      const inner = new Panel("new", {}, { parent: card.content }).open();
      await task();
      inner.layer.close();
      await task();
      expect(onLayersInsideClosed).not.toHaveBeenCalled();
      inner.open();
      content.dataset.state = "closed";
      await task();
      expect(onLayersInsideClosed).not.toHaveBeenCalled();
      inner.layer.close();
      await task();
      expect(onLayersInsideClosed).toHaveBeenCalledTimes(1);
    });

    it("tell nothing once it is closed", async () => {
      const { content } = overlay("select", card.content);
      await task();
      card.layer.close();
      content.dataset.state = "closed";
      await task();
      expect(onLayersInsideClosed).not.toHaveBeenCalled();
    });

    it.each(["menubar", "hover-card", "tooltip"])("do not count as an old %s", (name) => {
      overlay(name, card.content);
      expect(card.layer.hasLayersInside).toBe(false);
    });

    it.each(modals)("keep the Escape and the presses, as an old %s", async (name) => {
      const { content } = overlay(name, card.content);
      expect(escape().defaultPrevented).toBe(false);
      await press(outside);
      expect(closed).toEqual([]);
      content.dataset.state = "closed";
      await press(outside);
      expect(closed).toEqual(["card outside-press"]);
    });
  });

  // It leaves the key to the page, but these would close with it, and it with them.
  it("do not take the Escape that an inert layer inside them leaves", () => {
    for (const name of ["dialog", "drawer", "navigation-menu"]) {
      const { root, content, button } = overlay(name, document.body);
      const panel = new Panel("a", {}, { parent: add("div", content) }).open();
      panel.root.toggleAttribute("inert", true);
      const closesAnywhere = name === "navigation-menu";
      expect(escape().defaultPrevented, name).toBe(closesAnywhere);
      expect(closed, name).toEqual(closesAnywhere ? ["a escape"] : []);
      closed = [];
      panel.open();
      expect(escape(button).defaultPrevented, name).toBe(true);
      expect(closed, name).toEqual(["a escape"]);
      closed = [];
      root.remove();
    }
  });

  it("do not take it with the focus in them, also with a free layer beside them", () => {
    for (const name of ["dialog", "drawer", "navigation-menu"]) {
      const free = new Panel("free").open();
      const { root, content, button } = overlay(name, document.body);
      const panel = new Panel("a", {}, { parent: add("div", content) }).open();
      panel.root.toggleAttribute("inert", true);
      expect(escape(button).defaultPrevented, name).toBe(true);
      expect(closed, name).toEqual(["a escape"]);
      // With the focus out of them, the free one is the layer on top.
      panel.open();
      expect(escape().defaultPrevented, name).toBe(true);
      expect(closed, name).toEqual(["a escape", "free escape"]);
      closed = [];
      panel.layer.close();
      free.layer.close();
      root.remove();
    }
  });

  it("get the Escape of an inert layer when they stay open with it", () => {
    for (const name of ["alert-dialog", "hover-card"]) {
      const { root, content, button } = overlay(name, document.body);
      const panel = new Panel("a", {}, { parent: add("div", content) }).open();
      panel.root.toggleAttribute("inert", true);
      expect(escape(button).defaultPrevented, name).toBe(false);
      expect(closed, name).toEqual([]);
      panel.layer.close();
      root.remove();
    }
  });

  describe("that close also with a used Escape", () => {
    const heard = vi.fn();
    let around: HTMLElement;

    beforeEach(() => {
      heard.mockClear();
      around = add("div", document.body);
      around.addEventListener("keydown", heard);
    });

    const inShadow = (parent: ParentNode) =>
      add("div", parent).attachShadow({ mode: "open" }) as unknown as ParentNode;
    const panels = ["select", "combobox", "navigation-menu", "dropdown-menu", "context-menu"];

    it.each([...panels, "menubar"])("do not get it when an old %s is around", (name) => {
      const { root, content } = overlay(name, inShadow(around));
      const panel = new Panel("a", {}, { parent: content }).open();
      expect(escape(panel.field).defaultPrevented).toBe(true);
      expect(closed).toEqual(["a escape"]);
      expect(heard).not.toHaveBeenCalled();

      // With its package on Layer, the key goes on.
      const own = new Panel("new", { root, content: () => content }).open();
      panel.open();
      escape(panel.field);
      expect(closed).toEqual(["a escape", "a escape"]);
      expect(heard).toHaveBeenCalledTimes(1);
      own.layer.close();

      content.dataset.state = "closed";
      panel.open();
      escape(panel.field);
      expect(heard).toHaveBeenCalledTimes(2);
    });

    it.each([...panels, "popover"])("do not get it when an old %s is beside", (name) => {
      const panel = new Panel("a", {}, { parent: around });
      const shadow = inShadow(around);
      const inside = new Panel("b", {}, { parent: shadow });
      for (const [{ field, layer }, parent] of [
        [panel, document.body],
        [inside, document.body],
        [inside, shadow],
      ] as const) {
        const { root, content } = overlay(name, parent);
        layer.open();
        heard.mockClear();
        escape(field);
        expect(layer.isOpen).toBe(false);
        expect(heard).not.toHaveBeenCalled();

        content.dataset.state = "closed";
        layer.open();
        escape(field);
        expect(layer.isOpen).toBe(false);
        expect(heard).toHaveBeenCalledTimes(1);
        root.remove();
      }
    });

    it.each(["popover", "dialog", "drawer"])(
      "leave it to an old %s around, which sees that it is used",
      (name) => {
        const { content } = overlay(name, around);
        const { field } = new Panel("a", {}, { parent: content }).open();
        escape(field);
        expect(closed).toEqual(["a escape"]);
        expect(heard).toHaveBeenCalledTimes(1);
        expect(heard.mock.calls[0][0].defaultPrevented).toBe(true);
      },
    );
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

  it("keep it also in a shadow root, with the focus or beside the top layer", () => {
    const shadow = () =>
      add("div", document.body).attachShadow({ mode: "open" }) as unknown as ParentNode;
    const { button, root } = overlay("dropdown-menu", shadow());
    const panel = new Panel("a").open();
    expect(escape(button).defaultPrevented).toBe(false);
    root.remove();
    panel.layer.close();

    const parent = shadow();
    const { content } = overlay("tooltip", parent);
    new Panel("b", {}, { parent }).open();
    expect(escape().defaultPrevented).toBe(false);
    expect(closed).toEqual([]);
    content.dataset.state = "closed";
    escape();
    expect(closed).toEqual(["b escape"]);
  });

  it("do not keep open a layer that closes with the others", () => {
    const { button } = overlay("dropdown-menu", document.body);
    new Panel("tip", { closesWithOthers: true }).open();
    expect(escape(button).defaultPrevented).toBe(false);
    expect(closed).toEqual(["tip escape"]);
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
