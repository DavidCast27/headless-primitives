import { afterEach, describe, expect, it, vi } from "vitest";
import "../../alert-dialog/src/index.js";
import "../../dialog/src/index.js";
import "../../drawer/src/index.js";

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

  function record(root: Modal) {
    const events: string[] = [];
    for (const type of [openEvent, closeEvent]) {
      root.addEventListener(type, ({ target }) => target === root && events.push(type));
    }
    return events;
  }

  const expectState = (part: HTMLElement, state: "open" | "closed") => {
    expect(part.getAttribute("data-state")).toBe(state);
    expect(part.getAttribute("aria-hidden")).toBe(state === "open" ? null : "true");
  };

  it("prepares a panel that arrives after it, at once", async () => {
    const root = await mount();
    const content = panel();
    // Until something writes on it, happy-dom can answer with what the root had before.
    root.append("");
    root.append(content);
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
    const events = record(root);
    trigger.focus();
    trigger.click();
    const content = panel();
    root.append(content);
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
    const events = record(root);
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

  it("leaves the focus in one that opened over it when its panel is replaced", async () => {
    const below = await mount(create("trigger", "trigger"), panel("old"));
    const over = await mount(panel("over", `<button></button><button id="second"></button>`));
    byId("trigger").focus();
    open(below);
    open(over);
    byId("second").focus();
    byId("old").replaceWith(panel());
    await microtask();
    expectState(byId("panel"), "open");
    expect(document.activeElement?.id).toBe("second");
    close(over);
    expect(byId("panel").contains(document.activeElement)).toBe(true);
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
    const events = record(root);
    document.body.append(content);
    await microtask();
    expectState(content, "closed");
    expect(content.hasAttribute("data-hp-focus-trap")).toBe(false);
    expect(document.activeElement).toBe(trigger);
    close(root);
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
  });

  it("locks the page when it arrives, if it was opened before", async () => {
    const root = document.createElement(`hp-${kind}`) as Modal;
    root.append(panel());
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
    const events = record(root);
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
