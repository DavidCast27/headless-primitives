import { afterEach, describe, expect, it, vi } from "vitest";
import "../../alert-dialog/src/index.js";
import "../../dialog/src/index.js";
import "../../drawer/src/index.js";

// What closes hp-dialog, hp-alert-dialog and hp-drawer. The three do the same, except that an
// alert dialog uses the key and the press and stays open.

type Modal = HTMLElement & { open?(): void; show?(): void; close?(): void; hide?(): void };

const closable = [
  { kind: "dialog", closeEvent: "hp-close" },
  { kind: "drawer", closeEvent: "hp-hide" },
];
const kinds = [...closable, { kind: "alert-dialog", closeEvent: "hp-close" }];

const byId = (id: string) => document.getElementById(id) as Modal;
const open = (id: string) => (byId(id).open ?? byId(id).show)!.call(byId(id));
const close = (id: string) => (byId(id).close ?? byId(id).hide)!.call(byId(id));
const state = (id: string) => byId(`${id}-content`).getAttribute("data-state");
const isPageLocked = () => document.body.style.overflow === "hidden";
/** A press closes a layer in the task after its click. */
const afterClick = () => new Promise((resolve) => setTimeout(resolve));

const modal = (kind: string, id: string, inside = "") => `
  <hp-${kind} id="${id}">
    <hp-${kind}-trigger id="${id}-trigger">Open</hp-${kind}-trigger>
    <hp-${kind}-backdrop id="${id}-backdrop"></hp-${kind}-backdrop>
    <hp-${kind}-content id="${id}-content"><input id="${id}-field" />${inside}</hp-${kind}-content>
  </hp-${kind}>`;

async function mount(html: string) {
  document.body.innerHTML = html;
  await new Promise(requestAnimationFrame);
}

function pressEscape(target: Element, init: KeyboardEventInit = {}) {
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

function countEvents(id: string, type: string) {
  const events: Event[] = [];
  const root = byId(id);
  root.addEventListener(type, (event) => event.target === root && events.push(event));
  return events;
}

afterEach(() => {
  document.body.innerHTML = "";
  document.body.removeAttribute("style");
});

describe.each(closable)("hp-$kind", ({ kind, closeEvent }) => {
  // A press on the page leaves the focus on no element.
  it("closes with an Escape when the focus is on no element, with no backdrop", async () => {
    await mount(modal(kind, "a"));
    byId("a-backdrop").remove();
    byId("a-trigger").focus();
    open("a");
    (document.activeElement as HTMLElement).blur();
    const events = countEvents("a", closeEvent);
    expect(pressEscape(document.body).defaultPrevented).toBe(true);
    expect(state("a")).toBe("closed");
    expect(events).toHaveLength(1);
    expect(document.activeElement?.id).toBe("a-trigger");
    expect(isPageLocked()).toBe(false);
  });

  it("closes one at a time with the focus on no element", async () => {
    await mount(modal(kind, "a", modal(kind, "b")));
    open("a");
    open("b");
    pressEscape(document.body);
    expect(["a", "b"].map(state)).toEqual(["open", "closed"]);
    pressEscape(document.body);
    expect(state("a")).toBe("closed");
  });

  it("stays open with a press that starts or ends in its content", async () => {
    await mount(modal(kind, "a"));
    open("a");
    const parts = ["a-field", "a-backdrop"];
    for (const [start, end] of [parts, parts.toReversed()]) {
      byId(start).dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
      byId(end).dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));
      byId("a").dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
      await afterClick();
      expect(state("a")).toBe("open");
    }
  });

  it("closes once when the click on its backdrop also removes it", async () => {
    await mount(modal(kind, "a"));
    open("a");
    const events = countEvents("a", closeEvent);
    const [removed, content] = [byId("a"), byId("a-content")];
    byId("a-backdrop").addEventListener("click", () => removed.remove());
    byId("a-backdrop").click();
    await afterClick();
    expect(content.getAttribute("data-state")).toBe("closed");
    expect(events).toHaveLength(1);
    expect(isPageLocked()).toBe(false);
    document.body.append(removed);
    expect(content.getAttribute("data-state")).toBe("closed");
    expect(isPageLocked()).toBe(false);
  });

  it("uses the backdrop of the moment", async () => {
    await mount(modal(kind, "a"));
    open("a");
    byId("a-backdrop").replaceWith(document.createElement(`hp-${kind}-backdrop`));
    byId("a").querySelector<HTMLElement>(`hp-${kind}-backdrop`)!.click();
    await afterClick();
    expect(state("a")).toBe("closed");
  });
});

it.each(["Escape", "a press"])("an hp-alert-dialog uses %s and stays open", async (way) => {
  await mount(modal("alert-dialog", "a"));
  open("a");
  (document.activeElement as HTMLElement).blur();
  if (way === "Escape") {
    for (const target of [document.body, byId("a-field")]) {
      expect(pressEscape(target).defaultPrevented).toBe(true);
    }
  } else {
    byId("a-backdrop").click();
    await afterClick();
  }
  expect(state("a")).toBe("open");
});

describe.each(kinds)("hp-$kind", ({ kind, closeEvent }) => {
  it.each([{ isComposing: true }, { keyCode: 229 }])(
    "leaves the Escape of an input method alone (%j)",
    async (init) => {
      await mount(modal(kind, "a"));
      open("a");
      expect(pressEscape(byId("a-field"), init).defaultPrevented).toBe(false);
      expect(state("a")).toBe("open");
      expect(pressEscape(byId("a-field")).defaultPrevented).toBe(true);
      expect(state("a")).toBe(kind === "alert-dialog" ? "open" : "closed");
    },
  );

  it("closes once when a listener of what closes inside it closes it too", async () => {
    await mount(modal(kind, "a", modal("dialog", "b")));
    open("a");
    open("b");
    const events = countEvents("a", closeEvent);
    byId("b").addEventListener("hp-close", () => close("a"));
    close("a");
    expect(["a", "b"].map(state)).toEqual(["closed", "closed"]);
    expect(events).toHaveLength(1);
  });

  it("closes when it comes back and the one around it has closed", async () => {
    await mount(modal("dialog", "a", modal(kind, "b")));
    open("a");
    open("b");
    const [inner, content] = [byId("b"), byId("b-content")];
    inner.remove();
    close("a");
    byId("a-content").append(inner);
    expect(content.getAttribute("data-state")).toBe("closed");
    expect(isPageLocked()).toBe(false);
    open("a");
    expect(state("b")).toBe("closed");
  });

  // The page is not locked while it is out, and the user can scroll.
  it("leaves the page where it is when it closes before it is back", async () => {
    await mount(modal("dialog", "a", modal(kind, "b")));
    const scrollTo = vi.spyOn(window, "scrollTo");
    open("a");
    open("b");
    const [inner, content] = [byId("b"), byId("b-content")];
    inner.remove();
    close("a");
    scrollTo.mockClear();
    byId("a-content").append(inner);
    expect(state("b")).toBe("closed");

    // The one around it can close it before a browser tells it that it is back.
    open("b");
    inner.remove();
    (inner.close ?? inner.hide)!.call(inner);
    expect(content.getAttribute("data-state")).toBe("closed");
    expect(scrollTo).not.toHaveBeenCalled();

    byId("a-content").append(inner);
    open("b");
    close("b");
    expect(scrollTo).toHaveBeenCalledTimes(1);
    scrollTo.mockRestore();
  });
});
