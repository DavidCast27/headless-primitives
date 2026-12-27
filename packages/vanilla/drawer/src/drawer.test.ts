import { describe, it, test, expect, beforeEach, afterEach } from "vitest";
import "./index.js"; // triggers @customElement decorator registration
import type {
  HeadlessDrawer,
  HeadlessDrawerTrigger,
  HeadlessDrawerContent,
  HeadlessDrawerBackdrop,
  HeadlessDrawerClose,
} from "./drawer.js";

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

  it("closes the drawer when backdrop is clicked", () => {
    trigger.dispatchEvent(new MouseEvent("click"));
    backdrop.dispatchEvent(new MouseEvent("click"));
    expect(content.getAttribute("data-state")).toBe("closed");
    expect(backdrop.getAttribute("data-state")).toBe("closed");
  });

  it("closes the drawer when Escape is pressed", () => {
    trigger.dispatchEvent(new MouseEvent("click"));
    content.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(content.getAttribute("data-state")).toBe("closed");
  });

  it("emits hp-show and hp-hide on each transition", () => {
    let showCount = 0;
    let hideCount = 0;
    drawer.addEventListener("hp-show", () => showCount++);
    drawer.addEventListener("hp-hide", () => hideCount++);

    trigger.dispatchEvent(new MouseEvent("click"));
    expect(showCount).toBe(1);

    backdrop.dispatchEvent(new MouseEvent("click"));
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

  it("emits hp-hide once when the backdrop is clicked", () => {
    document.getElementById("backdrop")!.click();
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
  // one stopped after it does. happy-dom 14 delivers a click to its target even when an
  // ancestor stops it in the capture phase, so that case is checked in a browser.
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
