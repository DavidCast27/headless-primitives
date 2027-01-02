import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "../../popover/src/index.js";
import { Layer } from "@headless-primitives/utils";
import "./index.js";
import type { HeadlessPopover } from "../../popover/src/index.js";
import type { HeadlessHoverCard } from "./hover-card.js";

const HTML = `
  <hp-hover-card>
    <hp-hover-card-trigger><a href="#user">@ada</a></hp-hover-card-trigger>
    <hp-hover-card-content><a href="#profile">Profile</a></hp-hover-card-content>
  </hp-hover-card>
  <button id="outside">Outside</button>
`;

let card: HeadlessHoverCard;
let trigger: HTMLElement;
let content: HTMLElement;
let link: HTMLAnchorElement;
let inner: HTMLAnchorElement;
let outside: HTMLButtonElement;
let changes: boolean[];

function query(root: ParentNode = document) {
  card = root.querySelector("hp-hover-card") as HeadlessHoverCard;
  trigger = card.querySelector("hp-hover-card-trigger")!;
  content = card.querySelector("hp-hover-card-content")!;
  link = trigger.querySelector("a")!;
  inner = content.querySelector("a")!;
  outside = document.querySelector("#outside")!;
}

function render(html = HTML) {
  document.body.innerHTML = html;
  query();
  changes = [];
  card.addEventListener("hp-open-change", (e) => {
    if (e.target === card) changes.push((e as CustomEvent).detail.open);
  });
}

function pointer(
  type: string,
  target: Element,
  { related = null as Element | null, pointerType = "mouse", x = 0, y = 0, buttons = 0 } = {},
) {
  const init = { bubbles: true, composed: true, clientX: x, clientY: y, buttons };
  const event = new PointerEvent(type, init);
  Object.defineProperty(event, "pointerType", { value: pointerType });
  Object.defineProperty(event, "relatedTarget", { value: related });
  target.dispatchEvent(event);
}
const enter = (el: Element, from: Element = document.body) =>
  pointer("pointerover", el, { related: from });
const leave = (el: Element, to: Element = document.body) =>
  pointer("pointerout", el, { related: to });

function escape(target: Element = document.body) {
  const event = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  return event;
}

/** A pointer click: the card acts on it once the handlers of the page are done. */
function clickOutside(target: Element = outside) {
  pointer("pointerdown", target);
  target.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  vi.advanceTimersByTime(0);
}

/** A focus the browser would not ring, as the one of a mouse click or a tap. */
function pointerFocus(el: HTMLElement) {
  const matches = el.matches.bind(el);
  vi.spyOn(el, "matches").mockImplementation((s) => (s === ":focus-visible" ? false : matches(s)));
  el.focus();
}

const tick = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const isOpen = () => content.getAttribute("data-state") === "open";

function openByHover() {
  enter(link);
  vi.advanceTimersByTime(700);
}

beforeEach(() => {
  // happy-dom does not have this rule of the browsers.
  document.head.innerHTML = "<style>[hidden] { display: none; }</style>";
  vi.useFakeTimers();
  render();
});

afterEach(() => {
  document.body.innerHTML = "";
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("markup", () => {
  it("starts closed and unreachable", () => {
    expect(card.open).toBe(false);
    expect(card.getAttribute("data-hp-component")).toBe("hover-card");
    expect(card.getAttribute("data-state")).toBe("closed");
    expect(trigger.getAttribute("data-state")).toBe("closed");
    expect(content.getAttribute("data-state")).toBe("closed");
    expect(content.getAttribute("aria-hidden")).toBe("true");
    expect(content.hasAttribute("inert")).toBe(true);
    expect(content.hasAttribute("data-hp-overlay-content")).toBe(true);
  });

  it("gives the content no role and no aria-modal", () => {
    openByHover();
    expect(content.hasAttribute("role")).toBe(false);
    expect(content.hasAttribute("aria-modal")).toBe(false);
    expect(content.getAttribute("aria-hidden")).toBe("false");
    expect(content.hasAttribute("inert")).toBe(false);
  });

  it("has the documented defaults and writes none of them", () => {
    expect([card.openDelay, card.closeDelay, card.align, card.defaultOpen]).toEqual([
      700,
      300,
      "start",
      false,
    ]);
    for (const name of ["open", "open-delay", "close-delay", "align", "default-open"]) {
      expect(card.hasAttribute(name), name).toBe(false);
    }
  });

  it("uses no inline styles to show or hide", () => {
    openByHover();
    expect(content.style.display + content.style.visibility + content.style.opacity).toBe("");
  });
});

describe("hover", () => {
  it("opens after open-delay", () => {
    enter(link);
    vi.advanceTimersByTime(699);
    expect(isOpen()).toBe(false);
    vi.advanceTimersByTime(1);
    expect(isOpen()).toBe(true);
    expect(card.open).toBe(true);
    expect(changes).toEqual([true]);
  });

  it("cancels the opening when the pointer leaves first", () => {
    enter(link);
    vi.advanceTimersByTime(500);
    leave(link);
    vi.advanceTimersByTime(1000);
    expect(isOpen()).toBe(false);
    expect(changes).toEqual([]);
  });

  it("does not restart the delay when moving inside the trigger", () => {
    enter(link);
    vi.advanceTimersByTime(500);
    pointer("pointerout", link, { related: trigger });
    pointer("pointerover", trigger, { related: link });
    vi.advanceTimersByTime(200);
    expect(isOpen()).toBe(true);
  });

  it("closes after close-delay", () => {
    openByHover();
    leave(link);
    vi.advanceTimersByTime(299);
    expect(isOpen()).toBe(true);
    vi.advanceTimersByTime(1);
    expect(isOpen()).toBe(false);
    expect(changes).toEqual([true, false]);
  });

  it("stays open while the pointer crosses the gap to the content", () => {
    openByHover();
    leave(link);
    vi.advanceTimersByTime(200);
    enter(inner);
    vi.advanceTimersByTime(1000);
    expect(isOpen()).toBe(true);
    leave(inner);
    vi.advanceTimersByTime(300);
    expect(isOpen()).toBe(false);
  });

  it("uses the delays set as attributes or properties", () => {
    card.setAttribute("open-delay", "100");
    card.closeDelay = 50;
    enter(link);
    vi.advanceTimersByTime(100);
    expect(isOpen()).toBe(true);
    leave(link);
    vi.advanceTimersByTime(50);
    expect(isOpen()).toBe(false);
  });

  it("restores the default delay when the attribute is removed", () => {
    card.setAttribute("open-delay", "100");
    card.removeAttribute("open-delay");
    expect(card.openDelay).toBe(700);
  });
});

describe("touch", () => {
  it("does not open on a tap and leaves the link alone", () => {
    const clicked = vi.fn((e: Event) => e.defaultPrevented);
    link.addEventListener("click", clicked);
    pointer("pointerover", link, { pointerType: "touch" });
    pointer("pointerdown", link, { pointerType: "touch" });
    pointerFocus(link);
    pointer("pointerout", link, { pointerType: "touch" });
    link.click();
    vi.advanceTimersByTime(2000);
    expect(isOpen()).toBe(false);
    expect(clicked).toHaveReturnedWith(false);
  });

  it("ignores a touch leaving a card opened with the keyboard", () => {
    link.focus();
    vi.advanceTimersByTime(700);
    link.blur();
    enter(inner);
    pointer("pointerout", inner, { pointerType: "touch" });
    vi.advanceTimersByTime(300);
    expect(isOpen()).toBe(true);
  });
});

describe("focus", () => {
  it("opens after open-delay", () => {
    link.focus();
    vi.advanceTimersByTime(699);
    expect(isOpen()).toBe(false);
    vi.advanceTimersByTime(1);
    expect(isOpen()).toBe(true);
    expect(changes).toEqual([true]);
  });

  it("does not open when tabbing past", () => {
    link.focus();
    vi.advanceTimersByTime(100);
    outside.focus();
    vi.advanceTimersByTime(2000);
    expect(isOpen()).toBe(false);
    expect(changes).toEqual([]);
  });

  it("does not open for a focus without focus ring", () => {
    pointerFocus(link);
    vi.advanceTimersByTime(2000);
    expect(isOpen()).toBe(false);
  });

  it("does not let a mouse click on the trigger keep the card open", () => {
    openByHover();
    pointerFocus(link);
    leave(link);
    vi.advanceTimersByTime(300);
    expect(isOpen()).toBe(false);
  });

  it("stays open when Tab moves into the content", () => {
    link.focus();
    vi.advanceTimersByTime(700);
    inner.focus();
    vi.advanceTimersByTime(2000);
    expect(isOpen()).toBe(true);
    link.focus();
    vi.advanceTimersByTime(2000);
    expect(isOpen()).toBe(true);
  });

  it("closes after close-delay when focus leaves both parts", () => {
    link.focus();
    vi.advanceTimersByTime(700);
    inner.focus();
    outside.focus();
    vi.advanceTimersByTime(299);
    expect(isOpen()).toBe(true);
    vi.advanceTimersByTime(1);
    expect(isOpen()).toBe(false);
  });

  it("stays open while focused after the pointer leaves", () => {
    link.focus();
    enter(link);
    vi.advanceTimersByTime(700);
    leave(link);
    vi.advanceTimersByTime(2000);
    expect(isOpen()).toBe(true);
  });

  it("stays open under the pointer after focus leaves", () => {
    link.focus();
    enter(link);
    vi.advanceTimersByTime(700);
    outside.focus();
    vi.advanceTimersByTime(2000);
    expect(isOpen()).toBe(true);
  });
});

describe("Escape", () => {
  it("closes, emits once and is consumed", () => {
    openByHover();
    const event = escape();
    expect(isOpen()).toBe(false);
    expect(event.defaultPrevented).toBe(true);
    expect(changes).toEqual([true, false]);
  });

  it("cancels a pending open without consuming the key", () => {
    enter(link);
    const event = escape();
    vi.advanceTimersByTime(2000);
    expect(isOpen()).toBe(false);
    expect(event.defaultPrevented).toBe(false);
    expect(changes).toEqual([]);
  });

  it.each([
    ["in the trigger", () => link, () => link],
    ["elsewhere", () => outside, () => window],
  ])("leaves a pending open alone when the page has cancelled the key, %s", (_, from, by) => {
    const cancel = (event: Event) => event.preventDefault();
    by().addEventListener("keydown", cancel, true);
    enter(link);
    escape(from());
    by().removeEventListener("keydown", cancel, true);
    vi.advanceTimersByTime(700);
    expect(isOpen()).toBe(true);
  });

  it("returns focus from the content to the trigger without reopening", () => {
    link.focus();
    vi.advanceTimersByTime(700);
    inner.focus();
    escape(inner);
    expect(document.activeElement).toBe(link);
    vi.advanceTimersByTime(2000);
    expect(isOpen()).toBe(false);
    expect(changes).toEqual([true, false]);
  });

  it("leaves alone a key that someone else handled", () => {
    openByHover();
    inner.addEventListener("keydown", (e) => e.preventDefault());
    escape(inner);
    expect(isOpen()).toBe(true);
  });

  it("reaches the elements around the card only from inside, and already cancelled", () => {
    const layer = vi.fn((event: Event) => event.defaultPrevented);
    const wrapper = document.createElement("div");
    wrapper.addEventListener("keydown", layer);
    document.body.append(wrapper);
    wrapper.append(card, outside);
    openByHover();
    escape(outside);
    expect(layer).not.toHaveBeenCalled();
    openByHover();
    enter(link);
    vi.advanceTimersByTime(700);
    escape(link);
    expect(isOpen()).toBe(false);
    expect(layer).toHaveBeenCalledOnce();
    expect(layer).toHaveLastReturnedWith(true);
    escape(link);
    expect(layer).toHaveLastReturnedWith(false);
  });

  it("lets an overlay open inside the content close first", () => {
    openByHover();
    const overlay = document.createElement("div");
    overlay.setAttribute("data-hp-overlay-content", "");
    overlay.setAttribute("data-state", "open");
    content.append(overlay);
    const event = escape(inner);
    expect(isOpen()).toBe(true);
    expect(event.defaultPrevented).toBe(false);
  });
});

describe("outside click", () => {
  it("closes and emits", () => {
    openByHover();
    clickOutside();
    expect(isOpen()).toBe(false);
    expect(changes).toEqual([true, false]);
  });

  it("keeps open on clicks in the trigger or the content", () => {
    openByHover();
    clickOutside(inner);
    clickOutside(link);
    expect(isOpen()).toBe(true);
  });

  it("ignores a click inside whose handler removes the clicked element", () => {
    openByHover();
    inner.addEventListener("click", () => inner.remove());
    clickOutside(inner);
    expect(isOpen()).toBe(true);
  });

  it("lets an outside button open the card", () => {
    outside.addEventListener("click", () => (card.open = true));
    clickOutside();
    expect(isOpen()).toBe(true);
    clickOutside();
    expect(isOpen()).toBe(true);
  });

  it("closes even if the click does not propagate", () => {
    outside.addEventListener("click", (e) => e.stopPropagation());
    openByHover();
    clickOutside();
    expect(isOpen()).toBe(false);
    expect(changes).toEqual([true, false]);
  });

  it.each(["contextmenu", "pointercancel"])("forgets a press that ends in %s", (type) => {
    openByHover();
    pointer("pointerdown", outside);
    pointer(type, outside);
    outside.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
    vi.advanceTimersByTime(0);
    expect(isOpen()).toBe(true);
  });

  it("cancels the pending open when the trigger is clicked", () => {
    enter(link);
    link.addEventListener("click", (e) => e.preventDefault());
    link.click();
    vi.advanceTimersByTime(2000);
    expect(isOpen()).toBe(false);
  });

  it("lets an outside button toggle the card", () => {
    outside.addEventListener("click", () => (card.open = !card.open));
    clickOutside();
    clickOutside();
    expect(isOpen()).toBe(false);
    clickOutside();
    expect(isOpen()).toBe(true);
  });
});

describe("a press that is not all outside", () => {
  const click = (target: Element) =>
    target.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));

  it.each([
    ["from outside to the content", () => outside, () => content],
    ["from the content to outside", () => content, () => outside],
  ])("does nothing when it is dragged %s", (_, from, to) => {
    openByHover();
    enter(content, link);
    pointer("pointerdown", from());
    pointer("pointerup", to(), { x: 5, y: 5 });
    click(document.body);
    vi.advanceTimersByTime(0);
    expect(isOpen()).toBe(true);
  });

  it("closes with a click that has no press before it", () => {
    openByHover();
    outside.click();
    vi.advanceTimersByTime(0);
    expect(isOpen()).toBe(false);
    expect(changes).toEqual([true, false]);
  });
});

describe("open from the outside", () => {
  it("applies the property at once and emits nothing", () => {
    card.open = true;
    expect(isOpen()).toBe(true);
    card.open = false;
    expect(isOpen()).toBe(false);
    expect(changes).toEqual([]);
  });

  it("follows and reflects the attribute", async () => {
    card.setAttribute("open", "");
    expect(isOpen()).toBe(true);
    card.removeAttribute("open");
    expect(isOpen()).toBe(false);
    card.open = true;
    await card.updateComplete;
    expect(card.hasAttribute("open")).toBe(true);
  });

  it("cancels a pending open", () => {
    enter(link);
    card.open = false;
    vi.advanceTimersByTime(2000);
    expect(isOpen()).toBe(false);
  });

  it("does not leave focus in the content it closes", () => {
    link.focus();
    vi.advanceTimersByTime(700);
    inner.focus();
    card.open = false;
    expect(document.activeElement).toBe(link);
    vi.advanceTimersByTime(2000);
    expect(isOpen()).toBe(false);
  });

  it("opens with default-open without emitting", () => {
    render(HTML.replace("<hp-hover-card>", "<hp-hover-card default-open>"));
    expect(isOpen()).toBe(true);
    expect(card.open).toBe(true);
    escape();
    expect(isOpen()).toBe(false);
  });

  it("takes defaultOpen as a property only until the first update", async () => {
    const fresh = document.createElement("hp-hover-card") as HeadlessHoverCard;
    fresh.defaultOpen = true;
    document.body.append(fresh);
    expect(fresh.open).toBe(true);
    await card.updateComplete;
    card.defaultOpen = true;
    expect(card.open).toBe(false);
  });

  // Lit sets again, in its first update, what was assigned before the upgrade.
  it("honours a defaultOpen that arrives between the connection and the first update", () => {
    const fresh = document.createElement("hp-hover-card") as HeadlessHoverCard;
    document.body.append(fresh);
    fresh.defaultOpen = true;
    expect(fresh.open).toBe(true);
  });

  it("does not let defaultOpen override an explicit open", () => {
    const fresh = document.createElement("hp-hover-card") as HeadlessHoverCard;
    fresh.open = false;
    fresh.defaultOpen = true;
    document.body.append(fresh);
    fresh.defaultOpen = true;
    expect(fresh.open).toBe(false);
  });

  it("keeps a pending close when open is set to true again", () => {
    openByHover();
    leave(link);
    card.open = true;
    vi.advanceTimersByTime(300);
    expect(isOpen()).toBe(false);
  });

  it("coerces the delays, and null or garbage mean the default", () => {
    const set = (value: unknown) => {
      card.openDelay = value as number;
      card.closeDelay = value as number;
      return [card.openDelay, card.closeDelay];
    };
    expect(set("500")).toEqual([500, 500]);
    for (const value of [null, undefined, Number.NaN, "soon"]) {
      expect(set(value)).toEqual([700, 300]);
    }
  });

  it("forgets where the pointer was when the card closes", () => {
    const lines = [new DOMRect(300, 100, 80, 20), new DOMRect(20, 124, 60, 20)];
    trigger.getClientRects = () => lines as unknown as DOMRectList;
    content.getBoundingClientRect = () =>
      new DOMRect(parseFloat(content.style.left) || 0, parseFloat(content.style.top) || 0, 0, 0);
    pointer("pointerover", link, { related: document.body, x: 30, y: 130 });
    vi.advanceTimersByTime(700);
    escape();
    card.open = true;
    expect(content.style.top).toBe("128px");
  });

  it("reflects align and applies it to the content", async () => {
    card.align = "end";
    openByHover();
    await card.updateComplete;
    expect(card.getAttribute("align")).toBe("end");
    expect(content.getAttribute("data-align")).toBe("end");
  });
});

describe("tabindex", () => {
  it("adds none when the trigger holds something focusable", () => {
    expect(trigger.hasAttribute("tabindex")).toBe(false);
  });

  it("adds one when it holds nothing focusable", () => {
    render(HTML.replace('<a href="#user">@ada</a>', "<span>@ada</span>"));
    expect(trigger.getAttribute("tabindex")).toBe("0");
    trigger.focus();
    vi.advanceTimersByTime(700);
    expect(isOpen()).toBe(true);
  });

  it("follows children that arrive or become focusable later", async () => {
    render(HTML.replace('<a href="#user">@ada</a>', ""));
    const late = document.createElement("a");
    trigger.append(late);
    await tick(0);
    expect(trigger.getAttribute("tabindex")).toBe("0");
    late.href = "#late";
    await tick(0);
    expect(trigger.hasAttribute("tabindex")).toBe(false);
    late.remove();
    await tick(0);
    expect(trigger.getAttribute("tabindex")).toBe("0");
  });

  it.each(["-1", "0"])("never touches a tabindex=%s of the consumer", async (value) => {
    render(HTML.replace("<hp-hover-card-trigger>", `<hp-hover-card-trigger tabindex="${value}">`));
    await tick(0);
    expect(trigger.getAttribute("tabindex")).toBe(value);
  });

  it.each([
    ["a hidden button", "<button hidden>x</button>"],
    ["a button in something inert", "<span inert><button>x</button></span>"],
    ["a disabled button", "<button disabled>x</button>"],
    ["a link that only code can focus", '<a href="#x" tabindex="-1">x</a>'],
    ["an element that only code can focus", '<span tabindex="-1">x</span>'],
  ])("adds one around %s", async (_, inside) => {
    render(HTML.replace('<a href="#user">@ada</a>', `@ada ${inside}`));
    await tick(20);
    expect(trigger.getAttribute("tabindex")).toBe("0");
  });

  it("adds none around an item that the arrow keys reach", async () => {
    render(`<div role="toolbar">${HTML.replace("<a ", '<a tabindex="-1" ')}</div>`);
    await tick(20);
    expect(trigger.hasAttribute("tabindex")).toBe(false);
  });

  it.each(["hidden", "inert"])("follows a control that gets %s", async (name) => {
    link.toggleAttribute(name, true);
    await tick(0);
    expect(trigger.getAttribute("tabindex")).toBe("0");
    link.toggleAttribute(name, false);
    await tick(0);
    expect(trigger.hasAttribute("tabindex")).toBe(false);
  });

  describe("with styles, which change with nothing to observe", () => {
    // happy-dom has no layout: `data-none` stands for `display: none`.
    beforeEach(() => {
      vi.spyOn(Element.prototype, "checkVisibility").mockImplementation(function (this: Element) {
        return this.closest("[data-none]") === null;
      });
    });
    const press = (key: string) =>
      document.body.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));

    it("looks at them in the frame after it connects", async () => {
      link.dataset.none = "";
      trigger.remove();
      card.prepend(trigger);
      expect(trigger.hasAttribute("tabindex")).toBe(false);
      await tick(20);
      expect(trigger.getAttribute("tabindex")).toBe("0");
    });

    it("looks again before Tab moves the focus", async () => {
      await tick(20);
      link.dataset.none = "";
      press("a");
      expect(trigger.hasAttribute("tabindex")).toBe(false);
      press("Tab");
      expect(trigger.getAttribute("tabindex")).toBe("0");
    });

    it("keeps its tabindex while it has the focus", async () => {
      link.dataset.none = "";
      press("Tab");
      trigger.focus();
      delete link.dataset.none;
      press("Tab");
      expect(trigger.getAttribute("tabindex")).toBe("0");
      link.focus();
      expect(trigger.hasAttribute("tabindex")).toBe(false);
    });
  });

  it("gives up its tabindex when the consumer changes it", async () => {
    render(HTML.replace('<a href="#user">@ada</a>', ""));
    trigger.setAttribute("tabindex", "-1");
    await tick(0);
    trigger.append(document.createElement("button"));
    await tick(0);
    expect(trigger.getAttribute("tabindex")).toBe("-1");
  });
});

describe("content removed under the pointer", () => {
  /** The browser sends no pointerout for a removed node, only the next pointerover. */
  it.each([
    ["a button of the content", () => inner],
    ["the trigger", () => trigger],
  ])("closes after removing %s", (_, node) => {
    openByHover();
    enter(node() === trigger ? link : inner, link);
    node().remove();
    enter(document.body);
    vi.advanceTimersByTime(300);
    expect(isOpen()).toBe(false);
  });

  it("stays open while the pointer is over a part", () => {
    openByHover();
    enter(inner, link);
    enter(content, inner);
    vi.advanceTimersByTime(2000);
    expect(isOpen()).toBe(true);
  });
});

describe("press held in the content", () => {
  function pressAndDragOut() {
    openByHover();
    enter(content, link);
    pointer("pointerdown", content);
    leave(content);
    vi.advanceTimersByTime(2000);
  }

  it("does not close until the release", () => {
    pressAndDragOut();
    expect(isOpen()).toBe(true);
    pointer("pointerup", document.body, { x: 5, y: 5 });
    vi.advanceTimersByTime(299);
    expect(isOpen()).toBe(true);
    vi.advanceTimersByTime(1);
    expect(isOpen()).toBe(false);
  });

  it.each(["pointercancel", "contextmenu"])("is released by %s", (type) => {
    pressAndDragOut();
    pointer(type, document.body);
    vi.advanceTimersByTime(300);
    expect(isOpen()).toBe(false);
  });

  it("stays open when released back over the content", () => {
    pressAndDragOut();
    pointer("pointerover", content, { related: document.body, buttons: 1 });
    pointer("pointerup", content, { x: 5, y: 5 });
    vi.advanceTimersByTime(2000);
    expect(isOpen()).toBe(true);
  });

  // Not every release outside the window reaches the page.
  it.each([
    ["no button down", 0, false],
    ["the button still down", 1, true],
  ])("takes a later pointerover with %s as such", (_, buttons, open) => {
    pressAndDragOut();
    pointer("pointerover", document.body, { buttons });
    vi.advanceTimersByTime(300);
    expect(isOpen()).toBe(open);
  });

  it("closes when released outside the window", () => {
    openByHover();
    enter(content, link);
    pointer("pointerdown", content);
    pointer("pointerup", content, { x: -20, y: 5 });
    vi.advanceTimersByTime(300);
    expect(isOpen()).toBe(false);
  });
});

describe("what holds the card open", () => {
  it("is not the focus of a mouse click in the content", () => {
    openByHover();
    enter(inner, link);
    pointerFocus(inner);
    leave(inner);
    vi.advanceTimersByTime(300);
    expect(isOpen()).toBe(false);
    expect(document.activeElement).toBe(link);
    vi.advanceTimersByTime(2000);
    expect(isOpen()).toBe(false);
  });

  it("is the keyboard focus when the pointer leaves", () => {
    link.focus();
    vi.advanceTimersByTime(700);
    enter(inner);
    inner.focus();
    leave(inner);
    vi.advanceTimersByTime(2000);
    expect(isOpen()).toBe(true);
  });

  it("is checked again when the close timer fires", () => {
    openByHover();
    leave(link);
    inner.focus();
    vi.advanceTimersByTime(2000);
    expect(isOpen()).toBe(true);
  });

  it("keeps a focus opening pending while the pointer passes by", () => {
    link.focus();
    enter(link);
    leave(link);
    vi.advanceTimersByTime(700);
    expect(isOpen()).toBe(true);
  });

  it("restarts the close delay at the last exit", () => {
    openByHover();
    leave(link);
    vi.advanceTimersByTime(200);
    enter(inner);
    leave(inner);
    vi.advanceTimersByTime(299);
    expect(isOpen()).toBe(true);
  });
});

describe("focus in a shadow root", () => {
  /** Focuses a button in the shadow root of a custom element, as the keyboard does. */
  function focusHostIn(part: HTMLElement) {
    const host = document.createElement("x-host");
    const root = host.attachShadow({ mode: "open" });
    root.innerHTML = "<button></button>";
    part.replaceChildren(host);
    // The browser says it of the button, and not of the host. happy-dom does not know either.
    const button = root.querySelector("button")!;
    vi.spyOn(button, "matches").mockImplementation((s) => s === ":focus-visible");
    const matches = host.matches.bind(host);
    vi.spyOn(host, "matches").mockImplementation((s) => s !== ":focus-visible" && matches(s));
    button.focus();
    // From outside the shadow root, the event is the one of the host.
    host.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
  }

  it("opens the card", () => {
    focusHostIn(trigger);
    vi.advanceTimersByTime(700);
    expect(isOpen()).toBe(true);
  });

  it("holds it open", () => {
    openByHover();
    focusHostIn(content);
    leave(link);
    vi.advanceTimersByTime(2000);
    expect(isOpen()).toBe(true);
  });
});

describe("where the focus goes back", () => {
  /** Closes the card with the focus in its content. */
  async function closeFrom(html: string) {
    render(HTML.replace('<a href="#user">@ada</a>', html));
    await tick(0);
    card.open = true;
    inner.focus();
    escape(inner);
    expect(isOpen()).toBe(false);
  }

  it("is the first control that takes it", async () => {
    await closeFrom(
      '<button hidden>x</button><a href="#x" tabindex="-1">y</a><a href="#z" id="ok">z</a>',
    );
    expect(document.activeElement?.id).toBe("ok");
  });

  it("is the trigger when it is the tab stop", async () => {
    await closeFrom('@ada <a href="#x" tabindex="-1">y</a>');
    expect(document.activeElement).toBe(trigger);
  });

  it("is the next one when the first refuses it", async () => {
    render(HTML.replace("@ada</a>", '@ada</a><button id="next"></button>'));
    await tick(0);
    link.focus = () => {};
    card.open = true;
    inner.focus();
    card.open = false;
    expect(document.activeElement?.id).toBe("next");
  });

  it("does not change what a listener of the page chooses", async () => {
    render(HTML.replace("@ada</a>", '@ada</a><button id="next"></button>'));
    await tick(0);
    link.addEventListener("focus", () => outside.focus());
    card.open = true;
    inner.focus();
    card.open = false;
    expect(document.activeElement).toBe(outside);
  });

  it("is nowhere new when the pointer opened the card", () => {
    openByHover();
    escape();
    expect(document.activeElement).toBe(document.body);
  });

  it("gets it before the state changes and the event", () => {
    const log: string[] = [];
    link.addEventListener("focus", () => log.push(`focus ${content.dataset.state}`));
    card.addEventListener("hp-open-change", () => log.push(`event ${content.dataset.state}`));
    card.open = true;
    inner.focus();
    escape(inner);
    expect(log).toEqual(["focus open", "event closed"]);
  });

  it.each([
    ["closes the card", () => (card.open = false), false],
    [
      "closes and opens the card",
      () => {
        card.open = false;
        card.open = true;
      },
      true,
    ],
  ])("follows a listener of the page that %s", (_, act, open) => {
    link.addEventListener("focus", act, { once: true });
    card.open = true;
    inner.focus();
    escape(inner);
    expect(card.open).toBe(open);
    expect(isOpen()).toBe(open);
    expect(changes).toEqual([]);
    escape();
    expect(isOpen()).toBe(false);
  });

  it("lets a listener of the page open the card again when code closes it", () => {
    const reopen = () => {
      card.open = false;
      card.open = true;
    };
    link.addEventListener("focus", reopen, { once: true });
    card.open = true;
    inner.focus();
    card.open = false;
    expect(card.open).toBe(true);
    expect(isOpen()).toBe(true);
  });

  it("emits nothing when a listener opens the card again after its delay", () => {
    const reopen = () => {
      card.open = false;
      card.open = true;
    };
    link.addEventListener("focus", reopen, { once: true });
    openByHover();
    enter(inner, link);
    pointerFocus(inner);
    leave(inner);
    vi.advanceTimersByTime(300);
    expect(isOpen()).toBe(true);
    expect(changes).toEqual([true]);
  });
});

describe("guards", () => {
  it("leaves focus nowhere when the trigger cannot take it back", () => {
    render(HTML.replace("<hp-hover-card-trigger>", '<hp-hover-card-trigger tabindex="-1">'));
    openByHover();
    trigger.focus = link.focus = () => {};
    inner.focus();
    card.open = false;
    expect(document.activeElement).not.toBe(inner);
  });

  it("ignores the Escape of an input method", () => {
    openByHover();
    const event = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, isComposing: true });
    Object.defineProperty(event, "isComposing", { value: true });
    document.body.dispatchEvent(event);
    expect(isOpen()).toBe(true);
  });

  it("ignores an Escape that has only the key code of an input method, as in Safari", () => {
    const press = () => {
      const event = new KeyboardEvent("keydown", { key: "Escape", bubbles: true });
      Object.defineProperty(event, "keyCode", { value: 229 });
      document.body.dispatchEvent(event);
    };
    enter(link);
    press();
    vi.advanceTimersByTime(700);
    expect(isOpen()).toBe(true);
    press();
    expect(isOpen()).toBe(true);
  });

  it("leaves the Escape to the page when the page makes it inert", () => {
    openByHover();
    const wrapper = document.createElement("div");
    document.body.append(wrapper);
    wrapper.append(card);
    wrapper.inert = true;
    expect(escape().defaultPrevented).toBe(false);
    expect(isOpen()).toBe(true);
  });

  it("stops the position loop when it closes", () => {
    const measure = vi.fn(() => [] as unknown as DOMRectList);
    trigger.getClientRects = measure;
    openByHover();
    vi.advanceTimersByTime(100);
    card.open = false;
    measure.mockClear();
    vi.advanceTimersByTime(100);
    expect(measure).not.toHaveBeenCalled();
  });

  it("closes the content before the root knows about it", () => {
    const lone = document.createElement("hp-hover-card-content");
    document.body.append(lone);
    expect(lone.getAttribute("data-state")).toBe("closed");
    expect(lone.getAttribute("aria-hidden")).toBe("true");
    expect(lone.hasAttribute("inert")).toBe(true);
  });
});

describe("lifecycle", () => {
  it("finishes a pending close after being moved", () => {
    openByHover();
    leave(link);
    document.body.prepend(card);
    vi.advanceTimersByTime(300);
    expect(isOpen()).toBe(false);
  });

  it("works when the parts arrive after the root", () => {
    const root = document.createElement("hp-hover-card") as HeadlessHoverCard;
    root.open = true;
    document.body.innerHTML = "";
    document.body.append(root);
    root.innerHTML = `<hp-hover-card-trigger><a href="#a">a</a></hp-hover-card-trigger>
      <hp-hover-card-content>b</hp-hover-card-content>`;
    const late = root.querySelector("hp-hover-card-content")!;
    expect(late.getAttribute("data-state")).toBe("open");
    root.open = false;
    enter(root.querySelector("a")!);
    vi.advanceTimersByTime(700);
    expect(late.getAttribute("data-state")).toBe("open");
  });

  it("drops pending timers and listeners on disconnect", () => {
    enter(link);
    card.remove();
    vi.advanceTimersByTime(2000);
    expect(card.open).toBe(false);
    expect(changes).toEqual([]);
    card.open = true;
    document.body.append(card);
    card.remove();
    expect(escape().defaultPrevented).toBe(false);
  });

  it("works again after reconnecting", () => {
    openByHover();
    card.remove();
    document.body.prepend(card);
    expect(isOpen()).toBe(true);
    clickOutside();
    expect(isOpen()).toBe(false);
    openByHover();
    expect(isOpen()).toBe(true);
    leave(link);
    vi.advanceTimersByTime(300);
    expect(isOpen()).toBe(false);
  });

  it("closes when the focused content element is removed and the pointer leaves", () => {
    link.focus();
    vi.advanceTimersByTime(700);
    inner.focus();
    enter(content);
    inner.remove();
    leave(content);
    vi.advanceTimersByTime(300);
    expect(isOpen()).toBe(false);
  });
});

describe("nested hover cards", () => {
  const NESTED = `
    <hp-hover-card id="a">
      <hp-hover-card-trigger><a href="#a">a</a></hp-hover-card-trigger>
      <hp-hover-card-content>
        <hp-hover-card id="b">
          <hp-hover-card-trigger><a href="#b">b</a></hp-hover-card-trigger>
          <hp-hover-card-content><a href="#c">c</a></hp-hover-card-content>
        </hp-hover-card>
      </hp-hover-card-content>
    </hp-hover-card>
    <button id="outside">Outside</button>`;

  let outer: HeadlessHoverCard;
  let nested: HeadlessHoverCard;
  let a: HTMLElement;
  let b: HTMLElement;
  let c: HTMLElement;

  beforeEach(() => {
    document.body.innerHTML = NESTED;
    outer = document.querySelector("#a")!;
    nested = document.querySelector("#b")!;
    [a, b, c] = ["#a", "#b", "#c"].map((href) => document.querySelector(`a[href="${href}"]`)!);
    outer.open = true;
  });

  function openNested() {
    enter(b, a);
    vi.advanceTimersByTime(700);
  }

  it("opens only the card whose trigger is hovered", () => {
    outer.open = false;
    enter(a);
    vi.advanceTimersByTime(700);
    expect([outer.open, nested.open]).toEqual([true, false]);
  });

  it("keeps the outer card open while the pointer is in the inner one", () => {
    openNested();
    enter(c, b);
    vi.advanceTimersByTime(1000);
    expect([outer.open, nested.open]).toEqual([true, true]);
  });

  it.each([
    ["elsewhere", () => document.body],
    ["inside", () => c],
  ])("closes one card per Escape with focus %s", (_, target) => {
    openNested();
    escape(target());
    expect([outer.open, nested.open]).toEqual([true, false]);
    escape(document.body);
    expect(outer.open).toBe(false);
  });
});

describe("with a popover", () => {
  const POPOVER = `
    <hp-popover>
      <hp-popover-trigger><button id="opener">Open</button></hp-popover-trigger>
      <hp-popover-content><button id="deep">x</button>IN</hp-popover-content>
    </hp-popover>`;
  let popover: HeadlessPopover;
  let events: string[];

  function show(html: string) {
    render(html);
    popover = document.querySelector("hp-popover")!;
    events = [];
    popover.addEventListener("hp-close", () => events.push("popover"));
    card.addEventListener("hp-open-change", () => events.push("card"));
  }
  const states = () => [
    card.open,
    popover.querySelector<HTMLElement>("hp-popover-content")!.dataset.state,
  ];

  describe("inside", () => {
    beforeEach(() => {
      show(
        HTML.replace('<a href="#profile">Profile</a>', `<a href="#profile">Profile</a>${POPOVER}`),
      );
      card.open = true;
      popover.open();
    });

    it("closes with the card when code closes it, and only the popover emits", () => {
      card.open = false;
      expect(states()).toEqual([false, "closed"]);
      expect(events).toEqual(["popover"]);
    });

    it("takes the first Escape", () => {
      escape();
      expect(states()).toEqual([true, "closed"]);
      escape();
      expect(states()).toEqual([false, "closed"]);
    });

    it("closes with the same press outside, before the card", () => {
      clickOutside();
      expect(states()).toEqual([false, "closed"]);
      expect(events).toEqual(["popover", "card"]);
    });

    it("holds the card, which closes with its delay after it", async () => {
      await tick(2000);
      expect(states()).toEqual([true, "open"]);
      popover.close();
      document.querySelector<HTMLElement>("#opener")!.blur();
      await tick(299);
      expect(card.open).toBe(true);
      await tick(1);
      expect(card.open).toBe(false);
    });
  });

  it("holds the card also in a shadow root of the content", async () => {
    show(`${HTML}${POPOVER}`);
    const host = document.createElement("div");
    content.append(host);
    host.attachShadow({ mode: "open" }).append(popover);
    card.open = true;
    popover.open();
    enter(link);
    leave(link);
    await tick(2000);
    expect(card.open).toBe(true);
    popover.close();
    await tick(300);
    expect(card.open).toBe(false);
  });

  it("around it closes the card, which emits", () => {
    show(POPOVER.replace("IN", HTML));
    popover.open();
    card.open = true;
    popover.close();
    expect(states()).toEqual([false, "closed"]);
    expect(events).toEqual(["card", "popover"]);
  });

  it("beside it, closes with the first Escape when it opened later", () => {
    show(`${HTML}${POPOVER}`);
    card.open = true;
    popover.open();
    escape();
    expect(states()).toEqual([true, "closed"]);
    escape();
    expect(card.open).toBe(false);
  });
});

describe("position", () => {
  const rects = [new DOMRect(300, 100, 80, 20), new DOMRect(20, 124, 60, 20)];

  beforeEach(() => {
    vi.spyOn(document.documentElement, "clientWidth", "get").mockReturnValue(1000);
    vi.stubGlobal("innerHeight", 800);
    trigger.getClientRects = () => rects as unknown as DOMRectList;
    trigger.getBoundingClientRect = () => new DOMRect(20, 100, 360, 44);
    content.getBoundingClientRect = () =>
      new DOMRect(parseFloat(content.style.left) || 0, parseFloat(content.style.top) || 0, 200, 50);
    Object.defineProperty(content, "offsetWidth", { value: 200 });
    Object.defineProperty(content, "offsetHeight", { value: 50 });
  });

  afterEach(() => vi.unstubAllGlobals());

  const at = () => [content.style.left, content.style.top];

  it.each([
    [310, 110, ["300px", "128px"]],
    [30, 130, ["20px", "152px"]],
  ])("opens next to the line under the pointer at %i,%i", async (x, y, expected) => {
    pointer("pointerover", link, { related: document.body, x, y });
    await tick(700);
    expect(at()).toEqual(expected);
    pointer("pointermove", link, { x: 310, y: 130 });
    await tick(100);
    expect(at()).toEqual(expected);
  });

  it("opens next to the first line for focus", async () => {
    pointer("pointerover", link, { related: document.body, x: 30, y: 130 });
    leave(link);
    link.focus();
    await tick(700);
    expect(at()).toEqual(["300px", "128px"]);
  });

  it("takes the line where the pointer is when the delay ends", async () => {
    pointer("pointerover", link, { related: document.body, x: 310, y: 110 });
    pointer("pointermove", link, { x: 30, y: 130 });
    await tick(700);
    expect(at()).toEqual(["20px", "152px"]);
  });

  it("follows the trigger when the page moves", async () => {
    openByHover();
    const moved = [new DOMRect(300, 60, 80, 20)];
    trigger.getClientRects = () => moved as unknown as DOMRectList;
    await tick(50);
    expect(at()).toEqual(["300px", "88px"]);
    expect(isOpen()).toBe(true);
  });

  it("is placed once more when it closes", () => {
    openByHover();
    const moved = [new DOMRect(300, 60, 80, 20)];
    trigger.getClientRects = () => moved as unknown as DOMRectList;
    card.open = false;
    expect(at()).toEqual(["300px", "88px"]);
  });

  it("gives its content no click that was for the trigger under it", () => {
    const button = document.createElement("button");
    const onClick = vi.fn();
    button.addEventListener("click", onClick);
    content.append(button);
    const click = () => {
      const init = { bubbles: true, cancelable: true, detail: 1, clientX: 310, clientY: 110 };
      button.dispatchEvent(new MouseEvent("click", init));
    };
    openByHover();
    click();
    expect(onClick).not.toHaveBeenCalled();
    vi.advanceTimersByTime(501);
    click();
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("stays open when the page scrolls or the window is resized", () => {
    openByHover();
    document.dispatchEvent(new Event("scroll"));
    window.dispatchEvent(new Event("resize"));
    expect(isOpen()).toBe(true);
  });

  it("skips the empty fragments of an inline trigger around a block", async () => {
    const block = [new DOMRect(0, 90, 0, 16), new DOMRect(100, 110, 300, 60)];
    trigger.getClientRects = () => block as unknown as DOMRectList;
    link.focus();
    await tick(700);
    expect(at()).toEqual(["100px", "178px"]);
  });
});

describe("overlay open in the content", () => {
  // Stand-ins: what the card reads from any overlay is data-state="open" on its content.
  const KINDS: [string, () => HTMLElement][] = [
    ["an overlay of the page", () => withOverlayMark("div")],
    ["a component of the page", () => withOverlayMark("date-picker-content")],
    // The ones of an older copy of their package, which is not in the shared order.
    ["a dialog", () => withOverlayMark("hp-dialog-content")],
    ["an alert dialog", () => withOverlayMark("hp-alert-dialog-content")],
    ["a drawer", () => withOverlayMark("hp-drawer-content")],
    ["a popover", () => withOverlayMark("hp-popover-content")],
    ["a select", () => document.createElement("hp-select-content")],
    ["a dropdown menu", () => document.createElement("hp-dropdown-menu-content")],
    ["a combobox", () => document.createElement("hp-combobox-content")],
    ["a context menu", () => document.createElement("hp-context-menu-content")],
    ["a navigation menu", () => document.createElement("hp-navigation-menu-content")],
  ];

  function withOverlayMark(tag: string) {
    const el = document.createElement(tag);
    el.setAttribute("data-hp-overlay-content", "");
    if (tag !== "div") el.setAttribute("data-hp-component", tag.replace("hp-", ""));
    return el;
  }

  function openOverlay(create = KINDS[0][1]) {
    openByHover();
    const overlay = create();
    content.append(overlay);
    overlay.setAttribute("data-state", "open");
    return overlay;
  }

  /** A modal of a current package, in the shared order. */
  function openModalLayer() {
    const root = document.createElement("hp-dialog");
    const modalContent = withOverlayMark("hp-dialog-content");
    modalContent.setAttribute("data-state", "open");
    root.append(modalContent);
    content.append(root);
    const onClose = () => modalContent.setAttribute("data-state", "closed");
    const modal = new Layer({ root, content: () => modalContent, modal: true, onClose });
    modal.open();
    return modal;
  }

  async function leaveCard() {
    await tick(0);
    leave(link);
    await tick(2000);
  }

  it.each(KINDS)("keeps the card open while %s is open", async (_, create) => {
    openOverlay(create);
    await leaveCard();
    expect(isOpen()).toBe(true);
  });

  const ENDS: [string, (el: Element) => void][] = [
    ["closes", (el) => el.setAttribute("data-state", "closed")],
    ["is removed", (el) => el.remove()],
  ];
  it.each(
    KINDS.flatMap(([kind, create]) =>
      ENDS.map(([end, close]) => [kind, end, create, close] as const),
    ),
  )("closes with the normal delay once %s %s", async (_kind, _end, create, close) => {
    const overlay = openOverlay(create);
    await leaveCard();
    close(overlay);
    await tick(299);
    expect(isOpen()).toBe(true);
    await tick(1);
    expect(isOpen()).toBe(false);
    expect(changes).toEqual([true, false]);
  });

  it("stays open after it closes while the pointer is still over the card", async () => {
    const overlay = openOverlay();
    await tick(0);
    overlay.setAttribute("data-state", "closed");
    await tick(2000);
    expect(isOpen()).toBe(true);
  });

  it.each(KINDS)("sees that %s was open when the card opened", async (_, create) => {
    content.replaceChildren(create());
    content.firstElementChild!.setAttribute("data-state", "open");
    card.open = true;
    await tick(0);
    content.firstElementChild!.remove();
    await tick(300);
    expect(isOpen()).toBe(false);
  });

  it("forgets an overlay that closed while the card was closed", async () => {
    const overlay = openOverlay();
    await tick(0);
    card.open = false;
    overlay.setAttribute("data-state", "closed");
    await tick(0);

    card.open = true;
    content.append(document.createElement("p"));
    await tick(1000);
    expect(card.open).toBe(true);
  });

  it("ignores changes of the content while no overlay closes", async () => {
    card.open = true;
    content.append(document.createElement("p"));
    await tick(2000);
    expect(isOpen()).toBe(true);
  });

  it.each(KINDS.slice(0, 5))("with %s, only open = false closes it", async (_, create) => {
    openOverlay(create);
    clickOutside();
    escape();
    expect(isOpen()).toBe(true);
    card.open = false;
    expect(isOpen()).toBe(false);
  });

  it.each(KINDS.slice(5))("closes with the press outside that closes %s", async (_, create) => {
    openOverlay(create);
    clickOutside();
    expect(isOpen()).toBe(false);
  });

  it.each([
    ["an Escape", () => void escape()],
    ["a press outside", () => clickOutside()],
  ])("closes with %s when the modal open inside is not on screen", (_, close) => {
    openByHover();
    const modal = openModalLayer();
    content.querySelector("hp-dialog-content")!.checkVisibility = () => false;
    close();
    expect(isOpen()).toBe(false);
    modal.close();
  });

  it.each([
    ["an Escape", () => void escape()],
    ["a press outside", () => clickOutside()],
  ])("stays open with %s when that modal is on screen", (_, close) => {
    openByHover();
    const modal = openModalLayer();
    close();
    expect(isOpen()).toBe(true);
    modal.close();
  });

  it("stops watching the card once it closes", () => {
    const observe = vi.spyOn(MutationObserver.prototype, "observe");
    const disconnect = vi.spyOn(MutationObserver.prototype, "disconnect");
    openByHover();
    expect(observe).toHaveBeenCalled();
    card.open = false;
    expect(disconnect).toHaveBeenCalledTimes(observe.mock.calls.length);
  });

  it("is not held by a nested hover card", async () => {
    openByHover();
    content.insertAdjacentHTML("beforeend", "<hp-hover-card><hp-hover-card-content>");
    content.querySelector("hp-hover-card")!.setAttribute("open", "");
    await leaveCard();
    expect(isOpen()).toBe(false);
  });
});

describe("window losing the focus", () => {
  const focusEvent = (type: string, target: Element) =>
    target.dispatchEvent(new FocusEvent(type, { bubbles: true }));

  it("does not reopen a dismissed card when the focus comes back", () => {
    link.focus();
    vi.advanceTimersByTime(700);
    escape(link);
    // The element stays the active one: only its document lost the focus.
    focusEvent("focusout", link);
    focusEvent("focusin", link);
    vi.advanceTimersByTime(2000);
    expect(isOpen()).toBe(false);
    link.blur();
    link.focus();
    vi.advanceTimersByTime(700);
    expect(isOpen()).toBe(true);
  });
});

describe("focused element that goes away without a focusout", () => {
  /** As Firefox and WebKit do. */
  function silently(node: Element, act: () => void) {
    const swallow = (e: Event) => e.stopImmediatePropagation();
    card.addEventListener("focusout", swallow, true);
    act();
    card.removeEventListener("focusout", swallow, true);
    expect(node.isConnected).toBeDefined();
  }

  it("closes the card when it is removed", async () => {
    link.focus();
    vi.advanceTimersByTime(700);
    inner.focus();
    silently(inner, () => inner.remove());
    await tick(300);
    expect(isOpen()).toBe(false);
  });

  it("closes a card moved in the DOM", async () => {
    link.focus();
    vi.advanceTimersByTime(700);
    silently(link, () => {
      link.blur();
      document.body.prepend(card);
    });
    await tick(300);
    expect(isOpen()).toBe(false);
  });
});

describe("select in the content", () => {
  it("holds the card while focused, ring or not", () => {
    content.innerHTML = "<select></select>";
    openByHover();
    pointerFocus(content.querySelector("select")!);
    leave(link);
    vi.advanceTimersByTime(2000);
    expect(isOpen()).toBe(true);
  });
});

describe("moved under a still pointer", () => {
  it.each([true, false])("asks for :hover when the delay ends (%s)", async (hovered) => {
    openByHover();
    const matches = card.matches.bind(card);
    vi.spyOn(card, "matches").mockImplementation((s) => (s === ":hover" ? hovered : matches(s)));
    document.body.prepend(card);
    await tick(2000);
    expect(isOpen()).toBe(hovered);
    if (!hovered) return;
    enter(document.body);
    await tick(300);
    expect(isOpen()).toBe(false);
  });
});

describe("other guards", () => {
  it("resumes the close of a card that was only hovered when moved", async () => {
    openByHover();
    document.body.prepend(card);
    await tick(300);
    expect(isOpen()).toBe(false);
  });

  it("forgets a focus that left the card", async () => {
    link.focus();
    outside.focus();
    card.open = true;
    document.body.prepend(card);
    await tick(2000);
    expect(isOpen()).toBe(true);
  });

  it("stops the position loop when it is disconnected", () => {
    const measure = vi.fn(() => [] as unknown as DOMRectList);
    trigger.getClientRects = measure;
    openByHover();
    card.remove();
    measure.mockClear();
    vi.advanceTimersByTime(100);
    expect(measure).not.toHaveBeenCalled();
  });

  it("ignores a touch pointerover elsewhere", () => {
    openByHover();
    pointer("pointerover", document.body, { pointerType: "touch" });
    vi.advanceTimersByTime(2000);
    expect(isOpen()).toBe(true);
  });

  it("does not close for the release of a touch", () => {
    openByHover();
    leave(link);
    enter(content);
    pointer("pointerdown", content);
    pointer("pointerup", document.body, { pointerType: "touch" });
    vi.advanceTimersByTime(2000);
    expect(isOpen()).toBe(true);
  });

  it("does not schedule a close for a focusout while the pointer is inside", () => {
    openByHover();
    inner.focus();
    const spy = vi.spyOn(window, "setTimeout");
    inner.blur();
    expect(spy).not.toHaveBeenCalled();
  });

  it("returns the focus to the trigger without scrolling", () => {
    openByHover();
    inner.focus();
    const spy = vi.spyOn(link, "focus");
    card.open = false;
    expect(spy).toHaveBeenCalledWith({ preventScroll: true });
  });
});
