/// <reference types="vite/client" />
import { afterEach, describe, expect, it } from "vitest";
import { lockPageScroll, unlockPageScroll } from "./index.js";

const loaders = import.meta.glob<unknown>("../../{dialog,alert-dialog,drawer}/src/index.ts");
for (const path of Object.keys(loaders)) await loaders[path]();

// The style attribute is what the page keeps after the lock is released.
const bodyStyle = () => document.body.getAttribute("style") ?? "";

afterEach(() => {
  // A test that fails half way must not leave its lock to the next one.
  unlockPageScroll();
  document.body.innerHTML = "";
  document.body.removeAttribute("style");
  document.head.innerHTML = "";
});

describe("lockPageScroll and unlockPageScroll", () => {
  it("locks with an inline overflow and removes it when there was none", () => {
    lockPageScroll();
    expect(bodyStyle()).toBe("overflow: hidden;");
    unlockPageScroll();
    expect(bodyStyle()).toBe("");
  });

  it("locks and releases every time it is used", () => {
    for (let cycle = 0; cycle < 3; cycle++) {
      lockPageScroll();
      expect(bodyStyle()).toBe("overflow: hidden;");
      unlockPageScroll();
      expect(bodyStyle()).toBe("");
    }
  });

  it("gives back the inline overflow that body had", () => {
    document.body.style.overflow = "clip";
    lockPageScroll();
    expect(bodyStyle()).toBe("overflow: hidden;");
    unlockPageScroll();
    expect(bodyStyle()).toBe("overflow: clip;");
  });

  it("gives back its priority and leaves the other declarations alone", () => {
    document.body.setAttribute("style", "color: red; overflow: clip !important");
    lockPageScroll();
    unlockPageScroll();
    expect(document.body.style.getPropertyValue("overflow")).toBe("clip");
    expect(document.body.style.getPropertyPriority("overflow")).toBe("important");
    expect(document.body.style.getPropertyValue("color")).toBe("red");
  });

  it("gives back the value from before the first lock when it is taken twice", () => {
    document.body.style.overflow = "clip";
    lockPageScroll();
    lockPageScroll();
    unlockPageScroll();
    expect(bodyStyle()).toBe("overflow: clip;");
  });

  it("does nothing without a lock to release", () => {
    document.body.style.overflow = "clip";
    lockPageScroll();
    unlockPageScroll();
    unlockPageScroll();
    expect(bodyStyle()).toBe("overflow: clip;");

    document.body.style.overflow = "hidden";
    unlockPageScroll();
    expect(bodyStyle()).toBe("overflow: hidden;");
  });

  it("gives back a hidden overflow that body already had", () => {
    document.body.style.overflow = "hidden";
    lockPageScroll();
    unlockPageScroll();
    expect(bodyStyle()).toBe("overflow: hidden;");
  });

  it("keeps an overflow that the page writes while it is locked", () => {
    document.body.style.overflow = "clip";
    lockPageScroll();
    document.body.style.overflow = "scroll";
    unlockPageScroll();
    expect(bodyStyle()).toBe("overflow: scroll;");
  });

  it("gives back an overflow that the page wrote between two locks", () => {
    document.body.style.overflow = "clip";
    lockPageScroll();
    document.body.style.overflow = "scroll";
    lockPageScroll();
    expect(bodyStyle()).toBe("overflow: hidden;");
    unlockPageScroll();
    expect(bodyStyle()).toBe("overflow: scroll;");
  });

  it("gives back the axis that the page left alone when it wrote only the other one", () => {
    // happy-dom does not expand `overflow` into its longhands, so body is put by hand in
    // the state that a browser reports after `overflowY = "scroll"` on a locked page.
    document.body.setAttribute("style", "overflow-x: clip; overflow-y: clip");
    lockPageScroll();
    document.body.setAttribute("style", "overflow-x: hidden; overflow-y: scroll");
    unlockPageScroll();
    expect(document.body.style.getPropertyValue("overflow-x")).toBe("clip");
    expect(document.body.style.getPropertyValue("overflow-y")).toBe("scroll");
  });

  it("releases the lock when the page wrote another inline style while it was locked", () => {
    document.body.style.overflow = "clip";
    lockPageScroll();
    document.body.style.color = "red";
    unlockPageScroll();
    expect(document.body.style.getPropertyValue("overflow")).toBe("clip");
    expect(document.body.style.getPropertyValue("color")).toBe("red");
  });

  it("does not copy an overflow from a stylesheet to the style attribute", () => {
    document.head.innerHTML = `<style>body { overflow: scroll; }</style>`;
    expect(getComputedStyle(document.body).overflow).toBe("scroll");
    lockPageScroll();
    unlockPageScroll();
    expect(bodyStyle()).toBe("");
  });
});

// The three components are bundled apart and keep the saved overflow on <body>, so one of
// them can release the lock that another one took.
describe("scroll lock shared by hp-dialog, hp-alert-dialog and hp-drawer", () => {
  type Overlay = HTMLElement & Record<"open" | "close" | "show" | "hide", () => void>;
  const open = (id: string) => {
    const overlay = document.getElementById(id) as Overlay;
    if (overlay.localName === "hp-drawer") overlay.show();
    else overlay.open();
  };
  const close = (id: string) => {
    const overlay = document.getElementById(id) as Overlay;
    if (overlay.localName === "hp-drawer") overlay.hide();
    else overlay.close();
  };

  const tags = ["hp-dialog", "hp-alert-dialog", "hp-drawer"];
  const pairs = tags.flatMap((outer) =>
    tags.filter((inner) => inner !== outer).map((inner) => [outer, inner]),
  );

  // Only the value after the last one closes is checked: whether the page stays locked
  // while one of them is still open is not part of this.
  describe.each(pairs)("%s with %s inside", (outer, inner) => {
    it.each([
      ["inside out", ["inner", "outer"]],
      ["outside in", ["outer", "inner"]],
    ])("gives body its overflow back when they close from the %s", (_, order) => {
      document.body.innerHTML = `
        <${outer} id="outer">
          <${outer}-content>
            <${inner} id="inner"><${inner}-content></${inner}-content></${inner}>
          </${outer}-content>
        </${outer}>
      `;
      document.body.style.overflow = "clip";

      open("outer");
      open("inner");
      expect(bodyStyle()).toBe("overflow: hidden;");
      for (const id of order) close(id);

      expect(bodyStyle()).toBe("overflow: clip;");
    });
  });

  // The first one is taken out of the document while it is open, and the second one takes
  // and releases the lock before the first one closes.
  describe.each(pairs)("%s removed while open, and %s", (first, second) => {
    const markup = `
      <${first} id="first"><${first}-content></${first}-content></${first}>
      <${second} id="second"><${second}-content></${second}-content></${second}>
    `;

    it("releases the lock when the first one comes back after the second one was used", () => {
      document.body.innerHTML = markup;
      document.body.style.overflow = "clip";
      const removed = document.getElementById("first")!;

      open("first");
      removed.remove();
      expect(bodyStyle()).toBe("overflow: clip;");
      open("second");
      close("second");
      document.body.appendChild(removed);
      expect(bodyStyle()).toBe("overflow: hidden;");
      close("first");

      expect(bodyStyle()).toBe("overflow: clip;");
    });

    it("releases the lock when the first one is moved after the second one closed", () => {
      document.body.innerHTML = markup;
      document.body.style.overflow = "clip";
      const moved = document.getElementById("first")!;

      open("first");
      open("second");
      close("second");
      // In two steps: happy-dom runs no callbacks when a connected element is appended.
      moved.remove();
      document.body.appendChild(moved);
      expect(bodyStyle()).toBe("overflow: hidden;");
      close("first");

      expect(bodyStyle()).toBe("overflow: clip;");
    });
  });
});
