import { beforeEach, describe, expect, it, vi } from "vitest";
import { closeOverlaysIn, dismissOverlayOnTopIn } from "./index.js";

// The published versions of hp-dialog, hp-alert-dialog and hp-drawer import them.
describe("what the published modals import", () => {
  let content: HTMLElement;
  let closed: string[];

  function addOpen(name: string, method: "close" | "hide", parent: ParentNode = content) {
    const root = document.createElement(`hp-${name}`);
    const inner = document.createElement(`hp-${name}-content`);
    inner.dataset.state = "open";
    root.append(inner);
    parent.append(root);
    const close = vi.fn(() => {
      closed.push(name);
      inner.dataset.state = "closed";
    });
    Object.assign(root, { [method]: close });
    return inner;
  }

  beforeEach(() => {
    content = document.createElement("div");
    document.body.replaceChildren(content);
    closed = [];
  });

  it("closes the modals and the panels inside, the one on top first", () => {
    addOpen("select", "close", addOpen("drawer", "hide"));
    addOpen("popover", "close");
    addOpen("menubar", "close");
    closeOverlaysIn(content);
    expect(closed).toEqual(["popover", "select", "drawer"]);
  });

  it("gives a click to the modal on top, and an alert dialog keeps it", () => {
    addOpen("drawer", "hide", addOpen("dialog", "close"));
    expect(dismissOverlayOnTopIn(content)).toBe(true);
    expect(closed).toEqual(["drawer"]);
    const alert = addOpen("alert-dialog", "close");
    expect(dismissOverlayOnTopIn(content)).toBe(true);
    expect(closed).toEqual(["drawer"]);
    alert.dataset.state = "closed";
    expect(dismissOverlayOnTopIn(content)).toBe(true);
    expect(closed).toEqual(["drawer", "dialog"]);
    expect(dismissOverlayOnTopIn(content)).toBe(false);
  });

  it("does nothing without a content", () => {
    expect(() => closeOverlaysIn(null)).not.toThrow();
    expect(dismissOverlayOnTopIn(null)).toBe(false);
  });
});
