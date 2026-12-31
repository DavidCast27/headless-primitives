import { describe, it, test, expect, beforeEach, afterEach } from "vitest";
import "./index.js"; // triggers @customElement decorator registration
import { FocusTrap } from "@headless-primitives/utils";
import type {
  HeadlessDrawer,
  HeadlessDrawerTrigger,
  HeadlessDrawerContent,
  HeadlessDrawerBackdrop,
  HeadlessDrawerClose,
} from "./drawer.js";

/** A press closes a layer in the task after its click. */
const afterClick = () => new Promise((resolve) => setTimeout(resolve));

describe("HpDrawer", () => {
  let drawer: HeadlessDrawer;
  let trigger: HeadlessDrawerTrigger;
  let content: HeadlessDrawerContent;
  let backdrop: HeadlessDrawerBackdrop;

  beforeEach(() => {
    drawer = document.createElement("hp-drawer") as HeadlessDrawer;
    trigger = document.createElement("hp-drawer-trigger") as HeadlessDrawerTrigger;
    content = document.createElement("hp-drawer-content") as HeadlessDrawerContent;
    backdrop = document.createElement("hp-drawer-backdrop") as HeadlessDrawerBackdrop;
    drawer.appendChild(trigger);
    drawer.appendChild(content);
    drawer.appendChild(backdrop);
    document.body.appendChild(drawer);
  });

  afterEach(() => {
    drawer.remove();
  });

  it("sets data-hp-component on drawer", () => {
    expect(drawer.getAttribute("data-hp-component")).toBe("drawer");
  });

  it("initializes trigger as focusable with role button", () => {
    expect(trigger.getAttribute("tabindex")).toBe("0");
    expect(trigger.getAttribute("role")).toBe("button");
  });

  it("initializes content with role dialog, aria-modal and data-state closed", () => {
    expect(content.getAttribute("role")).toBe("dialog");
    expect(content.getAttribute("aria-modal")).toBe("true");
    expect(content.getAttribute("data-state")).toBe("closed");
    expect(content.getAttribute("aria-hidden")).toBe("true");
  });

  it("sets data-hp-overlay-content and data-hp-drawer-content on content", () => {
    expect(content.hasAttribute("data-hp-overlay-content")).toBe(true);
    expect(content.hasAttribute("data-hp-drawer-content")).toBe(true);
  });

  it("sets data-hp-backdrop and data-hp-drawer-backdrop on backdrop", () => {
    expect(backdrop.hasAttribute("data-hp-backdrop")).toBe(true);
    expect(backdrop.hasAttribute("data-hp-drawer-backdrop")).toBe(true);
  });

  it("defaults position to left and sets data-position on content", () => {
    expect(drawer.position).toBe("left");
    expect(content.getAttribute("data-position")).toBe("left");
  });

  it("opens the drawer when trigger is clicked", () => {
    trigger.dispatchEvent(new MouseEvent("click"));
    expect(content.getAttribute("data-state")).toBe("open");
    expect(content.hasAttribute("aria-hidden")).toBe(false);
    expect(backdrop.getAttribute("data-state")).toBe("open");
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
  });

  it("closes the drawer when backdrop is clicked", async () => {
    trigger.dispatchEvent(new MouseEvent("click"));
    backdrop.dispatchEvent(new MouseEvent("click"));
    await afterClick();
    expect(content.getAttribute("data-state")).toBe("closed");
    expect(backdrop.getAttribute("data-state")).toBe("closed");
  });

  it("closes the drawer when Escape is pressed", () => {
    trigger.dispatchEvent(new MouseEvent("click"));
    content.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(content.getAttribute("data-state")).toBe("closed");
  });

  // A click on text focuses the nearest focusable element around it. Without one inside
  // the drawer, the focus goes to the body and Escape does not reach the content.
  it("makes the content focusable while open, so a click on its text keeps the focus inside", () => {
    expect(content.hasAttribute("tabindex")).toBe(false);

    trigger.dispatchEvent(new MouseEvent("click"));
    expect(content.getAttribute("tabindex")).toBe("-1");

    content.focus();
    expect(document.activeElement).toBe(content);
    content.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(content.getAttribute("data-state")).toBe("closed");
    expect(content.hasAttribute("tabindex")).toBe(false);
  });

  it("emits hp-show and hp-hide on each transition", async () => {
    let showCount = 0;
    let hideCount = 0;
    drawer.addEventListener("hp-show", () => showCount++);
    drawer.addEventListener("hp-hide", () => hideCount++);

    trigger.dispatchEvent(new MouseEvent("click"));
    expect(showCount).toBe(1);

    backdrop.dispatchEvent(new MouseEvent("click"));
    await afterClick();
    expect(hideCount).toBe(1);
  });

  it("show()/hide() public API works correctly", () => {
    drawer.show();
    expect(content.getAttribute("data-state")).toBe("open");
    drawer.hide();
    expect(content.getAttribute("data-state")).toBe("closed");
  });

  it("toggle() opens then closes the drawer", () => {
    drawer.toggle();
    expect(content.getAttribute("data-state")).toBe("open");
    drawer.toggle();
    expect(content.getAttribute("data-state")).toBe("closed");
  });

  it("does not emit duplicate events on repeated show() calls", () => {
    let showCount = 0;
    drawer.addEventListener("hp-show", () => showCount++);
    drawer.show();
    drawer.show(); // no-op
    expect(showCount).toBe(1);
  });

  it("does not emit duplicate events on repeated hide() calls", () => {
    let hideCount = 0;
    drawer.addEventListener("hp-hide", () => hideCount++);
    drawer.show();
    drawer.hide();
    drawer.hide(); // no-op
    expect(hideCount).toBe(1);
  });

  it("isOpen reflects internal state", () => {
    expect(drawer.isOpen).toBe(false);
    drawer.show();
    expect(drawer.isOpen).toBe(true);
    drawer.hide();
    expect(drawer.isOpen).toBe(false);
  });

  it("updates data-position on content when position changes", () => {
    drawer.position = "right";
    expect(content.getAttribute("data-position")).toBe("right");
    drawer.position = "top";
    expect(content.getAttribute("data-position")).toBe("top");
    drawer.position = "bottom";
    expect(content.getAttribute("data-position")).toBe("bottom");
  });

  describe("when it closes inside an open dialog", () => {
    let dialogContent: HTMLElement;
    let dialogTrap: FocusTrap;
    const nested = () => document.getElementById("nested") as HeadlessDrawer;

    beforeEach(() => {
      // hp-dialog is not registered here: an open one is a focus trap on its content.
      dialogContent = document.createElement("div");
      dialogContent.innerHTML = `
        <button id="first">First</button>
        <hp-drawer id="nested">
          <hp-drawer-trigger id="nested-trigger">Details</hp-drawer-trigger>
          <hp-drawer-content><button id="inside">Inside</button></hp-drawer-content>
        </hp-drawer>
      `;
      document.body.appendChild(dialogContent);
      dialogTrap = new FocusTrap(dialogContent);
      dialogTrap.activate();
      // In a browser, the click that opens the drawer focuses its trigger.
      document.getElementById("nested-trigger")!.focus();
      nested().show();
    });

    afterEach(() => {
      dialogTrap.deactivate();
      dialogContent.remove();
    });

    it("returns the focus to its trigger", () => {
      nested().hide();

      expect(document.activeElement?.id).toBe("nested-trigger");
    });

    it("moves the focus into the dialog when its trigger was removed", () => {
      document.getElementById("nested-trigger")!.remove();

      nested().hide();

      expect(document.activeElement?.id).toBe("first");
    });

    it("moves the focus into the dialog when its trigger is disabled", () => {
      const nestedTrigger = document.getElementById("nested-trigger")!;
      nestedTrigger.setAttribute("disabled", "");
      // Browsers do not focus a disabled trigger, which has no tabindex, but happy-dom does.
      nestedTrigger.focus = () => {};

      nested().hide();

      expect(document.activeElement?.id).toBe("first");
    });

    it("moves the focus into the dialog when its trigger is disabled as it closes", () => {
      // The trigger reflects the property later: until then it still takes the focus.
      (document.getElementById("nested-trigger") as HeadlessDrawerTrigger).disabled = true;

      nested().hide();

      expect(document.activeElement?.id).toBe("first");
    });

    it("returns the focus to its trigger when it is enabled again before it closes", () => {
      const nestedTrigger = document.getElementById("nested-trigger") as HeadlessDrawerTrigger;
      nestedTrigger.disabled = true;
      nestedTrigger.disabled = false;

      nested().hide();

      expect(document.activeElement?.id).toBe("nested-trigger");
    });

    it("leaves the focus in a drawer that the nested one opened", () => {
      const third = document.createElement("hp-drawer") as HeadlessDrawer;
      third.innerHTML = `<hp-drawer-content><button id="third-button">Third</button></hp-drawer-content>`;
      document.body.appendChild(third);
      third.show();
      document.getElementById("nested-trigger")!.remove();

      nested().hide();
      const focused = document.activeElement?.id;
      third.hide();
      third.remove();

      expect(focused).toBe("third-button");
    });
  });
});

describe("HpDrawer scroll lock and the overflow of body", () => {
  const drawer = (id: string) => document.getElementById(id) as HeadlessDrawer;
  // The style attribute is what the page keeps after the drawer closes.
  const bodyStyle = () => document.body.getAttribute("style");

  beforeEach(() => {
    document.body.innerHTML = `
      <hp-drawer id="outer">
        <hp-drawer-content>
          <hp-drawer id="inner"><hp-drawer-content></hp-drawer-content></hp-drawer>
        </hp-drawer-content>
      </hp-drawer>
      <hp-drawer id="sibling"><hp-drawer-content></hp-drawer-content></hp-drawer>
    `;
    document.body.style.overflow = "clip";
  });

  afterEach(() => {
    document.body.innerHTML = "";
    document.body.removeAttribute("style");
  });

  it("gives body its overflow back when the drawer closes", () => {
    drawer("outer").show();
    expect(bodyStyle()).toBe("overflow: hidden;");
    drawer("outer").hide();
    expect(bodyStyle()).toBe("overflow: clip;");
  });

  it("leaves no inline overflow each time the drawer closes when body had none", () => {
    document.body.removeAttribute("style");
    for (let cycle = 0; cycle < 3; cycle++) {
      drawer("outer").show();
      expect(bodyStyle()).toBe("overflow: hidden;");
      drawer("outer").hide();
      expect(bodyStyle()).toBeNull();
    }
  });

  it.each([
    ["nested drawers close from the inside out", ["outer", "inner"], ["inner", "outer"]],
    ["nested drawers close from the outside in", ["outer", "inner"], ["outer", "inner"]],
    ["the drawer opened first closes first", ["outer", "sibling"], ["outer", "sibling"]],
    ["the drawer opened last closes first", ["outer", "sibling"], ["sibling", "outer"]],
  ])("gives it back when %s", (_, opened, closed) => {
    for (const id of opened) drawer(id).show();
    for (const id of closed) drawer(id).hide();
    expect(bodyStyle()).toBe("overflow: clip;");
  });

  it.each([
    ["the drawer inside it", "outer", "inner"],
    ["the drawer opened last", "outer", "sibling"],
    ["the drawer opened first", "sibling", "outer"],
  ])("keeps the page locked when %s closes", (_, stays, closes) => {
    drawer("outer").show();
    drawer(closes === "inner" ? "inner" : "sibling").show();
    drawer(closes).hide();
    expect(drawer(stays).isOpen).toBe(true);
    expect(bodyStyle()).toBe("overflow: hidden;");
  });

  // hp-dialog and hp-alert-dialog are not registered here: these are their contents
  // while they are open.
  it.each(["hp-dialog-content", "hp-alert-dialog-content"])(
    "keeps the page locked when the drawer closes while a %s is open",
    (tag) => {
      document.body.insertAdjacentHTML("beforeend", `<${tag} data-state="open"></${tag}>`);
      drawer("outer").show();
      drawer("outer").hide();
      expect(bodyStyle()).toBe("overflow: hidden;");
    },
  );

  it("gives body its overflow back when the open drawer is removed", () => {
    drawer("outer").show();
    drawer("outer").remove();
    expect(bodyStyle()).toBe("overflow: clip;");
  });

  it.each([
    ["clip", "overflow: clip;"],
    ["", null],
  ])(
    "releases the lock when a drawer removed while open comes back after another one was used (overflow: '%s')",
    (overflow, style) => {
      document.body.style.overflow = overflow;
      const removed = drawer("outer");
      removed.show();
      removed.remove();
      drawer("sibling").show();
      drawer("sibling").hide();
      document.body.appendChild(removed);
      expect(bodyStyle()).toBe("overflow: hidden;");
      removed.hide();
      expect(bodyStyle()).toBe(style);
    },
  );

  it("releases the lock when a drawer is moved after another one was hidden, and then hidden", () => {
    const moved = drawer("outer");
    moved.show();
    drawer("sibling").show();
    drawer("sibling").hide();
    document.body.appendChild(moved);
    expect(bodyStyle()).toBe("overflow: hidden;");
    moved.hide();
    expect(bodyStyle()).toBe("overflow: clip;");
  });

  it("keeps an overflow that the page sets while the drawer is open", () => {
    drawer("outer").show();
    document.body.style.overflow = "scroll";
    drawer("outer").hide();
    expect(bodyStyle()).toBe("overflow: scroll;");
  });
});

// A query from the document does not find a drawer in a shadow root, and a closed root
// cannot be searched at all: the page stays locked because the open one holds the lock.
describe.each(["open", "closed"] as const)("HpDrawer scroll lock in %s shadow roots", (mode) => {
  const bodyStyle = () => document.body.getAttribute("style");
  const single = `<hp-drawer><hp-drawer-content></hp-drawer-content></hp-drawer>`;
  // The first drawer of the markup, in a new shadow root. A closed root gives no way to it
  // from the document.
  const inShadowRoot = (html = single, parent: Element = document.body) => {
    const host = parent.appendChild(document.createElement("div"));
    const root = host.attachShadow({ mode });
    root.innerHTML = html;
    return root.firstElementChild as HeadlessDrawer;
  };
  const inLightDom = () => {
    document.body.insertAdjacentHTML("beforeend", single);
    return document.body.lastElementChild as HeadlessDrawer;
  };

  beforeEach(() => {
    document.body.style.overflow = "clip";
  });

  afterEach(() => {
    document.body.innerHTML = "";
    document.body.removeAttribute("style");
  });

  const nested = `
    <hp-drawer>
      <hp-drawer-content>
        <hp-drawer><hp-drawer-content></hp-drawer-content></hp-drawer>
      </hp-drawer-content>
    </hp-drawer>
  `;

  it("keeps the page locked when a nested drawer closes, until the outer one closes", () => {
    const outer = inShadowRoot(nested);
    const inner = outer.querySelector<HeadlessDrawer>("hp-drawer")!;
    outer.show();
    inner.show();
    expect(bodyStyle()).toBe("overflow: hidden;");
    inner.hide();
    expect(bodyStyle()).toBe("overflow: hidden;");
    outer.hide();
    expect(bodyStyle()).toBe("overflow: clip;");
  });

  it("unlocks the page when the outer drawer closes while the nested one is open", () => {
    const outer = inShadowRoot(nested);
    outer.show();
    outer.querySelector<HeadlessDrawer>("hp-drawer")!.show();
    outer.hide();
    expect(bodyStyle()).toBe("overflow: clip;");
  });

  it.each([
    ["first", [0, 1]],
    ["last", [1, 0]],
  ])(
    "keeps the page locked when the drawer opened %s closes, with two shadow roots",
    (_, order) => {
      const drawers = [inShadowRoot(), inShadowRoot()];
      for (const each of drawers) each.show();
      drawers[order[0]].hide();
      expect(bodyStyle()).toBe("overflow: hidden;");
      drawers[order[1]].hide();
      expect(bodyStyle()).toBe("overflow: clip;");
    },
  );

  it.each([
    ["the light DOM", [0, 1]],
    ["the shadow root", [1, 0]],
  ])("keeps the page locked when the drawer in %s closes first", (_, order) => {
    const drawers = [inLightDom(), inShadowRoot()];
    for (const each of drawers) each.show();
    drawers[order[0]].hide();
    expect(bodyStyle()).toBe("overflow: hidden;");
    drawers[order[1]].hide();
    expect(bodyStyle()).toBe("overflow: clip;");
  });

  it("keeps the page locked until the last of three closes", () => {
    const drawers = [inShadowRoot(), inLightDom(), inShadowRoot()];
    for (const each of drawers) each.show();
    drawers[2].hide();
    drawers[1].hide();
    expect(bodyStyle()).toBe("overflow: hidden;");
    drawers[0].hide();
    expect(bodyStyle()).toBe("overflow: clip;");
  });

  it("keeps the page locked when another one closes twice, or closes before it opens", () => {
    const [stays, other] = [inShadowRoot(), inShadowRoot()];
    stays.show();
    other.hide();
    expect(bodyStyle()).toBe("overflow: hidden;");
    other.show();
    other.hide();
    other.hide();
    expect(bodyStyle()).toBe("overflow: hidden;");
    stays.hide();
    expect(bodyStyle()).toBe("overflow: clip;");
  });
  // The wrapper pattern: each drawer is in the shadow root of a wrapper element, and the
  // inner wrapper is slotted into the content of the outer drawer. The slotted one cannot
  // find out that the content around it closed, so the one that closes lets it go.
  const slotted = () => {
    const outer = inShadowRoot(
      `<hp-drawer><hp-drawer-content><slot></slot></hp-drawer-content></hp-drawer>`,
    );
    return [outer, inShadowRoot(single, (outer.getRootNode() as ShadowRoot).host)];
  };

  it("unlocks the page when the outer drawer closes with a slotted one still open", () => {
    const [outer, inner] = slotted();
    outer.show();
    inner.show();
    outer.hide();
    expect(bodyStyle()).toBe("overflow: clip;");
    inner.hide();
    expect(bodyStyle()).toBe("overflow: clip;");
  });

  it("closes the slotted drawer with the first Escape, and unlocks the page with the next one", () => {
    const [outer, inner] = slotted();
    outer.show();
    inner.show();
    const state = (root: Element) =>
      root.querySelector("hp-drawer-content")!.getAttribute("data-state");
    const pressEscape = (root: Element) =>
      root
        .querySelector("hp-drawer-content")!
        .dispatchEvent(
          new KeyboardEvent("keydown", { key: "Escape", bubbles: true, composed: true }),
        );
    pressEscape(inner);
    expect([outer, inner].map(state)).toEqual(["open", "closed"]);
    expect(bodyStyle()).toBe("overflow: hidden;");
    pressEscape(outer);
    expect(state(outer)).toBe("closed");
    expect(bodyStyle()).toBe("overflow: clip;");
  });

  it("locks and unlocks the page when the outer drawer opens and closes again with the slotted one still open", () => {
    const [outer, inner] = slotted();
    outer.show();
    inner.show();
    outer.hide();
    outer.show();
    expect(bodyStyle()).toBe("overflow: hidden;");
    outer.hide();
    expect(bodyStyle()).toBe("overflow: clip;");
  });

  it("keeps the page locked when the slotted drawer closes, also after the outer one opened again", () => {
    const [outer, inner] = slotted();
    outer.show();
    inner.show();
    inner.hide();
    expect(bodyStyle()).toBe("overflow: hidden;");

    inner.show();
    outer.hide();
    outer.show();
    inner.hide();
    expect(bodyStyle()).toBe("overflow: hidden;");
    outer.hide();
    expect(bodyStyle()).toBe("overflow: clip;");
  });

  // A wrapper that renders its drawer only while it is open takes it out of its shadow root
  // with the slotted one still open. happy-dom does not know what a slot
  // renders, so the test answers for the browser: nothing in the slotted one is shown.
  it("unlocks the page when the outer drawer is removed and the slotted one is no longer rendered", () => {
    const [outer, inner] = slotted();
    outer.show();
    inner.show();
    for (const each of [inner, ...inner.querySelectorAll("*")]) each.checkVisibility = () => false;
    outer.remove();
    expect(bodyStyle()).toBe("overflow: clip;");
  });

  it("unlocks the page when the host of the open drawer is removed", () => {
    const removed = inShadowRoot();
    removed.show();
    (removed.getRootNode() as ShadowRoot).host.remove();
    expect(bodyStyle()).toBe("overflow: clip;");
  });

  it("keeps the page locked when the host of another open drawer is removed", () => {
    const [stays, removed] = [inShadowRoot(), inShadowRoot()];
    stays.show();
    removed.show();
    (removed.getRootNode() as ShadowRoot).host.remove();
    expect(bodyStyle()).toBe("overflow: hidden;");
    stays.hide();
    expect(bodyStyle()).toBe("overflow: clip;");
  });
});

describe("HpDrawerClose", () => {
  it("closes the drawer when hp-drawer-close is clicked", () => {
    const drawer = document.createElement("hp-drawer") as HeadlessDrawer;
    const trigger = document.createElement("hp-drawer-trigger") as HeadlessDrawerTrigger;
    const content = document.createElement("hp-drawer-content") as HeadlessDrawerContent;
    const closeBtn = document.createElement("hp-drawer-close") as HeadlessDrawerClose;
    content.appendChild(closeBtn);
    drawer.appendChild(trigger);
    drawer.appendChild(content);
    document.body.appendChild(drawer);

    trigger.dispatchEvent(new MouseEvent("click"));
    expect(content.getAttribute("data-state")).toBe("open");

    closeBtn.dispatchEvent(new MouseEvent("click"));
    expect(content.getAttribute("data-state")).toBe("closed");

    drawer.remove();
  });
});

describe("HpDrawer removed or moved while open", () => {
  const drawer = () => document.getElementById("drawer") as HeadlessDrawer;
  const content = () => document.getElementById("content")!;
  const outside = () => document.getElementById("outside")!;

  // A real Tab press reaches the document, where an active focus trap cancels it.
  const isTabTrapped = () => {
    const tab = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
    outside().dispatchEvent(tab);
    return tab.defaultPrevented;
  };

  const isPageLocked = () => document.body.style.overflow === "hidden";

  const move = (element: HTMLElement) => {
    document.getElementById("target")!.appendChild(element);
  };

  beforeEach(() => {
    document.body.innerHTML = `
      <button id="outside">Outside</button>
      <div id="target"></div>
      <hp-drawer id="drawer">
        <hp-drawer-trigger>Open</hp-drawer-trigger>
        <hp-drawer-backdrop id="backdrop"></hp-drawer-backdrop>
        <hp-drawer-content id="content"><button>OK</button></hp-drawer-content>
      </hp-drawer>
    `;
  });

  afterEach(() => {
    document.body.innerHTML = "";
    document.body.style.overflow = "";
  });

  it("releases the focus trap when it is removed", () => {
    const removedContent = content();
    drawer().show();
    drawer().remove();
    expect(removedContent.hasAttribute("data-hp-focus-trap")).toBe(false);
    expect(isTabTrapped()).toBe(false);
  });

  it("gives the focus back to the element that had it when it is removed", () => {
    outside().focus();
    drawer().show();
    drawer().remove();
    expect(document.activeElement).toBe(outside());
  });

  it("unlocks the page when it is removed", () => {
    drawer().show();
    drawer().remove();
    expect(isPageLocked()).toBe(false);
  });

  it("keeps the page locked when it is removed while another drawer is open", () => {
    document.body.insertAdjacentHTML(
      "beforeend",
      `<hp-drawer id="other"><hp-drawer-content></hp-drawer-content></hp-drawer>`,
    );
    (document.getElementById("other") as HeadlessDrawer).show();
    drawer().show();
    drawer().remove();
    expect(isPageLocked()).toBe(true);
  });

  // hp-dialog and hp-alert-dialog are not registered here: these are their contents
  // while they are open.
  it.each(["hp-dialog-content", "hp-alert-dialog-content"])(
    "keeps the page locked when it is removed while a %s is open",
    (tag) => {
      document.body.insertAdjacentHTML("beforeend", `<${tag} data-state="open"></${tag}>`);
      drawer().show();
      drawer().remove();
      expect(isPageLocked()).toBe(true);
    },
  );

  it("changes nothing on the page when it is removed while closed", () => {
    drawer().show();
    drawer().hide();
    // Something else locks the page and has the focus.
    document.body.style.overflow = "hidden";
    outside().focus();
    drawer().remove();
    expect(isPageLocked()).toBe(true);
    expect(document.activeElement).toBe(outside());
  });

  it("stays open, trapped and locked when it is moved", () => {
    drawer().show();
    move(drawer());
    expect(content().getAttribute("data-state")).toBe("open");
    expect(content().hasAttribute("aria-hidden")).toBe(false);
    expect(document.getElementById("backdrop")!.getAttribute("data-state")).toBe("open");
    expect(content().hasAttribute("data-hp-focus-trap")).toBe(true);
    expect(isTabTrapped()).toBe(true);
    expect(isPageLocked()).toBe(true);
  });

  it("closes after it was moved, and leaves no focus trap and no lock", () => {
    drawer().show();
    move(drawer());
    content().dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(content().getAttribute("data-state")).toBe("closed");
    expect(content().hasAttribute("data-hp-focus-trap")).toBe(false);
    expect(isTabTrapped()).toBe(false);
    expect(isPageLocked()).toBe(false);
  });
});

describe("HpDrawer moved or cloned", () => {
  const MARKUP = `
    <hp-drawer>
      <hp-drawer-trigger>Open</hp-drawer-trigger>
      <hp-drawer-backdrop></hp-drawer-backdrop>
      <hp-drawer-content>
        <hp-drawer-title>Title</hp-drawer-title>
        <hp-drawer-description id="mine">Description</hp-drawer-description>
        <button>OK</button>
      </hp-drawer-content>
    </hp-drawer>
  `;

  const drawer = () => document.querySelector("hp-drawer") as HeadlessDrawer;
  const part = (root: Element, name: string) =>
    root.querySelector<HTMLElement>(`hp-drawer-${name}`)!;
  const isOpen = (root: Element) => part(root, "content").getAttribute("data-state") === "open";
  const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
  const pressEscape = (root: Element) =>
    part(root, "content").dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
    );

  // How many times `root` emitted each event.
  const record = (root: Element) => {
    const counts = { show: 0, hide: 0 };
    root.addEventListener("hp-show", (event) => event.target === root && counts.show++);
    root.addEventListener("hp-hide", (event) => event.target === root && counts.hide++);
    return counts;
  };

  // A real Tab press reaches the document, where an active focus trap cancels it.
  const isTabTrapped = () => {
    const tab = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
    document.getElementById("outside")!.dispatchEvent(tab);
    return tab.defaultPrevented;
  };

  const move = (element: HTMLElement, target = document.getElementById("target")!) => {
    target.appendChild(element);
  };

  // While the first trigger of a root connects, happy-dom still answers querySelectorAll()
  // on the root from its cache, without that trigger. A browser has no such cache. Any
  // change to the root empties it.
  const emptyQueryCache = (root: HTMLElement) => root.append("");

  const clone = async (original: HTMLElement) => {
    const copy = original.cloneNode(true) as HeadlessDrawer;
    original.after(copy);
    await frame();
    return copy;
  };

  // happy-dom connects the drawer before its children exist, so the trigger and the
  // backdrop are bound in the next frame. A browser has them bound by then too.
  beforeEach(async () => {
    document.body.innerHTML = `
      <button id="outside">Outside</button>
      <div id="target"></div>
      ${MARKUP}
    `;
    await frame();
  });

  afterEach(() => {
    document.body.innerHTML = "";
    document.body.style.overflow = "";
  });

  it.each([
    ["moved in the document", () => move(drawer())],
    ["moved twice", () => (move(drawer()), move(drawer(), document.body))],
    [
      "removed and inserted again later",
      async () => {
        const removed = drawer();
        removed.remove();
        await frame();
        document.getElementById("target")!.appendChild(removed);
        await frame();
      },
    ],
  ])("opens from its trigger and closes from its backdrop after it was %s", async (_, change) => {
    const counts = record(drawer());
    await change();

    part(drawer(), "trigger").click();
    expect(isOpen(drawer())).toBe(true);
    expect(isTabTrapped()).toBe(true);

    part(drawer(), "backdrop").click();
    await afterClick();
    expect(isOpen(drawer())).toBe(false);
    expect(isTabTrapped()).toBe(false);
    expect(counts).toEqual({ show: 1, hide: 1 });
  });

  it("opens from the keyboard and closes with Escape after it was moved", () => {
    const counts = record(drawer());
    move(drawer());

    part(drawer(), "trigger").dispatchEvent(
      new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }),
    );
    expect(isOpen(drawer())).toBe(true);

    pressEscape(drawer());
    expect(isOpen(drawer())).toBe(false);
    expect(counts).toEqual({ show: 1, hide: 1 });
  });

  it("closes from its backdrop and opens again from its trigger after it was moved while open", async () => {
    const counts = record(drawer());
    part(drawer(), "trigger").click();
    move(drawer());

    part(drawer(), "backdrop").click();
    await afterClick();
    expect(isOpen(drawer())).toBe(false);
    expect(part(drawer(), "backdrop").getAttribute("data-state")).toBe("closed");
    expect(isTabTrapped()).toBe(false);

    part(drawer(), "trigger").click();
    expect(isOpen(drawer())).toBe(true);
    expect(counts).toEqual({ show: 2, hide: 1 });
  });

  it("opens the copy and not the original from the trigger of a copy", async () => {
    const original = drawer();
    const copy = await clone(original);
    const counts = { original: record(original), copy: record(copy) };

    part(copy, "trigger").click();
    expect(isOpen(copy)).toBe(true);
    expect(isOpen(original)).toBe(false);
    expect(part(copy, "backdrop").getAttribute("data-state")).toBe("open");
    expect(part(original, "backdrop").getAttribute("data-state")).toBe("closed");

    part(copy, "backdrop").click();
    await afterClick();
    expect(isOpen(copy)).toBe(false);

    part(original, "trigger").click();
    expect(isOpen(original)).toBe(true);
    expect(isOpen(copy)).toBe(false);

    pressEscape(original);
    expect(counts).toEqual({ original: { show: 1, hide: 1 }, copy: { show: 1, hide: 1 } });
    expect(isTabTrapped()).toBe(false);
  });

  it("closes a copy with Escape", async () => {
    const copy = await clone(drawer());
    copy.show();
    pressEscape(copy);
    expect(isOpen(copy)).toBe(false);
  });

  it("gives a copy its own generated ids and keeps the ids of the consumer", async () => {
    const original = drawer();
    const copy = await clone(original);
    const ids = (root: Element) => [...root.querySelectorAll("[id]")].map((element) => element.id);

    expect(ids(copy).length).toBe(ids(original).length);
    expect(ids(copy).filter((id) => ids(original).includes(id))).toEqual(["mine"]);

    const content = part(copy, "content");
    expect(content.getAttribute("aria-labelledby")).toBe(part(copy, "title").id);
    expect(document.getElementById(content.getAttribute("aria-labelledby")!)).toBe(
      part(copy, "title"),
    );

    copy.show();
    expect(part(copy, "trigger").getAttribute("aria-controls")).toBe(content.id);
    expect(document.getElementById(content.id)).toBe(content);
  });

  it("keeps its ids when it is moved", () => {
    const ids = () => [...drawer().querySelectorAll("[id]")].map((element) => element.id);
    const before = ids();
    move(drawer());
    expect(ids()).toEqual(before);
  });

  it("starts a copy of an open drawer closed", async () => {
    const original = drawer();
    original.show();
    const copy = await clone(original);

    expect(isOpen(copy)).toBe(false);
    expect(copy.isOpen).toBe(false);
    expect(part(copy, "content").getAttribute("aria-hidden")).toBe("true");
    expect(part(copy, "backdrop").getAttribute("data-state")).toBe("closed");
    expect(part(copy, "trigger").getAttribute("aria-expanded")).toBe("false");
    expect(part(copy, "trigger").hasAttribute("aria-controls")).toBe(false);
    expect(isOpen(original)).toBe(true);
    expect(part(original, "backdrop").getAttribute("data-state")).toBe("open");

    part(copy, "trigger").click();
    expect(isOpen(copy)).toBe(true);
    expect(part(copy, "trigger").getAttribute("aria-controls")).toBe(part(copy, "content").id);

    part(copy, "backdrop").click();
    await afterClick();
    expect(isOpen(copy)).toBe(false);
    expect(isOpen(original)).toBe(true);

    original.hide();
    expect(isTabTrapped()).toBe(false);
    expect(document.body.style.overflow).toBe("");
  });

  it("keeps the aria-controls that the author gave a trigger that is not expanded", () => {
    // Built and then connected, so the trigger has its attributes when it is bound,
    // as in a browser.
    const root = document.createElement("hp-drawer");
    const trigger = document.createElement("hp-drawer-trigger");
    const content = document.createElement("hp-drawer-content");
    trigger.setAttribute("aria-expanded", "false");
    trigger.setAttribute("aria-controls", "mine");
    content.id = "mine";
    root.append(trigger, content);
    document.body.append(root);

    expect(trigger.getAttribute("aria-controls")).toBe("mine");
    expect(trigger.getAttribute("aria-expanded")).toBe("false");

    move(root);
    expect(trigger.getAttribute("aria-controls")).toBe("mine");
  });

  it("opens from a trigger that was moved inside it", () => {
    const counts = record(drawer());
    move(part(drawer(), "trigger"), drawer());

    part(drawer(), "trigger").click();
    expect(isOpen(drawer())).toBe(true);
    expect(counts.show).toBe(1);
  });

  it("is not opened by a trigger that left it", () => {
    const trigger = part(drawer(), "trigger");
    move(trigger);

    trigger.click();
    expect(isOpen(drawer())).toBe(false);
  });

  it("is not opened by a trigger that left it while it was out of the document", () => {
    const original = drawer();
    const trigger = part(original, "trigger");
    original.remove();
    trigger.remove();
    document.body.append(trigger, original);

    trigger.click();
    expect(isOpen(original)).toBe(false);
  });

  it("opens only the drawer that its trigger was moved to", () => {
    const first = drawer();
    document.body.insertAdjacentHTML(
      "beforeend",
      `<hp-drawer id="second"><hp-drawer-content></hp-drawer-content></hp-drawer>`,
    );
    const second = document.getElementById("second") as HeadlessDrawer;
    const trigger = part(first, "trigger");
    emptyQueryCache(second);
    move(trigger, second);

    trigger.click();
    expect(isOpen(second)).toBe(true);
    expect(isOpen(first)).toBe(false);
    expect(trigger.getAttribute("aria-controls")).toBe(part(second, "content").id);
  });

  it("opens from a trigger that replaces the first one", () => {
    part(drawer(), "trigger").remove();
    const trigger = document.createElement("hp-drawer-trigger");
    drawer().prepend(trigger);

    trigger.click();
    expect(isOpen(drawer())).toBe(true);
  });

  it("opens from a trigger that arrives after the drawer", async () => {
    document.body.innerHTML = `<hp-drawer><hp-drawer-content></hp-drawer-content></hp-drawer>`;
    await frame();
    const trigger = document.createElement("hp-drawer-trigger");
    emptyQueryCache(drawer());
    drawer().prepend(trigger);

    trigger.click();
    expect(isOpen(drawer())).toBe(true);
  });
});

describe("HpDrawerTrigger disabled", () => {
  it("disabled adds aria-disabled and removes tabindex", () => {
    const trigger = document.createElement("hp-drawer-trigger") as HeadlessDrawerTrigger;
    document.body.appendChild(trigger);

    trigger.setAttribute("disabled", "");
    expect(trigger.getAttribute("aria-disabled")).toBe("true");
    expect(trigger.hasAttribute("tabindex")).toBe(false);

    trigger.removeAttribute("disabled");
    expect(trigger.getAttribute("tabindex")).toBe("0");
    expect(trigger.hasAttribute("aria-disabled")).toBe(false);

    trigger.remove();
  });
});

describe("HpDrawer with a drawer nested in its content", () => {
  const drawer = (id: string) => document.getElementById(id) as HeadlessDrawer;
  const state = (id: string) => document.getElementById(id)!.getAttribute("data-state");

  // Each backdrop and trigger comes after the content, so the ones of the nested drawer
  // are the first in the markup.
  beforeEach(() => {
    const markup = (id: string, inside = "") => `
      <hp-drawer id="${id}">
        <hp-drawer-content id="${id}-content">${inside}</hp-drawer-content>
        <hp-drawer-backdrop id="${id}-backdrop"></hp-drawer-backdrop>
        <hp-drawer-trigger id="${id}-trigger">Open</hp-drawer-trigger>
      </hp-drawer>`;
    document.body.innerHTML = markup("outer", markup("inner"));
    // The drawers find their parts when they connect and again in the next frame, which
    // is the one that counts here: their children are not there yet when they connect.
    return new Promise(requestAnimationFrame);
  });

  afterEach(() => {
    document.body.innerHTML = "";
  });

  // hp-dialog and hp-alert-dialog are not registered here: this is one of them, open in
  // the content of the outer drawer, with the method that closes it.
  function openInOuter(tag: string) {
    const calls: string[] = [];
    const overlay = document.createElement(tag);
    overlay.innerHTML = `<${tag}-content data-state="open"></${tag}-content>`;
    Object.assign(overlay, { close: () => calls.push("close") });
    document.getElementById("outer-content")!.appendChild(overlay);
    return calls;
  }

  it("opens its own content and backdrop from its own trigger", () => {
    document.getElementById("outer-trigger")!.click();
    expect(state("outer-content")).toBe("open");
    expect(state("outer-backdrop")).toBe("open");
    expect(document.getElementById("outer-trigger")!.getAttribute("aria-expanded")).toBe("true");
    expect(state("inner-content")).toBe("closed");
    expect(state("inner-backdrop")).toBe("closed");
  });

  it("leaves the trigger of the nested drawer to the nested drawer", () => {
    drawer("outer").show();
    document.getElementById("inner-trigger")!.click();
    expect(state("inner-content")).toBe("open");
    expect(state("inner-backdrop")).toBe("open");
    expect(state("outer-content")).toBe("open");
  });

  it("hides from its own backdrop", async () => {
    drawer("outer").show();
    document.getElementById("outer-backdrop")!.click();
    await afterClick();
    expect(state("outer-content")).toBe("closed");
    expect(state("outer-backdrop")).toBe("closed");
  });

  // The backdrop of a nested overlay is only as big as the content around it, so a click
  // outside both contents lands on the backdrop of the outer drawer.
  it("closes a dialog open inside it on a click on its backdrop, and stays open", async () => {
    drawer("outer").show();
    const calls = openInOuter("hp-dialog");
    document.getElementById("outer-backdrop")!.click();
    await afterClick();
    expect(calls).toEqual(["close"]);
    expect(state("outer-content")).toBe("open");
  });

  it("closes nothing on a click on its backdrop while an alert dialog is open inside it", async () => {
    drawer("outer").show();
    const calls = openInOuter("hp-alert-dialog");
    document.getElementById("outer-backdrop")!.click();
    await afterClick();
    expect(calls).toEqual([]);
    expect(state("outer-content")).toBe("open");
  });

  it("hides only the drawer open inside it on a click on its backdrop", async () => {
    drawer("outer").show();
    drawer("inner").show();
    document.getElementById("outer-backdrop")!.click();
    await afterClick();
    expect(state("inner-content")).toBe("closed");
    expect(document.getElementById("inner-content")!.hasAttribute("data-hp-focus-trap")).toBe(
      false,
    );
    expect(state("outer-content")).toBe("open");
  });

  const pressEscape = (id: string) =>
    document
      .getElementById(id)!
      .dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
      );

  it("closes one drawer per Escape", () => {
    drawer("outer").show();
    drawer("inner").show();
    pressEscape("inner-content");
    expect(state("inner-content")).toBe("closed");
    expect(state("outer-content")).toBe("open");
    pressEscape("inner-trigger");
    expect(state("outer-content")).toBe("closed");
  });

  it("ignores an Escape that a component in its content cancelled", () => {
    drawer("outer").show();
    const nested = document.createElement("div");
    nested.id = "nested";
    nested.addEventListener("keydown", (event) => event.preventDefault());
    document.getElementById("outer-content")!.appendChild(nested);
    pressEscape("nested");
    expect(state("outer-content")).toBe("open");
  });

  const requestHide = (target: Element) =>
    target.dispatchEvent(new CustomEvent("hp-hide", { bubbles: true, composed: true }));

  it.each([
    ["the nested drawer", "inner", "open"],
    ["an element in the nested drawer", "inner-content", "open"],
    ["the outer drawer", "outer", "closed"],
    ["an element in the outer drawer", "outer-content", "closed"],
  ])("hides the drawer that an hp-hide dispatched on %s belongs to", (_, target, outer) => {
    drawer("outer").show();
    drawer("inner").show();
    requestHide(document.getElementById(target)!);
    expect(state("inner-content")).toBe("closed");
    expect(state("outer-content")).toBe(outer);
  });

  // An app that brings two copies of the package registers the second one with a tag of its own.
  it("stays open when a drawer with another tag hides inside it", () => {
    drawer("outer").show();
    const copy = document.createElement("copy-drawer");
    copy.setAttribute("data-hp-component", "drawer");
    document.getElementById("outer-content")!.appendChild(copy);
    requestHide(copy);
    expect(state("outer-content")).toBe("open");
  });

  it.each(["inner", "outer"])("hides only the %s drawer from its own close button", (id) => {
    drawer("outer").show();
    if (id === "inner") drawer("inner").show();
    const button = document.createElement("hp-drawer-close");
    document.getElementById(`${id}-content`)!.appendChild(button);
    button.click();
    expect(state(`${id}-content`)).toBe("closed");
    expect(state("outer-content")).toBe(id === "inner" ? "open" : "closed");
  });

  it.each(["open", "closed"] as const)(
    "hides from a close button in the %s shadow root of a wrapper",
    (mode) => {
      drawer("outer").show();
      drawer("inner").show();
      const wrapper = document.createElement("div");
      document.getElementById("inner-content")!.appendChild(wrapper);
      const button = document.createElement("hp-drawer-close");
      wrapper.attachShadow({ mode }).appendChild(button);
      button.click();
      expect(state("inner-content")).toBe("closed");
      expect(state("outer-content")).toBe("open");
    },
  );

  it("hides the drawer open inside it first when it hides, and emits one hp-hide each", () => {
    drawer("outer").show();
    drawer("inner").show();
    const hidden: string[] = [];
    drawer("outer").addEventListener("hp-hide", (event) =>
      hidden.push((event.target as Element).id),
    );

    drawer("outer").hide();
    expect(hidden).toEqual(["inner", "outer"]);
    expect(state("inner-content")).toBe("closed");
    expect(state("outer-content")).toBe("closed");
    expect(document.querySelector("[data-hp-focus-trap]")).toBeNull();
  });

  it("closes a dialog and an alert dialog open inside it when it hides", () => {
    drawer("outer").show();
    const dialog = openInOuter("hp-dialog");
    const alertDialog = openInOuter("hp-alert-dialog");

    drawer("outer").hide();
    expect(dialog).toEqual(["close"]);
    expect(alertDialog).toEqual(["close"]);
  });
});

describe("HpDrawerContent", () => {
  it("auto-assigns an id if none is provided", () => {
    const content = document.createElement("hp-drawer-content") as HeadlessDrawerContent;
    document.body.appendChild(content);
    expect(content.id).toMatch(/^hp-drawer-content-/);
    content.remove();
  });

  it("preserves a pre-existing id", () => {
    const content = document.createElement("hp-drawer-content") as HeadlessDrawerContent;
    content.id = "my-drawer";
    document.body.appendChild(content);
    expect(content.id).toBe("my-drawer");
    content.remove();
  });

  test("drawer content has aria-labelledby pointing to title id", () => {
    document.body.innerHTML = `
      <hp-drawer>
        <hp-drawer-trigger>Open</hp-drawer-trigger>
        <hp-drawer-content>
          <hp-drawer-title>Hello</hp-drawer-title>
          <hp-drawer-description>World</hp-drawer-description>
        </hp-drawer-content>
      </hp-drawer>
    `;
    return new Promise<void>((resolve) => {
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          const content = document.querySelector("hp-drawer-content") as HTMLElement;
          const title = document.querySelector("hp-drawer-title") as HTMLElement;
          const description = document.querySelector("hp-drawer-description") as HTMLElement;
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

describe("HpDrawer hide events", () => {
  let drawer: HeadlessDrawer;
  let content: HTMLElement;
  let close: HTMLElement;
  let onDrawer: Event[];
  let onClose: Event[];
  let onDocument: Event[];

  const record = (list: Event[]) => (event: Event) => list.push(event);
  const recordOnDocument = (event: Event) => onDocument.push(event);

  // A real key press bubbles and can be cancelled.
  const press = (key: string, target: HTMLElement = close) =>
    target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));

  const state = () => content.getAttribute("data-state");

  // One hp-hide, from the drawer, for its listeners and for the ones up the tree.
  const expectOneHide = () => {
    expect(state()).toBe("closed");
    expect(onDrawer.map((event) => event.target)).toEqual([drawer]);
    expect(onDocument.map((event) => event.target)).toEqual([drawer]);
  };

  const expectOpen = () => {
    expect(state()).toBe("open");
    expect(onDrawer).toEqual([]);
    expect(onDocument).toEqual([]);
  };

  beforeEach(() => {
    document.body.innerHTML = `
      <hp-drawer id="drawer">
        <hp-drawer-trigger>Open</hp-drawer-trigger>
        <hp-drawer-backdrop id="backdrop"></hp-drawer-backdrop>
        <hp-drawer-content id="content">
          <hp-drawer-close id="close"><span id="icon">x</span></hp-drawer-close>
        </hp-drawer-content>
      </hp-drawer>
    `;
    drawer = document.getElementById("drawer") as HeadlessDrawer;
    content = document.getElementById("content")!;
    close = document.getElementById("close")!;
    onDrawer = [];
    onClose = [];
    onDocument = [];
    drawer.addEventListener("hp-hide", record(onDrawer));
    close.addEventListener("hp-hide", record(onClose));
    document.addEventListener("hp-hide", recordOnDocument);
    drawer.show();
  });

  afterEach(() => {
    document.removeEventListener("hp-hide", recordOnDocument);
    document.body.innerHTML = "";
  });

  it("emits hp-hide once when the close button is clicked", () => {
    close.click();
    expectOneHide();
  });

  it("emits hp-hide once when the click is on a child of the close button", () => {
    document.getElementById("icon")!.click();
    expectOneHide();
  });

  it.each(["Enter", " "])("emits hp-hide once when %j is pressed on the close button", (key) => {
    press(key);
    expectOneHide();
  });

  it("emits hp-hide once when Escape is pressed", () => {
    press("Escape");
    expectOneHide();
  });

  it("emits hp-hide once when the backdrop is clicked", async () => {
    document.getElementById("backdrop")!.click();
    await afterClick();
    expectOneHide();
  });

  it("emits hp-hide once when hide() is called", () => {
    drawer.hide();
    expectOneHide();
  });

  it("emits no hp-hide from the close button", () => {
    close.click();
    press("Enter");
    expect(onClose).toEqual([]);
  });

  it("stays open on a click or a key press in the content that is not on the close button", () => {
    content.click();
    press("Enter", content);
    expectOpen();
  });

  it("closes from a close button in a closed shadow root", () => {
    const wrapper = document.createElement("div");
    const inner = document.createElement("hp-drawer-close");
    wrapper.attachShadow({ mode: "closed" }).appendChild(inner);
    content.appendChild(wrapper);

    inner.click();
    expectOneHide();
  });

  // Only the listener of the close button closes: the drawer does not react to the
  // click on its own. So a click stopped before that listener runs does not close, and
  // one stopped after it does.
  describe("when the click is stopped", () => {
    const stop = (event: Event) => event.stopPropagation();

    it("stays open when a listener of the close button stops the ones after it", () => {
      // Listeners run in the order they were added: this one goes first.
      const button = document.createElement("hp-drawer-close");
      button.addEventListener("click", (event) => event.stopImmediatePropagation());
      content.appendChild(button);

      button.click();
      expectOpen();
    });

    it("stays open when the content stops it on its way to the close button", () => {
      content.addEventListener("click", stop, true);
      close.click();
      expectOpen();
    });

    it("closes when the close button stops it from bubbling", () => {
      close.addEventListener("click", stop);
      close.click();
      expectOneHide();
    });

    it("closes when the content stops it from bubbling", () => {
      content.addEventListener("click", stop);
      close.click();
      expectOneHide();
    });

    it.each(["Enter", " "])("closes on %j: the keys do not go through a click", (key) => {
      const clicks: Event[] = [];
      close.addEventListener("click", record(clicks));
      content.addEventListener("click", stop, true);

      press(key);
      expectOneHide();
      expect(clicks).toEqual([]);
    });
  });

  describe("when an hp-hide listener opens the drawer again", () => {
    beforeEach(() => {
      drawer.addEventListener("hp-hide", () => drawer.show());
    });

    it("closes once on a click on the close button", () => {
      close.click();
      expect(onDrawer).toHaveLength(1);
      expect(state()).toBe("open");
    });

    it("closes once on Enter on the close button", () => {
      press("Enter");
      expect(onDrawer).toHaveLength(1);
      expect(state()).toBe("open");
    });
  });
});
