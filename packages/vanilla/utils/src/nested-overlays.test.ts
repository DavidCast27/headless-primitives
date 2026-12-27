/// <reference types="vite/client" />
import { afterEach, describe, expect, it } from "vitest";
import { ownPart } from "./nested-overlays.js";

const loaders = import.meta.glob<unknown>("../../{dialog,alert-dialog,drawer}/src/index.ts");
for (const load of Object.values(loaders)) await load();

type Overlay = HTMLElement & { open?(): void; show?(): void; close?(): void; hide?(): void };

const kinds = ["dialog", "alert-dialog", "drawer"];
const combinations = kinds.flatMap((outer) => kinds.map((inner) => ({ outer, inner })));

const byId = (id: string) => document.getElementById(id) as Overlay;
const state = (id: string) => byId(id).getAttribute("data-state");
const open = (id: string) => (byId(id).open ?? byId(id).show)!.call(byId(id));
const close = (id: string) => (byId(id).close ?? byId(id).hide)!.call(byId(id));

/** Listens on the document for the events that say an overlay closed, in order. */
function closeEvents() {
  const events: string[] = [];
  const record = (event: Event) => events.push(`${event.type}@${(event.target as Element).id}`);
  document.addEventListener("hp-close", record);
  document.addEventListener("hp-hide", record);
  cleanups.push(() => {
    document.removeEventListener("hp-close", record);
    document.removeEventListener("hp-hide", record);
  });
  return events;
}
const cleanups: (() => void)[] = [];
const closeEventOf = (kind: string, id: string) =>
  `${kind === "drawer" ? "hp-hide" : "hp-close"}@${id}`;

function overlay(kind: string, id: string, inside = "") {
  return `
    <hp-${kind} id="${id}">
      <hp-${kind}-trigger id="${id}-trigger">Open</hp-${kind}-trigger>
      <hp-${kind}-backdrop id="${id}-backdrop"></hp-${kind}-backdrop>
      <hp-${kind}-content id="${id}-content"><button id="${id}-button">b</button>${inside}</hp-${kind}-content>
    </hp-${kind}>`;
}

// The roots find their parts when they connect and again in the next frame, which is the
// one that counts when the markup is parsed: the children are not there yet at first.
async function mount(html: string) {
  document.body.innerHTML = html;
  await new Promise(requestAnimationFrame);
}

/** An overlay inside another, both open, each opened from its trigger. */
async function mountNested(outer: string, inner: string) {
  await mount(overlay(outer, "outer", overlay(inner, "inner")));
  // A real click moves the focus to the trigger first.
  for (const id of ["outer-trigger", "inner-trigger"]) {
    byId(id).focus();
    byId(id).click();
  }
}

afterEach(() => {
  cleanups.splice(0).forEach((cleanup) => cleanup());
  document.body.innerHTML = "";
  document.body.style.overflow = "";
});

describe("ownPart", () => {
  it("returns the part of the root when the same part of a nested one comes first", () => {
    document.body.innerHTML = `
      <hp-x id="outer">
        <hp-x-content>
          <hp-x><hp-x-backdrop id="nested"></hp-x-backdrop></hp-x>
        </hp-x-content>
        <hp-x-backdrop id="own"></hp-x-backdrop>
      </hp-x>`;
    expect(ownPart(byId("outer"), "hp-x-backdrop")?.id).toBe("own");
  });

  it("returns a part that is not a child of the root", () => {
    document.body.innerHTML = `<hp-x id="outer"><div><hp-x-backdrop id="own"></hp-x-backdrop></div></hp-x>`;
    expect(ownPart(byId("outer"), "hp-x-backdrop")?.id).toBe("own");
  });

  it("returns null when only a nested one has the part", () => {
    document.body.innerHTML = `<hp-x id="outer"><hp-x><hp-x-backdrop></hp-x-backdrop></hp-x></hp-x>`;
    expect(ownPart(byId("outer"), "hp-x-backdrop")).toBeNull();
  });
});

// The backdrop of a nested overlay is only as big as the content around it, so a click
// outside both contents lands on the backdrop of the outer one.
describe("a click on the backdrop of an overlay with another one open inside", () => {
  const dismissable = combinations.filter(
    ({ outer, inner }) => outer !== "alert-dialog" && inner !== "alert-dialog",
  );

  it.each(dismissable)("closes only the $inner in a $outer", async ({ outer, inner }) => {
    await mountNested(outer, inner);
    const events = closeEvents();

    byId("outer-backdrop").click();
    expect(state("inner-content")).toBe("closed");
    expect(state("outer-content")).toBe("open");
    expect(events).toEqual([closeEventOf(inner, "inner")]);
    expect(document.activeElement?.id).toBe("inner-trigger");

    byId("outer-backdrop").click();
    expect(state("outer-content")).toBe("closed");
    expect(events).toEqual([closeEventOf(inner, "inner"), closeEventOf(outer, "outer")]);
  });

  it.each(["dialog", "drawer"])(
    "closes nothing while an alert dialog is open in a %s",
    async (outer) => {
      await mountNested(outer, "alert-dialog");
      const events = closeEvents();

      byId("outer-backdrop").click();
      expect(state("inner-content")).toBe("open");
      expect(state("outer-content")).toBe("open");
      expect(events).toEqual([]);
    },
  );

  it("closes the one on top of three", async () => {
    await mount(
      overlay("dialog", "outer", overlay("drawer", "middle", overlay("dialog", "inner"))),
    );
    ["outer", "middle", "inner"].forEach(open);

    byId("outer-backdrop").click();
    expect(["outer", "middle", "inner"].map((id) => state(`${id}-content`))).toEqual([
      "open",
      "open",
      "closed",
    ]);
  });
});

describe.each(combinations)(
  "a $outer that closes with a $inner open inside",
  ({ outer, inner }) => {
    it("closes the inner one first", async () => {
      await mountNested(outer, inner);
      const events = closeEvents();

      close("outer");
      expect(state("inner-content")).toBe("closed");
      expect(state("inner-backdrop")).toBe("closed");
      expect(state("outer-content")).toBe("closed");
      expect(events).toEqual([closeEventOf(inner, "inner"), closeEventOf(outer, "outer")]);
    });

    it("leaves no focus trap and no scroll lock, and gives focus back to its opener", async () => {
      await mountNested(outer, inner);

      close("outer");
      expect(document.querySelector("[data-hp-focus-trap]")).toBeNull();
      expect(document.body.style.overflow).toBe("");
      expect(document.activeElement?.id).toBe("outer-trigger");
    });

    it("opens again without the inner one", async () => {
      await mountNested(outer, inner);

      close("outer");
      open("outer");
      expect(state("outer-content")).toBe("open");
      expect(state("inner-content")).toBe("closed");
    });
  },
);

const isPageLocked = () => document.body.style.overflow === "hidden";
const pressEscape = () =>
  document.activeElement!.dispatchEvent(
    new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
  );
const closeButton: Record<string, string> = {
  dialog: "hp-dialog-close",
  "alert-dialog": "hp-alert-dialog-cancel",
  drawer: "hp-drawer-close",
};

describe.each(combinations)("a $inner that closes in a $outer", ({ outer, inner }) => {
  const ways: [string, () => void][] = [
    ["its method", () => close("inner")],
    [
      "its close button",
      () => {
        const button = document.createElement(closeButton[inner]);
        byId("inner-content").appendChild(button);
        button.click();
      },
    ],
  ];
  if (inner !== "alert-dialog") {
    ways.push(["Escape", pressEscape], ["its backdrop", () => byId("inner-backdrop").click()]);
  }

  it.each(ways)("leaves the outer one open and the page locked, by %s", async (_, closeInner) => {
    await mountNested(outer, inner);
    closeInner();
    expect(state("inner-content")).toBe("closed");
    expect(state("outer-content")).toBe("open");
    expect(isPageLocked()).toBe(true);
    expect(document.activeElement?.id).toBe("inner-trigger");

    close("outer");
    expect(isPageLocked()).toBe(false);
  });

  it("keeps the page locked when they are side by side, whichever closes first", async () => {
    for (const [first, last] of [
      ["outer", "inner"],
      ["inner", "outer"],
    ]) {
      await mount(overlay(outer, "outer") + overlay(inner, "inner"));
      open("outer");
      open("inner");
      close(first);
      expect(isPageLocked()).toBe(true);
      close(last);
      expect(isPageLocked()).toBe(false);
    }
  });
});

it.each(kinds)("Escape closes nothing with an alert dialog open in a %s", async (outer) => {
  await mountNested(outer, "alert-dialog");
  const events = closeEvents();
  pressEscape();
  expect(state("inner-content")).toBe("open");
  expect(state("outer-content")).toBe("open");
  expect(isPageLocked()).toBe(true);
  expect(events).toEqual([]);
});

const threeLevels = combinations.flatMap((pair) => kinds.map((top) => ({ ...pair, top })));

it.each(threeLevels)(
  "closes one level at a time with a $top in a $inner in a $outer",
  async ({ outer, inner, top }) => {
    await mount(overlay(outer, "outer", overlay(inner, "inner", overlay(top, "top"))));
    const ids = ["outer", "inner", "top"];
    for (const id of ids) {
      byId(`${id}-trigger`).focus();
      byId(`${id}-trigger`).click();
    }

    const kindOf: Record<string, string> = { outer, inner, top };
    const openIds = () => ids.filter((id) => state(`${id}-content`) === "open");
    while (ids.length) {
      expect(openIds()).toEqual(ids);
      expect(isPageLocked()).toBe(true);
      const id = ids.at(-1)!;
      pressEscape();
      if (kindOf[id] === "alert-dialog") {
        expect(openIds()).toEqual(ids);
        close(id);
      }
      expect(state(`${id}-content`)).toBe("closed");
      ids.pop();
    }
    expect(isPageLocked()).toBe(false);
  },
);

describe.each(kinds)("the parts of a %s with another one in its content", (kind) => {
  // Each backdrop and trigger comes after the content, so the ones of the nested overlay
  // are the first in the markup.
  function mountParts() {
    const nested = (id: string, inside = "") => `
      <hp-${kind} id="${id}">
        <hp-${kind}-content id="${id}-content">${inside}</hp-${kind}-content>
        <hp-${kind}-backdrop id="${id}-backdrop"></hp-${kind}-backdrop>
        <hp-${kind}-trigger id="${id}-trigger">Open</hp-${kind}-trigger>
      </hp-${kind}>`;
    return mount(nested("outer", nested("inner")));
  }

  it("opens its own content and backdrop from its own trigger", async () => {
    await mountParts();
    byId("outer-trigger").click();
    expect(state("outer-content")).toBe("open");
    expect(state("outer-backdrop")).toBe("open");
    expect(byId("outer-trigger").getAttribute("aria-expanded")).toBe("true");
    expect(state("inner-content")).toBe("closed");
    expect(state("inner-backdrop")).toBe("closed");
    expect(byId("inner-trigger").getAttribute("aria-expanded")).not.toBe("true");
  });

  it("leaves the trigger of the nested one to the nested one", async () => {
    await mountParts();
    byId("inner-trigger").click();
    expect(state("inner-content")).toBe("open");
    expect(state("inner-backdrop")).toBe("open");
    expect(state("outer-content")).toBe("closed");
  });
});

// Not the alert dialog: it does not close from its backdrop.
describe.each(["dialog", "drawer"])(
  "the backdrop of a %s with another one in its content",
  (kind) => {
    it("closes it when it comes after the content", async () => {
      const nested = (id: string, inside = "") => `
      <hp-${kind} id="${id}">
        <hp-${kind}-content id="${id}-content">${inside}</hp-${kind}-content>
        <hp-${kind}-backdrop id="${id}-backdrop"></hp-${kind}-backdrop>
      </hp-${kind}>`;
      await mount(nested("outer", nested("inner")));
      open("outer");
      byId("outer-backdrop").click();
      expect(state("outer-content")).toBe("closed");
      expect(state("outer-backdrop")).toBe("closed");
    });
  },
);
