/// <reference types="vite/client" />
import { afterEach, describe, expect, it, vi } from "vitest";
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

  // An overlay passes itself as the holder of the lock. The holders are counted and not
  // looked up in the DOM, so one that lives in a shadow root keeps the page locked too.
  describe("with holders", () => {
    const holder = (parent: Node = document.body) =>
      parent.appendChild(document.createElement("div"));
    const closedContent = () => {
      const content = holder();
      content.setAttribute("data-hp-overlay-content", "");
      content.setAttribute("data-state", "closed");
      return content;
    };

    it.each([
      ["first", [0, 1, 2]],
      ["last", [2, 1, 0]],
      ["second", [1, 2, 0]],
    ])("stays locked until the last holder releases it, the %s one first", (_, order) => {
      document.body.style.overflow = "clip";
      const holders = [holder(), holder(), holder()];
      for (const each of holders) lockPageScroll(each);

      unlockPageScroll(holders[order[0]]);
      expect(bodyStyle()).toBe("overflow: hidden;");
      unlockPageScroll(holders[order[1]]);
      expect(bodyStyle()).toBe("overflow: hidden;");
      unlockPageScroll(holders[order[2]]);
      expect(bodyStyle()).toBe("overflow: clip;");
    });

    it("counts a holder once, however many times it takes the lock", () => {
      const [first, second] = [holder(), holder()];
      lockPageScroll(first);
      lockPageScroll(second);
      lockPageScroll(second);
      unlockPageScroll(second);
      expect(bodyStyle()).toBe("overflow: hidden;");
      unlockPageScroll(first);
      expect(bodyStyle()).toBe("");
    });

    it("stays locked when a holder releases it twice", () => {
      const [first, second] = [holder(), holder()];
      lockPageScroll(first);
      lockPageScroll(second);
      unlockPageScroll(second);
      unlockPageScroll(second);
      expect(bodyStyle()).toBe("overflow: hidden;");
      unlockPageScroll(first);
      expect(bodyStyle()).toBe("");
    });

    it("stays locked when an element that never took the lock releases it", () => {
      const first = holder();
      lockPageScroll(first);
      unlockPageScroll(holder());
      expect(bodyStyle()).toBe("overflow: hidden;");
      unlockPageScroll(first);
      expect(bodyStyle()).toBe("");
    });

    it("does not count a holder that left the document", () => {
      const [first, second] = [holder(), holder()];
      lockPageScroll(first);
      lockPageScroll(second);
      first.remove();
      unlockPageScroll(second);
      expect(bodyStyle()).toBe("");
    });

    it("does not count a holder inside closed overlay content", () => {
      const first = holder(closedContent());
      const second = holder();
      lockPageScroll(first);
      lockPageScroll(second);
      unlockPageScroll(second);
      expect(bodyStyle()).toBe("");
    });

    it.each(["open", "closed"] as const)(
      "does not count a holder in a %s shadow root inside closed overlay content",
      (mode) => {
        const root = holder(closedContent()).attachShadow({ mode });
        const first = holder(holder(root).attachShadow({ mode }));
        const second = holder();
        lockPageScroll(first);
        lockPageScroll(second);
        unlockPageScroll(second);
        expect(bodyStyle()).toBe("");
      },
    );

    it("does not count a holder that was adopted into another document", () => {
      const other = document.implementation.createHTMLDocument("");
      const first = holder(other.body);
      const second = holder();
      lockPageScroll(first);
      lockPageScroll(second);
      unlockPageScroll(second);
      const style = bodyStyle();
      // It stays connected to its own document: it must not be left for the next tests.
      unlockPageScroll(first);
      expect(style).toBe("");
    });

    it("lets go of a holder that closes while the page has another body", () => {
      const first = holder();
      const body = document.body;
      const swapped = document.createElement("body");
      lockPageScroll(first);
      document.documentElement.replaceChild(swapped, body);
      try {
        expect(document.body).toBe(swapped);
        unlockPageScroll(first);
      } finally {
        document.documentElement.replaceChild(body, swapped);
      }
      // The body that is back still has the lock: the next overlay that closes releases it.
      expect(bodyStyle()).toBe("overflow: hidden;");
      const second = holder();
      lockPageScroll(second);
      unlockPageScroll(second);
      expect(bodyStyle()).toBe("");
    });

    // The wrapper pattern: the overlay is in the shadow root of a wrapper element, with a
    // slot in its content, and the page puts another wrapper in that slot. The slot of a
    // closed root is not reachable from the slotted side, so the overlay that closes takes
    // the holders that it shows through its slots out of the set.
    describe.each(["open", "closed"] as const)("slotted through %s shadow roots", (mode) => {
      // An element that stands for an overlay, in the shadow root of a new wrapper: its
      // first child is the content, with a slot.
      const SLOT_IN_CONTENT = `<div data-hp-overlay-content data-state="open"><slot></slot></div>`;
      const wrapped = (parent: Node = document.body, html = SLOT_IN_CONTENT) => {
        const root = holder(parent).attachShadow({ mode });
        root.innerHTML = `<div>${html}</div>`;
        return root.firstElementChild!;
      };
      const wrapperOf = (overlay: Element) => (overlay.getRootNode() as ShadowRoot).host;
      const setState = (overlay: Element, state: string) =>
        overlay.firstElementChild!.setAttribute("data-state", state);
      const closeOverlay = (overlay: Element) => {
        setState(overlay, "closed");
        unlockPageScroll(overlay);
      };

      it("stays locked when the slotted holder closes, until the outer one closes", () => {
        const outer = wrapped();
        const inner = wrapped(wrapperOf(outer));
        lockPageScroll(outer);
        lockPageScroll(inner);
        closeOverlay(inner);
        expect(bodyStyle()).toBe("overflow: hidden;");
        closeOverlay(outer);
        expect(bodyStyle()).toBe("");
      });

      it("is released when the outer holder closes with the slotted one still open", () => {
        const outer = wrapped();
        const inner = wrapped(wrapperOf(outer));
        lockPageScroll(outer);
        lockPageScroll(inner);
        closeOverlay(outer);
        expect(bodyStyle()).toBe("");
        closeOverlay(inner);
        expect(bodyStyle()).toBe("");
      });

      it("is released when another holder closes after the outer one", () => {
        const outer = wrapped();
        const inner = wrapped(wrapperOf(outer));
        const other = holder();
        lockPageScroll(outer);
        lockPageScroll(inner);
        lockPageScroll(other);
        closeOverlay(outer);
        expect(bodyStyle()).toBe("overflow: hidden;");
        unlockPageScroll(other);
        expect(bodyStyle()).toBe("");
      });

      it("is right when the outer holder opens again with the slotted one still open", () => {
        const outer = wrapped();
        const inner = wrapped(wrapperOf(outer));
        lockPageScroll(outer);
        lockPageScroll(inner);
        closeOverlay(outer);

        setState(outer, "open");
        lockPageScroll(outer);
        expect(bodyStyle()).toBe("overflow: hidden;");
        closeOverlay(inner);
        expect(bodyStyle()).toBe("overflow: hidden;");
        closeOverlay(outer);
        expect(bodyStyle()).toBe("");

        setState(outer, "open");
        lockPageScroll(outer);
        setState(inner, "open");
        lockPageScroll(inner);
        closeOverlay(outer);
        expect(bodyStyle()).toBe("");
      });

      it("is released when the slotted holder is deeper in the slotted content", () => {
        const outer = wrapped();
        // In the light DOM of a slotted element, and in the slot of another wrapper there.
        const middle = wrapped(holder(wrapperOf(outer)));
        setState(middle, "open");
        const inner = wrapped(wrapperOf(middle));
        lockPageScroll(outer);
        lockPageScroll(inner);
        closeOverlay(outer);
        expect(bodyStyle()).toBe("");
      });

      it("is released when the slot of the content takes the slot of another wrapper", () => {
        // The wrapper of the overlay is in the shadow root of an outer wrapper, which
        // passes its own slot on to it.
        const root = holder().attachShadow({ mode });
        const outer = wrapped(root);
        wrapperOf(outer).appendChild(document.createElement("slot"));
        const inner = wrapped(root.host);
        lockPageScroll(outer);
        lockPageScroll(inner);
        closeOverlay(outer);
        expect(bodyStyle()).toBe("");
      });

      it("stays locked for a holder in a slot outside the closed content", () => {
        const outer = wrapped(
          document.body,
          `<div data-hp-overlay-content data-state="open"></div><slot></slot>`,
        );
        const inner = wrapped(wrapperOf(outer));
        lockPageScroll(outer);
        lockPageScroll(inner);
        closeOverlay(outer);
        expect(bodyStyle()).toBe("overflow: hidden;");
        closeOverlay(inner);
        expect(bodyStyle()).toBe("");
      });
    });

    it("counts a holder again when the overlay content around it opens", () => {
      const content = closedContent();
      const first = holder(content);
      const second = holder();
      lockPageScroll(first);
      content.setAttribute("data-state", "open");
      lockPageScroll(second);
      unlockPageScroll(second);
      expect(bodyStyle()).toBe("overflow: hidden;");
      unlockPageScroll(first);
      expect(bodyStyle()).toBe("");
    });

    // A wrapper that renders its overlay only while it is open takes it out of its shadow
    // root, slot included, and what was slotted is no longer rendered. happy-dom has no
    // layout and does not know what a slot renders, so each test answers for the browser.
    describe("that are not rendered", () => {
      it("does not count a holder that is not rendered", () => {
        const [first, second] = [holder(), holder()];
        lockPageScroll(first);
        lockPageScroll(second);
        first.checkVisibility = () => false;
        holder(first).checkVisibility = () => false;
        unlockPageScroll(second);
        expect(bodyStyle()).toBe("");
      });

      it("counts a holder again when it is rendered again", () => {
        const [first, second] = [holder(), holder()];
        lockPageScroll(first);
        first.checkVisibility = () => false;
        lockPageScroll(second);
        unlockPageScroll(second);
        expect(bodyStyle()).toBe("");

        first.checkVisibility = () => true;
        lockPageScroll(second);
        unlockPageScroll(second);
        expect(bodyStyle()).toBe("overflow: hidden;");
        unlockPageScroll(first);
        expect(bodyStyle()).toBe("");
      });

      // With `display: contents` it has no box of its own, and what is in it is shown.
      it("counts a holder without a box when something in it is rendered", () => {
        const [first, second] = [holder(), holder()];
        first.checkVisibility = () => false;
        const child = holder(first);
        child.checkVisibility = () => false;
        holder(child).checkVisibility = () => true;
        lockPageScroll(first);
        lockPageScroll(second);
        unlockPageScroll(second);
        expect(bodyStyle()).toBe("overflow: hidden;");
        unlockPageScroll(first);
        expect(bodyStyle()).toBe("");
      });

      // base.css does not render the content of an overlay before it has a state.
      it("counts a holder whose content is not rendered", () => {
        const [first, second] = [holder(), holder()];
        first.checkVisibility = () => true;
        holder(first).checkVisibility = () => false;
        lockPageScroll(first);
        lockPageScroll(second);
        unlockPageScroll(second);
        expect(bodyStyle()).toBe("overflow: hidden;");
        unlockPageScroll(first);
        expect(bodyStyle()).toBe("");
      });
    });

    it("stays locked for an open overlay that the caller found and that is not a holder", () => {
      const first = holder();
      lockPageScroll(first);
      unlockPageScroll(first, true);
      expect(bodyStyle()).toBe("overflow: hidden;");

      // The first one is not a holder any more: the second one is the last.
      const second = holder();
      lockPageScroll(second);
      unlockPageScroll(second);
      expect(bodyStyle()).toBe("");
    });

    // One of a copy of its package that predates the holders.
    describe("with an open modal that is not a holder", () => {
      const oldModal = (name: string, parent?: Node) => {
        const content = holder(parent).appendChild(document.createElement(`${name}-content`));
        content.setAttribute("data-state", "open");
        return content;
      };

      it.each(["hp-dialog", "hp-alert-dialog", "hp-drawer"])("stays locked for an %s", (name) => {
        const content = oldModal(name);
        const first = holder();
        lockPageScroll(first);
        unlockPageScroll(first);
        expect(bodyStyle()).toBe("overflow: hidden;");

        // The first one is not a holder any more: the second one is the last.
        content.setAttribute("data-state", "closed");
        const second = holder();
        lockPageScroll(second);
        unlockPageScroll(second);
        expect(bodyStyle()).toBe("");
      });

      it("is released when that one is inside closed overlay content", () => {
        oldModal("hp-dialog", closedContent());
        const first = holder();
        lockPageScroll(first);
        unlockPageScroll(first);
        expect(bodyStyle()).toBe("");
      });

      it("is released when that one is not rendered", () => {
        oldModal("hp-dialog").checkVisibility = () => false;
        const first = holder();
        lockPageScroll(first);
        unlockPageScroll(first);
        expect(bodyStyle()).toBe("");
      });
    });

    it("releases the lock for every holder when it is called without one", () => {
      lockPageScroll(holder());
      unlockPageScroll();
      expect(bodyStyle()).toBe("");
    });

    it("shares the holders with another copy of the module", async () => {
      vi.resetModules();
      const copy = await import("./scroll-lock.js");
      expect(copy.lockPageScroll).not.toBe(lockPageScroll);
      document.body.style.overflow = "clip";
      const [first, second] = [holder(), holder()];

      lockPageScroll(first);
      copy.lockPageScroll(second);
      copy.unlockPageScroll(second);
      expect(bodyStyle()).toBe("overflow: hidden;");
      copy.unlockPageScroll(first);
      expect(bodyStyle()).toBe("overflow: clip;");
    });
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

// An overlay in a shadow root is not found from the document, and a closed root cannot be
// searched at all: the page stays locked for it because it holds the lock.
describe.each(["open", "closed"] as const)(
  "scroll lock with hp-dialog, hp-alert-dialog and hp-drawer in %s shadow roots",
  (mode) => {
    type Overlay = HTMLElement & Record<"open" | "close" | "show" | "hide", () => void>;
    const open = (overlay: Overlay) =>
      overlay.localName === "hp-drawer" ? overlay.show() : overlay.open();
    const close = (overlay: Overlay) =>
      overlay.localName === "hp-drawer" ? overlay.hide() : overlay.close();

    const markup = (tag: string, inner = "") =>
      `<${tag}><${tag}-content>${inner}</${tag}-content></${tag}>`;
    const inLightDom = (html: string, parent: Element = document.body) => {
      parent.insertAdjacentHTML("beforeend", html);
      return parent.lastElementChild as Overlay;
    };
    // The overlay is returned because a closed root gives no way to it from the document.
    // With `depth` 2, its shadow root is inside another shadow root.
    const inShadowRoot = (html: string, parent: Node = document.body, depth = 1) => {
      let root = parent;
      let host!: HTMLElement;
      for (let level = 0; level < depth; level++) {
        host = root.appendChild(document.createElement("div"));
        root = host.attachShadow({ mode });
      }
      (root as ShadowRoot).innerHTML = html;
      return (root as ShadowRoot).firstElementChild as Overlay;
    };
    // The element to take out of the document to remove an overlay with its shadow roots.
    const outermostHost = (overlay: Element) => {
      let host: Element = overlay;
      for (let root = host.getRootNode(); root instanceof ShadowRoot; root = host.getRootNode())
        host = root.host;
      return host;
    };
    const places = {
      "the light DOM": (tag: string) => inLightDom(markup(tag)),
      "a shadow root": (tag: string) => inShadowRoot(markup(tag)),
      "a shadow root in a shadow root": (tag: string) =>
        inShadowRoot(markup(tag), document.body, 2),
    };
    type Place = keyof typeof places;

    const tags = ["hp-dialog", "hp-alert-dialog", "hp-drawer"];
    const pairs = tags.flatMap((first) => tags.map((second) => [first, second]));

    describe.each(pairs)("%s with %s inside, in one shadow root", (outer, inner) => {
      it("stays locked when the inner one closes, until the outer one closes", () => {
        document.body.style.overflow = "clip";
        const outerOverlay = inShadowRoot(markup(outer, markup(inner)));
        const innerOverlay = outerOverlay.querySelector<Overlay>(inner)!;

        open(outerOverlay);
        open(innerOverlay);
        expect(bodyStyle()).toBe("overflow: hidden;");
        close(innerOverlay);
        expect(bodyStyle()).toBe("overflow: hidden;");
        close(outerOverlay);
        expect(bodyStyle()).toBe("overflow: clip;");
      });

      it("stays locked when the inner one is in a shadow root of its own", () => {
        document.body.style.overflow = "clip";
        const outerOverlay = inShadowRoot(markup(outer));
        const innerOverlay = inShadowRoot(markup(inner), outerOverlay.firstElementChild!);

        open(outerOverlay);
        open(innerOverlay);
        close(innerOverlay);
        expect(bodyStyle()).toBe("overflow: hidden;");
        close(outerOverlay);
        expect(bodyStyle()).toBe("overflow: clip;");
      });

      // As in the light DOM: an overlay that is open inside a closed one is not visible.
      it("is released when the outer one closes with the inner one still open", () => {
        document.body.style.overflow = "clip";
        const outerOverlay = inLightDom(markup(outer));
        const innerOverlay = inShadowRoot(markup(inner), outerOverlay.firstElementChild!);

        open(outerOverlay);
        open(innerOverlay);
        close(outerOverlay);
        expect(bodyStyle()).toBe("overflow: clip;");
        close(innerOverlay);
        expect(bodyStyle()).toBe("overflow: clip;");
      });
    });

    // The wrapper pattern: each overlay is in the shadow root of a wrapper element, and the
    // inner wrapper is slotted into the content of the outer overlay.
    describe.each(pairs)("%s with a slot in its content and %s slotted in it", (outer, inner) => {
      const slotted = () => {
        const outerOverlay = inShadowRoot(markup(outer, "<slot></slot>"));
        return [outerOverlay, inShadowRoot(markup(inner), outermostHost(outerOverlay))];
      };

      it("is released when the outer one closes with the slotted one still open", () => {
        document.body.style.overflow = "clip";
        const [outerOverlay, innerOverlay] = slotted();

        open(outerOverlay);
        open(innerOverlay);
        close(outerOverlay);
        expect(bodyStyle()).toBe("overflow: clip;");
        close(innerOverlay);
        expect(bodyStyle()).toBe("overflow: clip;");
      });

      it("is right when the outer one opens and closes again with the slotted one still open", () => {
        document.body.style.overflow = "clip";
        const [outerOverlay, innerOverlay] = slotted();

        open(outerOverlay);
        open(innerOverlay);
        close(outerOverlay);
        open(outerOverlay);
        expect(bodyStyle()).toBe("overflow: hidden;");
        close(outerOverlay);
        expect(bodyStyle()).toBe("overflow: clip;");
      });

      it("is released when another overlay closes after the outer one", () => {
        document.body.style.overflow = "clip";
        const [outerOverlay, innerOverlay] = slotted();
        const other = inLightDom(markup(inner));

        open(outerOverlay);
        open(innerOverlay);
        open(other);
        close(outerOverlay);
        expect(bodyStyle()).toBe("overflow: hidden;");
        close(other);
        expect(bodyStyle()).toBe("overflow: clip;");
      });

      it("stays locked when the slotted one closes, also after the outer one opened again", () => {
        document.body.style.overflow = "clip";
        const [outerOverlay, innerOverlay] = slotted();

        open(outerOverlay);
        open(innerOverlay);
        close(innerOverlay);
        expect(bodyStyle()).toBe("overflow: hidden;");

        open(innerOverlay);
        close(outerOverlay);
        open(outerOverlay);
        close(innerOverlay);
        expect(bodyStyle()).toBe("overflow: hidden;");
        close(outerOverlay);
        expect(bodyStyle()).toBe("overflow: clip;");
      });

      // A wrapper that renders its overlay only while it is open takes it out of its shadow
      // root with the slotted one still open. happy-dom does not know what a slot renders,
      // so the test answers for the browser: nothing in the slotted one is shown.
      it("is released when the outer one is removed and the slotted one is no longer rendered", () => {
        document.body.style.overflow = "clip";
        const [outerOverlay, innerOverlay] = slotted();

        open(outerOverlay);
        open(innerOverlay);
        for (const each of [innerOverlay, ...innerOverlay.querySelectorAll("*")]) {
          each.checkVisibility = () => false;
        }
        outerOverlay.remove();
        expect(bodyStyle()).toBe("overflow: clip;");
        close(innerOverlay);
        expect(bodyStyle()).toBe("overflow: clip;");
      });
    });

    describe.each(pairs)("%s in a shadow root and %s", (first, second) => {
      // Which one is in the light DOM, which one opens first and which one closes first
      // do not depend on each other: one row for each, and one for the nested shadow root.
      const cases: Record<string, Place | string>[] = [
        ["a shadow root", "the light DOM", "first", "second"],
        ["a shadow root", "the light DOM", "second", "first"],
        ["a shadow root", "a shadow root", "first", "second"],
        ["a shadow root", "a shadow root", "second", "second"],
        ["a shadow root in a shadow root", "the light DOM", "first", "second"],
      ].map(([firstPlace, secondPlace, opensFirst, closesFirst]) => ({
        firstPlace,
        secondPlace,
        opensFirst,
        closesFirst,
      }));

      it.each(cases)(
        "stays locked until both are closed (the first in $firstPlace, the second in $secondPlace, the $opensFirst one opens first, the $closesFirst one closes first)",
        ({ firstPlace, secondPlace, opensFirst, closesFirst }) => {
          document.body.style.overflow = "clip";
          const overlays = {
            first: places[firstPlace as Place](first),
            second: places[secondPlace as Place](second),
          };
          const other = (name: string) => (name === "first" ? overlays.second : overlays.first);
          const named = (name: string) => (name === "first" ? overlays.first : overlays.second);

          open(named(opensFirst));
          open(other(opensFirst));
          expect(bodyStyle()).toBe("overflow: hidden;");
          close(named(closesFirst));
          expect(bodyStyle()).toBe("overflow: hidden;");
          close(other(closesFirst));
          expect(bodyStyle()).toBe("overflow: clip;");
        },
      );

      it("stays locked when the second one closes twice, or closes before it opens", () => {
        document.body.style.overflow = "clip";
        const stays = inShadowRoot(markup(first));
        const other = inShadowRoot(markup(second));

        open(stays);
        close(other);
        expect(bodyStyle()).toBe("overflow: hidden;");
        open(other);
        close(other);
        close(other);
        expect(bodyStyle()).toBe("overflow: hidden;");
        close(stays);
        expect(bodyStyle()).toBe("overflow: clip;");
      });

      it("stays locked when the host of the second one is removed while both are open", () => {
        document.body.style.overflow = "clip";
        const stays = inShadowRoot(markup(first));
        const removed = inShadowRoot(markup(second), document.body, 2);

        open(stays);
        open(removed);
        outermostHost(removed).remove();
        expect(bodyStyle()).toBe("overflow: hidden;");
        close(stays);
        expect(bodyStyle()).toBe("overflow: clip;");
      });

      it("stays locked when the host of the first one is removed while the second one is open in the light DOM", () => {
        document.body.style.overflow = "clip";
        const removed = inShadowRoot(markup(first));
        const stays = inLightDom(markup(second));

        open(removed);
        open(stays);
        outermostHost(removed).remove();
        expect(bodyStyle()).toBe("overflow: hidden;");
        close(stays);
        expect(bodyStyle()).toBe("overflow: clip;");
      });
    });

    it.each(tags)("gives body its overflow back when the host of an open %s is removed", (tag) => {
      document.body.style.overflow = "clip";
      const overlay = inShadowRoot(markup(tag), document.body, 2);

      open(overlay);
      expect(bodyStyle()).toBe("overflow: hidden;");
      outermostHost(overlay).remove();
      expect(bodyStyle()).toBe("overflow: clip;");
    });

    const three = () => [
      inShadowRoot(markup("hp-dialog")),
      inShadowRoot(markup("hp-alert-dialog"), document.body, 2),
      inLightDom(markup("hp-drawer")),
    ];

    it.each([[[0, 1, 2]], [[2, 1, 0]], [[1, 2, 0]], [[2, 0, 1]]])(
      "stays locked until the last of three closes, in the order %j",
      (order) => {
        document.body.style.overflow = "clip";
        const overlays = three();
        for (const overlay of overlays) open(overlay);

        close(overlays[order[0]]);
        expect(bodyStyle()).toBe("overflow: hidden;");
        close(overlays[order[1]]);
        expect(bodyStyle()).toBe("overflow: hidden;");
        close(overlays[order[2]]);
        expect(bodyStyle()).toBe("overflow: clip;");
      },
    );
  },
);
