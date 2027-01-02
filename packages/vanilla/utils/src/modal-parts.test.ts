import { afterEach, describe, expect, it, vi } from "vitest";
import "../../alert-dialog/src/index.js";
import "../../dialog/src/index.js";
import "../../drawer/src/index.js";
import { Layer } from "./layer.js";

// How hp-dialog, hp-alert-dialog and hp-drawer find their parts: late, replaced, moved or nested.

type Modal = HTMLElement & { open?(): void; show?(): void; close?(): void; hide?(): void };

const kinds = [
  { kind: "dialog", openEvent: "hp-open", closeEvent: "hp-close" },
  { kind: "alert-dialog", openEvent: "hp-open", closeEvent: "hp-close" },
  { kind: "drawer", openEvent: "hp-show", closeEvent: "hp-hide" },
];

const byId = (id: string) => document.getElementById(id) as Modal;
const open = (modal: Modal) => (modal.open ?? modal.show)!.call(modal);
const close = (modal: Modal) => (modal.close ?? modal.hide)!.call(modal);
const isPageLocked = () => document.body.style.overflow === "hidden";
const microtask = () => Promise.resolve();
const frame = () => new Promise(requestAnimationFrame);

/** The events of `types` that `target` sends from now on, and nothing inside it. */
function record(target: HTMLElement, ...types: string[]) {
  const events: string[] = [];
  for (const type of types) {
    target.addEventListener(type, (event) => event.target === target && events.push(type));
  }
  return events;
}

/** Until something writes on it, happy-dom can answer with what the root had before. */
function addLate(root: HTMLElement, ...parts: HTMLElement[]) {
  root.append("");
  root.append(...parts);
}

function pressTab() {
  const tab = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
  (document.activeElement ?? document.body).dispatchEvent(tab);
}

afterEach(() => {
  document.body.innerHTML = "";
  document.body.removeAttribute("style");
});

describe.each(kinds)("hp-$kind", ({ kind, openEvent, closeEvent }) => {
  function create(name: string, id = "", inside = "") {
    const part = document.createElement(`hp-${kind}-${name}`);
    if (id) part.id = id;
    part.innerHTML = inside;
    return part;
  }

  const panel = (id = "panel", inside = `<button id="${id}-button">OK</button>`) =>
    create("content", id, inside);

  /** A root in the page with `parts`, some frames after it connected. */
  async function mount(...parts: HTMLElement[]) {
    const root = document.createElement(`hp-${kind}`) as Modal;
    root.append(...parts);
    document.body.append(root);
    await frame();
    return root;
  }

  const expectState = (part: HTMLElement, state: "open" | "closed") => {
    expect(part.getAttribute("data-state")).toBe(state);
    expect(part.getAttribute("aria-hidden")).toBe(state === "open" ? null : "true");
  };

  it("prepares a panel that arrives after it, at once", async () => {
    const root = await mount();
    const content = panel();
    addLate(root, content);
    expect(content.getAttribute("role")).toBe(kind === "alert-dialog" ? "alertdialog" : "dialog");
    expect(content.getAttribute("aria-modal")).toBe("true");
    expect(content.hasAttribute("data-hp-overlay-content")).toBe(true);
    expectState(content, "closed");
  });

  it("says from the start that its trigger is not expanded", async () => {
    const trigger = create("trigger");
    await mount(trigger, panel());
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
  });

  it("names the panel with a title and a description that arrive late, until they leave", async () => {
    const content = panel();
    await mount(content);
    const [title, description] = [create("title"), create("description", "mine")];
    content.append(title, description);
    await microtask();
    expect(title.id).toBeTruthy();
    expect(content.getAttribute("aria-labelledby")).toBe(title.id);
    expect(content.getAttribute("aria-describedby")).toBe("mine");
    title.remove();
    description.remove();
    expect(content.hasAttribute("aria-labelledby")).toBe(false);
    expect(content.hasAttribute("aria-describedby")).toBe(false);
  });

  it("keeps the names that the author gave to a panel with no title", async () => {
    const content = panel();
    content.setAttribute("aria-labelledby", "heading");
    content.setAttribute("aria-describedby", "text");
    const root = await mount(content);
    open(root);
    close(root);
    expect(content.getAttribute("aria-labelledby")).toBe("heading");
    expect(content.getAttribute("aria-describedby")).toBe("text");
  });

  it("does not take the title of one inside it", async () => {
    const inner = document.createElement(`hp-${kind}`);
    inner.append(create("content", "inner", create("title", "inner-title").outerHTML));
    const content = panel();
    content.append(inner);
    await mount(content);
    expect(content.hasAttribute("aria-labelledby")).toBe(false);
    expect(byId("inner").getAttribute("aria-labelledby")).toBe("inner-title");
  });

  it("opens a panel that arrives when it is already open, and gives it the focus", async () => {
    const trigger = create("trigger", "trigger");
    const root = await mount(trigger);
    const events = record(root, openEvent, closeEvent);
    trigger.focus();
    trigger.click();
    const content = panel();
    addLate(root, content);
    expectState(content, "open");
    expect(trigger.getAttribute("aria-controls")).toBe("panel");
    await microtask();
    expect(document.activeElement?.id).toBe("panel-button");
    close(root);
    expectState(content, "closed");
    expect(document.activeElement).toBe(trigger);
    expect(events).toEqual([openEvent, closeEvent]);
    expect(isPageLocked()).toBe(false);
  });

  it("opens the panel that replaces another while it is open", async () => {
    const trigger = create("trigger", "trigger");
    const old = panel("old");
    const root = await mount(trigger, old);
    trigger.focus();
    open(root);
    const events = record(root, openEvent, closeEvent);
    const content = panel();
    old.replaceWith(content);
    await microtask();
    expectState(content, "open");
    expectState(old, "closed");
    expect(content.hasAttribute("data-hp-focus-trap")).toBe(true);
    expect(old.hasAttribute("data-hp-focus-trap")).toBe(false);
    expect(document.activeElement?.id).toBe("panel-button");
    expect(trigger.getAttribute("aria-controls")).toBe("panel");
    expect(events).toEqual([]);
    close(root);
    expect(document.activeElement).toBe(trigger);
    expect(content.hasAttribute("data-hp-focus-trap")).toBe(false);
  });

  describe("with another modal open over it", () => {
    /** Opens one and then another over it, with the focus on the second button of that one. */
    async function mountUnder(...parts: HTMLElement[]) {
      const below = await mount(create("trigger", "trigger"), ...parts);
      const buttons = `<button id="first"></button><button id="second"></button>`;
      const over = await mount(panel("over", buttons));
      byId("trigger").focus();
      open(below);
      open(over);
      byId("second").focus();
      const focused = record(byId("first"), "focus");
      return { below, over, focused };
    }

    /** Checks that the keyboard and the focus stay in the one on top, and then go to this one. */
    async function expectUnder({ over, focused }: Awaited<ReturnType<typeof mountUnder>>) {
      await microtask();
      expectState(byId("panel"), "open");
      expect(document.activeElement?.id).toBe("second");
      expect(focused).toEqual([]);
      // A focus that leaves comes back to the one on top.
      const outside = document.createElement("button");
      document.body.append(outside);
      outside.focus();
      expect(document.activeElement?.id).toBe("first");
      (document.activeElement as HTMLElement).remove();
      pressTab();
      expect(document.activeElement?.id).toBe("second");
      close(over);
      expect(byId("panel").contains(document.activeElement)).toBe(true);
    }

    it("leaves the focus there when its panel arrives", async () => {
      const both = await mountUnder();
      addLate(both.below, panel());
      await expectUnder(both);
    });

    it("leaves the focus there when its panel leaves and comes back later", async () => {
      const both = await mountUnder(panel());
      const content = byId("panel");
      content.remove();
      await frame();
      expect(document.activeElement?.id).toBe("second");
      addLate(both.below, content);
      await expectUnder(both);
    });

    it("leaves the focus there when its panel is replaced", async () => {
      const both = await mountUnder(panel("old"));
      byId("old").replaceWith(panel());
      await expectUnder(both);
    });

    it("goes below all of them when its panel is replaced", async () => {
      const { over } = await mountUnder(panel("old"));
      const last = await mount(panel("last"));
      open(last);
      byId("old").replaceWith(panel());
      await microtask();
      expect(document.activeElement?.id).toBe("last-button");
      close(last);
      byId("trigger").focus();
      expect(byId("over").contains(document.activeElement)).toBe(true);
      close(over);
      byId("trigger").focus();
      expect(document.activeElement?.id).toBe("panel-button");
    });

    it("takes the focus when it is the one on top, and its panel arrives late", async () => {
      const below = await mount(panel("below", `<button id="opener"></button><a id="next"></a>`));
      open(below);
      const over = await mount();
      byId("opener").focus();
      open(over);
      // The user can go on in the one below until there is something else.
      byId("next").tabIndex = 0;
      byId("next").focus();
      addLate(over, panel());
      await microtask();
      expect(byId("panel").contains(document.activeElement)).toBe(true);
      close(over);
      expect(document.activeElement?.id).toBe("opener");
    });

    it("takes the focus when the one over it is not on screen", async () => {
      const both = await mountUnder();
      byId("over").checkVisibility = () => false;
      addLate(both.below, panel());
      await microtask();
      expect(byId("panel").contains(document.activeElement)).toBe(true);
    });

    it("takes the focus when what is open over it is not a modal", async () => {
      const root = await mount();
      open(root);
      document.body.insertAdjacentHTML("beforeend", `<div><button id="page"></button></div>`);
      const other = document.body.lastElementChild as HTMLElement;
      const layer = new Layer({ root: other, content: () => other, onClose: () => {} });
      layer.open();
      byId("page").focus();
      addLate(root, panel());
      await microtask();
      expect(byId("panel").contains(document.activeElement)).toBe(true);
    });

    it("takes the focus from a modal of the page that is around it", async () => {
      const root = await mount(create("trigger", "trigger"));
      document.body.insertAdjacentHTML(
        "beforeend",
        `<div aria-modal="true"><button id="page"></button></div>`,
      );
      document.body.lastElementChild!.append(root);
      byId("trigger").focus();
      open(root);
      byId("page").focus();
      addLate(root, panel());
      await microtask();
      expect(byId("panel").contains(document.activeElement)).toBe(true);
    });

    it("leaves the focus in a modal of the page that the user went to", async () => {
      document.body.innerHTML = `<div aria-modal="true"><button id="page"></button></div>`;
      const page = document.body.firstElementChild!;
      const root = await mount(create("trigger", "trigger"));
      document.body.append(page);
      byId("trigger").focus();
      open(root);
      byId("page").focus();
      addLate(root, panel());
      await microtask();
      expect(document.activeElement?.id).toBe("page");
    });

    it("takes the focus from a modal of the page that opened it", async () => {
      const root = await mount();
      document.body.insertAdjacentHTML(
        "beforeend",
        `<div aria-modal="true"><button id="page"></button></div>`,
      );
      byId("page").focus();
      open(root);
      addLate(root, panel());
      await microtask();
      expect(byId("panel").contains(document.activeElement)).toBe(true);
    });
  });

  it("keeps the focus that the page gave to a late panel, and then gives it back", async () => {
    document.body.innerHTML = `<button id="page"></button>`;
    const root = await mount();
    byId("page").focus();
    open(root);
    addLate(root, panel("panel", `<button></button><input id="field" />`));
    byId("field").focus();
    await microtask();
    expect(document.activeElement?.id).toBe("field");
    close(root);
    expect(document.activeElement?.id).toBe("page");
  });

  it("leaves the focus where the page put it when its panel left before it closes", async () => {
    const trigger = create("trigger", "trigger");
    const root = await mount(trigger, panel());
    document.body.insertAdjacentHTML("beforeend", `<button id="page"></button>`);
    trigger.focus();
    open(root);
    byId("panel").remove();
    await microtask();
    byId("page").focus();
    close(root);
    expect(document.activeElement?.id).toBe("page");
  });

  it("does not give the focus to what opened it while its panel is replaced", async () => {
    const trigger = create("trigger", "trigger");
    const root = await mount(trigger, panel("old"));
    trigger.focus();
    open(root);
    const focused = record(trigger, "focus");
    byId("old").replaceWith(panel());
    await microtask();
    expect(focused).toEqual([]);
    expect(byId("panel").contains(document.activeElement)).toBe(true);
  });

  it("is not opened by a disabled trigger", async () => {
    const trigger = create("trigger");
    const root = await mount(trigger, panel());
    const events = record(root, openEvent);
    (trigger as HTMLElement & { disabled: boolean }).disabled = true;
    trigger.click();
    expect(events).toEqual([]);
    expectState(byId("panel"), "closed");
  });

  it("stays open when a click on its backdrop opens it again", async () => {
    const backdrop = create("backdrop");
    const root = await mount(backdrop, panel());
    open(root);
    backdrop.addEventListener("click", () => open(root));
    backdrop.click();
    await new Promise((resolve) => setTimeout(resolve));
    expectState(byId("panel"), "open");
  });

  it("stays open when a listener closes it and opens it again while it closes", async () => {
    const inner = document.createElement(`hp-${kind}`) as Modal;
    inner.append(panel("inner"));
    const content = panel();
    content.append(inner);
    const root = await mount(content);
    open(root);
    open(inner);
    const events = record(root, openEvent, closeEvent);
    const again = () => (close(root), open(root));
    inner.addEventListener(closeEvent, again, { once: true });
    close(root);
    expectState(content, "open");
    expect(events).toEqual([closeEvent, openEvent]);
  });

  it("does not scroll the page when it closes out of it", async () => {
    const root = await mount(panel());
    open(root);
    root.remove();
    const scrollTo = vi.spyOn(window, "scrollTo");
    close(root);
    expect(scrollTo).not.toHaveBeenCalled();
    document.body.append(root);
    open(root);
    close(root);
    expect(scrollTo).toHaveBeenCalledOnce();
    scrollTo.mockRestore();
  });

  it("gives the focus to the trigger that replaced the one that opened it", async () => {
    const old = create("trigger", "old");
    const root = await mount(old, panel("old-panel"));
    old.focus();
    old.click();
    const trigger = create("trigger", "trigger");
    old.replaceWith(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(old.getAttribute("aria-expanded")).toBe("false");
    // Also when the panel is new.
    byId("old-panel").replaceWith(panel());
    await microtask();
    close(root);
    expect(document.activeElement).toBe(trigger);
  });

  it("gives the focus to the new trigger of one that is inside another", async () => {
    const inner = document.createElement(`hp-${kind}`) as Modal;
    const old = create("trigger", "old");
    inner.append(old, panel("inner-panel"));
    const content = panel();
    content.append(inner);
    const root = await mount(content);
    open(root);
    old.focus();
    open(inner);
    const trigger = create("trigger", "trigger");
    old.replaceWith(trigger);
    close(inner);
    expect(document.activeElement).toBe(trigger);
  });

  it("closes the panel that leaves it, and still closes", async () => {
    const trigger = create("trigger", "trigger");
    const content = panel();
    const root = await mount(trigger, content);
    trigger.focus();
    open(root);
    const events = record(root, openEvent, closeEvent);
    document.body.append(content);
    await microtask();
    expectState(content, "closed");
    expect(content.hasAttribute("data-hp-focus-trap")).toBe(false);
    close(root);
    expect(document.activeElement).toBe(trigger);
    expect(events).toEqual([closeEvent]);
    expect(isPageLocked()).toBe(false);
  });

  it("gives its parts to another one that is closed", async () => {
    const [trigger, backdrop, content] = [create("trigger"), create("backdrop"), panel()];
    const first = await mount(trigger, backdrop, content);
    const second = await mount();
    open(first);
    second.append("");
    second.append(trigger, backdrop, content);
    await microtask();
    expectState(content, "closed");
    expect(backdrop.getAttribute("data-state")).toBe("closed");
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    trigger.click();
    expectState(content, "open");
    close(first);
    expectState(content, "open");
  });

  it("opens the backdrop that replaces another while it is open", async () => {
    const old = create("backdrop");
    const root = await mount(old, panel());
    open(root);
    const backdrop = create("backdrop");
    old.replaceWith(backdrop);
    expect(backdrop.hasAttribute("data-hp-backdrop")).toBe(true);
    expect(backdrop.getAttribute("data-state")).toBe("open");
    expect(old.getAttribute("data-state")).toBe("closed");
  });

  it("takes the focus itself when nothing in it does", async () => {
    const trigger = create("trigger", "trigger");
    const content = panel("panel", "Text");
    const root = await mount(trigger, content);
    trigger.focus();
    open(root);
    expect(document.activeElement).toBe(content);
    close(root);
    expect(document.activeElement).toBe(trigger);
    expect(content.hasAttribute("tabindex")).toBe(false);
  });

  it.each(["alone", "over another"])(
    "brings a focus that leaves it back when it is %s and has only text",
    async (place) => {
      document.body.innerHTML = `<button id="page"></button>`;
      if (place === "over another") open(await mount(panel("below")));
      const root = await mount(panel("panel", "Saving"));
      open(root);
      byId("page").focus();
      expect(document.activeElement?.id).toBe("panel");
    },
  );

  it("locks the page when it arrives, if it was opened before", async () => {
    const root = document.createElement(`hp-${kind}`) as Modal;
    addLate(root, panel());
    open(root);
    expect(isPageLocked()).toBe(false);
    document.body.append(root);
    expect(isPageLocked()).toBe(true);
    expectState(byId("panel"), "open");
    expect(document.activeElement?.id).toBe("panel-button");
    close(root);
    expect(isPageLocked()).toBe(false);
    expect(byId("panel").hasAttribute("data-hp-focus-trap")).toBe(false);
  });

  it("does not open again in a focus handler that closes it", async () => {
    const trigger = create("trigger", "trigger");
    const root = await mount(trigger, panel());
    const events = record(root, openEvent, closeEvent);
    byId("panel-button").addEventListener("focus", () => close(root), { once: true });
    trigger.focus();
    open(root);
    expectState(byId("panel"), "closed");
    expect(byId("panel").hasAttribute("data-hp-focus-trap")).toBe(false);
    expect(document.activeElement).toBe(trigger);
    expect(events).toContain(closeEvent);
  });
});

describe("hp-alert-dialog", () => {
  const CONTENT = `
    <hp-alert-dialog-content>
      <input />
      <hp-alert-dialog-cancel>Cancel</hp-alert-dialog-cancel>
    </hp-alert-dialog-content>`;

  const mount = async () => {
    document.body.innerHTML = `<hp-alert-dialog id="root">${CONTENT}</hp-alert-dialog>`;
    await frame();
    return byId("root");
  };

  it("gives the focus to the cancel button of a panel that replaces another", async () => {
    const root = await mount();
    open(root);
    expect(document.activeElement).toBe(root.querySelector("hp-alert-dialog-cancel"));
    root.innerHTML = CONTENT;
    await microtask();
    expect(document.activeElement).toBe(root.querySelector("hp-alert-dialog-cancel"));
  });

  it("gives the focus to the last cancel button, and not to one of another inside it", async () => {
    const root = await mount();
    const last = document.createElement("hp-alert-dialog-cancel");
    root.firstElementChild!.append(last);
    root.firstElementChild!.insertAdjacentHTML(
      "beforeend",
      `<hp-alert-dialog>${CONTENT}</hp-alert-dialog>`,
    );
    const focus = vi.spyOn(last, "focus");
    open(root);
    expect(focus).toHaveBeenCalled();
    expect(document.activeElement).toBe(last);
  });
});
