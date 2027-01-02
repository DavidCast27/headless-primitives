import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { HeadlessElement } from "./headless-element.js";
import * as current from "./parts.js";
import { ensureId, ownPart, ownParts, Parts, reportPart, setReference } from "./parts.js";

type Copy = typeof current;

/** Another copy of the module, as another package brings. */
let other: Copy;

/**
 * A component with its parts. `names` are `x-trigger` and `x-item`, which report, and the plain
 * elements that it observes are `<button>` and `<old-part>`. It also observes `x-entry`, which
 * reports.
 */
class Root extends HTMLElement {
  copy: Copy = current;
  changes = 0;
  /** Runs in `onChange`, as the component that writes on its parts. */
  write: (() => void) | null = null;
  parts: Parts | null = null;

  connectedCallback() {
    this.parts ??= new this.copy.Parts({
      root: this,
      names: ["x-trigger", "x-item"],
      observed: this.hasAttribute("observes") ? ["button", "old-part", "x-entry"] : [],
      onChange: () => {
        this.changes++;
        this.write?.();
      },
    });
    this.parts.connect();
  }

  disconnectedCallback() {
    this.parts?.disconnect();
  }

  /** The changes since the last call. */
  take() {
    const { changes } = this;
    this.changes = 0;
    return changes;
  }
}

/**
 * While an element connects, happy-dom still gives the last answer of querySelectorAll() on the
 * elements around it, which does not have it. Writing on one makes it read again, as a browser.
 */
function forgetQueries(part: HTMLElement) {
  for (let around = part.parentElement; around; around = around.parentElement) {
    around.toggleAttribute("data-written");
  }
}

class Part extends HTMLElement {
  copy: Copy = current;
  connectedCallback() {
    forgetQueries(this);
    this.copy.reportPart(this);
  }
  disconnectedCallback() {
    this.copy.reportPart(this);
  }
}

beforeAll(async () => {
  customElements.define("x-root", Root);
  customElements.define("x-group", class extends Root {});
  customElements.define("x-trigger", Part);
  customElements.define("x-item", class extends Part {});
  customElements.define("x-entry", class extends Part {});
  customElements.define("x-title", class extends HeadlessElement {});
  vi.resetModules();
  other = await import("./parts.js");
  expect(other.Parts).not.toBe(Parts);
});

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

const byId = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as unknown as T;
const create = <T extends HTMLElement = HTMLElement>(tag: string, id = "") =>
  Object.assign(document.createElement(tag), id ? { id } : {}) as unknown as T;
/** Long enough for the microtasks and the observers. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 5));

async function mount(html: string, id = "root") {
  document.body.innerHTML = html;
  await settle();
  const root = byId<Root>(id);
  root.take();
  return root;
}

const names = (elements: Iterable<Element>) => Array.from(elements, (element) => element.id);

describe("ownPart and ownParts", () => {
  const NESTED = `
    <x-root id="outer">
      <div><x-root id="inner"><x-item id="nested"></x-item></x-root></div>
      <div><x-item id="first"></x-item></div>
      <x-item id="second"></x-item>
    </x-root>`;

  it("leave out the parts of one of the same kind inside, also when they come first", async () => {
    const outer = await mount(NESTED, "outer");
    expect(names(ownParts(outer, "x-item"))).toEqual(["first", "second"]);
    expect(names(ownParts(byId("inner"), "x-item"))).toEqual(["nested"]);
    expect(ownPart(outer, "x-item")?.id).toBe("first");
  });

  it("return nothing when only a nested one has the part", async () => {
    const root = await mount(`<x-root id="root"><x-root><x-item></x-item></x-root></x-root>`);
    expect(ownParts(root, "x-item")).toEqual([]);
    expect(ownPart(root, "x-item")).toBeNull();
  });

  it("take the parts inside a component of another kind", async () => {
    const root = await mount(
      `<x-root id="root"><x-group><x-item id="a"></x-item></x-group></x-root>`,
    );
    expect(names(ownParts(root, "x-item"))).toEqual(["a"]);
  });

  it("take a selector, for plain elements", async () => {
    const root = await mount(
      `<x-root id="root"><input id="a" type="text"><input type="hidden"><select id="b"></select></x-root>`,
    );
    expect(names(ownParts(root, "input:not([type='hidden']), select"))).toEqual(["a", "b"]);
  });

  it("give the outer one a nested root that is its part, and not what it has inside", async () => {
    const root = await mount(
      `<x-root id="root"><x-root id="a"><x-root id="b"></x-root></x-root></x-root>`,
    );
    expect(names(ownParts(root, "x-root"))).toEqual(["a"]);
  });
});

const UUID = "0f8fad5b-d9cb-469f-a165-70867728950e";

describe("ensureId", () => {
  it("gives a plain element an id, and always the same one", () => {
    const button = create("button");
    const id = ensureId(button);
    expect(id).toMatch(/^hp-[\da-f-]{36}$/);
    expect(button.id).toBe(id);
    expect(ensureId(button)).toBe(id);
    button.removeAttribute("id");
    expect(ensureId(button)).toBe(id);
  });

  it("gives an element of ours the one of its hpId", () => {
    const title = create<HeadlessElement>("x-title");
    expect(ensureId(title)).toBe(title.hpId);
  });

  it.each([
    "mine",
    "hp-settings",
    "hp-12345678-panel",
    UUID,
    `my-${UUID}`,
    `row-hp-${UUID}`,
    `hp-${UUID}-of-mine`,
    // With a value of the author. An accordion copied with it repeats the value too.
    "hp-accordion-content-shipping",
  ])("keeps the id %s of the author, also in a copy", (id) => {
    const element = create("div", id);
    expect(ensureId(element)).toBe(id);
    expect(ensureId(element.cloneNode() as HTMLElement)).toBe(id);
  });

  it("writes nothing on an element that has its id", () => {
    const button = create("button");
    ensureId(button);
    const set = vi.spyOn(button, "setAttribute");
    ensureId(button);
    expect(set).not.toHaveBeenCalled();
  });

  it("takes one that the author writes later, and gives the generated one back after it", () => {
    const button = create("button");
    const id = ensureId(button);
    button.id = "mine";
    expect(ensureId(button)).toBe("mine");
    button.id = "";
    expect(ensureId(button)).toBe(id);
  });

  it.each(["button", "x-title"])("gives a copy of a <%s> its own id", (tag) => {
    const original = create(tag);
    const id = ensureId(original);

    const clone = original.cloneNode(true) as HTMLElement;
    expect(clone.id).toBe(id);
    expect(ensureId(clone)).not.toBe(id);
    // Also a copy of the copy, and one that is inside the original.
    const second = clone.cloneNode(true) as HTMLElement;
    original.append(second);
    expect(new Set([id, clone.id, ensureId(second)]).size).toBe(3);

    const holder = create("div");
    holder.innerHTML = original.outerHTML;
    expect(ensureId(holder.firstElementChild as HTMLElement)).not.toBe(id);
    expect(ensureId(original)).toBe(id);
  });

  it("gives the original its id when it comes back after its copy", () => {
    const original = create("button");
    const id = ensureId(original);
    const clone = original.cloneNode() as HTMLElement;
    document.body.append(clone);
    ensureId(clone);
    document.body.append(original);
    expect(original.id).toBe(id);
    expect(clone.id).not.toBe(id);
  });

  // What the published versions write: an id of a part, of the root around it, or the two.
  const released = [
    `hp-${UUID}`,
    `hp-dialog-content-hp-${UUID}`,
    `hp-alert-dialog-description-hp-${UUID}`,
    `hp-select-item-hp-${UUID}`,
    `hp-tooltip-hp-${UUID}`,
    `hp-collapsible-trigger-hp-${UUID}`,
    `hp-accordion-content-hp-${UUID}`,
    `hp-navigation-menu-content-hp-${UUID}`,
    `hp-scroll-area-viewport-hp-${UUID}`,
    `hp-field-hp-${UUID}-label`,
    `hp-field-hp-${UUID}-description`,
    `hp-field-hp-${UUID}-error`,
    `hp-field-hp-${UUID}-control`,
    `hp-${UUID}-fieldset-legend`,
    `hp-${UUID}-label`,
  ];

  it.each(released)("replaces a copied %s of a published version", (id) => {
    expect(ensureId(create("div", id))).not.toBe(id);
  });

  it("keeps the one that a published version gave to the element itself", () => {
    const title = create<HeadlessElement>("x-title");
    title.id = `hp-dialog-title-${title.hpId}`;
    expect(ensureId(title)).toBe(`hp-dialog-title-${title.hpId}`);
    const clone = title.cloneNode() as HTMLElement;
    expect(ensureId(clone)).not.toBe(title.id);
  });

  it("keeps the one that another copy of this package generated", () => {
    for (const element of [create("button"), create("x-title")]) {
      const id = other.ensureId(element);
      expect(ensureId(element)).toBe(id);
      const clone = element.cloneNode() as HTMLElement;
      const own = ensureId(clone);
      expect(own).not.toBe(id);
      expect(other.ensureId(clone)).toBe(own);
    }
  });

  it("keeps the one that an element got before its tag was defined", () => {
    const element = create<HTMLElement & { hpId?: string }>("x-later");
    const id = ensureId(element);
    element.hpId = `hp-${UUID}`;
    expect(ensureId(element)).toBe(id);
  });
});

describe("setReference", () => {
  const CONTROLS = "aria-controls";

  it("names the target, which gets an id if it has none", () => {
    const [trigger, content] = [create("button"), create("div")];
    setReference(trigger, CONTROLS, content);
    expect(content.id).toBeTruthy();
    expect(trigger.getAttribute(CONTROLS)).toBe(content.id);
  });

  it("writes only a change", () => {
    const [trigger, content] = [create("button"), create("div")];
    setReference(trigger, CONTROLS, content);
    const set = vi.spyOn(trigger, "setAttribute");
    setReference(trigger, CONTROLS, content);
    expect(set).not.toHaveBeenCalled();
    content.id = "mine";
    setReference(trigger, CONTROLS, content);
    expect(trigger.getAttribute(CONTROLS)).toBe("mine");
  });

  it("replaces the one of the author while there is a target", () => {
    const trigger = create("button");
    trigger.setAttribute(CONTROLS, "region");
    setReference(trigger, CONTROLS, create("div", "content"));
    expect(trigger.getAttribute(CONTROLS)).toBe("content");
  });

  it("removes what it wrote when there is no target, and leaves what the author wrote", () => {
    const trigger = create("button");
    setReference(trigger, CONTROLS, create("div", "content"));
    setReference(trigger, "aria-labelledby", create("div", "title"));
    setReference(trigger, CONTROLS, null);
    expect(trigger.hasAttribute(CONTROLS)).toBe(false);
    expect(trigger.getAttribute("aria-labelledby")).toBe("title");

    trigger.setAttribute(CONTROLS, "content");
    setReference(trigger, CONTROLS, null);
    expect(trigger.getAttribute(CONTROLS)).toBe("content");
  });

  it("removes what another copy of this package wrote", () => {
    const trigger = create("button");
    other.setReference(trigger, CONTROLS, create("div", "content"));
    setReference(trigger, CONTROLS, undefined);
    expect(trigger.hasAttribute(CONTROLS)).toBe(false);
  });

  it("corrects the reference of a copy, with a target and without one", () => {
    const original = create("div");
    original.append(create("button"), create("section"));
    const link = (root: Element, hasTarget = true) => {
      const [trigger, content] = Array.from(root.children) as HTMLElement[];
      setReference(trigger, CONTROLS, hasTarget ? content : null);
      return [trigger.getAttribute(CONTROLS), content.id];
    };
    const [id] = link(original);

    const linked = original.cloneNode(true) as HTMLElement;
    const [controls, content] = link(linked);
    expect(controls).toBe(content);
    expect(controls).not.toBe(id);

    expect(link(original.cloneNode(true) as HTMLElement, false)[0]).toBeNull();
    expect(link(original)).toEqual([id, id]);
  });

  it("leaves in a copy a reference to an id of the author, which could be the author's", () => {
    const trigger = create("button");
    setReference(trigger, CONTROLS, create("div", "mine"));
    const clone = trigger.cloneNode() as HTMLElement;
    setReference(clone, CONTROLS, null);
    expect(clone.getAttribute(CONTROLS)).toBe("mine");
  });
});

describe("Parts, with parts that report", () => {
  it("tells at once of a part that arrives, is replaced or leaves", async () => {
    const root = await mount(`<x-root id="root"><div id="deep"></div></x-root>`);
    const trigger = create("x-trigger");
    byId("deep").append(trigger);
    expect(root.take()).toBe(1);

    const seen: unknown[] = [];
    root.write = () => seen.push(ownPart(root, "x-trigger"));
    const next = create("x-trigger");
    trigger.replaceWith(next);
    expect(seen.at(-1)).toBe(next);

    next.remove();
    expect(seen.at(-1)).toBeNull();
    await settle();
    expect(seen).not.toContain(trigger);
  });

  it("tells of a part that arrives or leaves inside another element", async () => {
    const root = await mount(`<x-root id="root"></x-root>`);
    const wrapper = create("div");
    wrapper.append(create("x-item"));
    root.append(wrapper);
    expect(root.take()).toBe(1);
    wrapper.remove();
    expect(root.take()).toBe(1);
  });

  it("tells once of many that arrive together, and of many that leave together", async () => {
    const root = await mount(`<x-root id="root"></x-root>`);
    const wrapper = create("div");
    wrapper.innerHTML = "<x-item></x-item>".repeat(50);
    root.append(wrapper);
    expect(root.take()).toBe(1);
    // The others connected after the component read them.
    await settle();
    expect(root.take()).toBeLessThanOrEqual(1);

    wrapper.remove();
    expect(root.take()).toBe(1);
    await settle();
    expect(root.take()).toBe(0);
  });

  it("reads the whole root a few times, and not for each part that arrives or leaves", async () => {
    const root = await mount(`<x-root id="root"></x-root>`);
    const items = Array.from({ length: 200 }, () => create("x-item"));
    const queries = vi.spyOn(root, "querySelectorAll");
    const checks = vi.spyOn(Element.prototype, "closest");
    for (const item of items) root.append(item);
    expect(root.take()).toBe(200);
    for (const item of items.slice(0, 100)) item.remove();
    for (const item of items.slice(100).reverse()) item.remove();
    expect(root.take()).toBe(200);
    expect(queries.mock.calls.length).toBeLessThan(10);
    expect(checks.mock.calls.length).toBeLessThan(200 * 10);
  });

  it("tells once of many that leave together, also if they came in the opposite order", async () => {
    const root = await mount(`<x-root id="root"><div id="list"></div></x-root>`);
    const list = byId("list");
    for (let count = 0; count < 5; count++) list.prepend(create("x-item"));
    root.take();
    list.remove();
    expect(root.take()).toBe(1);
  });

  it("tells every root that the part left or reached, also when one of them throws", async () => {
    const first = await mount(
      `<x-root id="first"><x-item id="a"></x-item></x-root><x-root id="second"></x-root>`,
      "first",
    );
    const second = byId<Root>("second");
    const part = byId("a");
    Object.assign(part, { copy: { reportPart() {} } });
    second.append(part);
    first.write = () => {
      throw new Error("of the first");
    };
    expect(() => reportPart(part)).toThrow("of the first");
    expect([first.take(), second.take()]).toEqual([1, 1]);

    first.append(part);
    second.write = () => {
      throw new Error("of the second");
    };
    expect(() => reportPart(part)).toThrow(AggregateError);
    expect([first.take(), second.take()]).toEqual([1, 1]);
  });

  it("says nothing of the parts that it has when it connects: the component reads them", async () => {
    const root = create<Root>("x-root");
    root.innerHTML = `<x-trigger></x-trigger><x-item></x-item>`;
    document.body.append(root);
    expect(root.changes).toBe(0);
    await settle();
    expect(root.changes).toBe(0);
  });

  // A browser connects the root first, and then each part writes its own attributes. So it does
  // when it upgrades a page that was there. happy-dom does neither.
  it("tells once, in a microtask, when the parts that it has connect after it", async () => {
    const items = Array.from({ length: 50 }, (_, i) => `<x-item id="i${i}"></x-item>`).join("");
    const root = await mount(`<x-root id="root">${items}</x-root>`);
    for (const item of ownParts(root, "x-item")) reportPart(item);
    expect(root.changes).toBe(0);
    await Promise.resolve();
    expect(root.take()).toBe(1);
    await settle();
    expect(root.changes).toBe(0);
  });

  it("ignores the parts of one of the same kind inside", async () => {
    const outer = await mount(
      `<x-root id="root"><x-root id="inner"><x-item id="a"></x-item></x-root></x-root>`,
    );
    const inner = byId<Root>("inner");
    inner.take();
    inner.append(create("x-trigger", "b"));
    byId("a").remove();
    reportPart(byId("b"));
    await settle();
    expect(outer.changes).toBe(0);
    expect(inner.changes).toBe(3);
  });

  it("ignores an element that is not one of its parts", async () => {
    const root = await mount(`<x-root id="root"></x-root>`);
    const title = create("x-title");
    root.append(title);
    reportPart(title);
    await settle();
    expect(root.changes).toBe(0);
  });

  it("tells every component that the part belongs to", async () => {
    const root = await mount(`<x-root id="root"><x-group id="group"></x-group></x-root>`);
    const group = byId<Root>("group");
    group.append(create("x-item"));
    expect([root.changes, group.changes]).toEqual([1, 1]);
  });

  it("tells both roots when a part goes from one to the other", async () => {
    const first = await mount(
      `<x-root id="first"><x-item id="a"></x-item></x-root><x-root id="second"></x-root>`,
      "first",
    );
    const second = byId<Root>("second");
    second.append(byId("a"));
    expect([first.take(), second.take()]).toEqual([1, 1]);
    byId("a").remove();
    expect([first.take(), second.take()]).toEqual([0, 1]);
  });

  // A browser runs both callbacks of a part that moves when it is already in its new place.
  it("tells both roots also when the part reports only from its new place", async () => {
    const first = await mount(
      `<x-root id="first"><x-item id="a"></x-item></x-root><x-root id="second"></x-root>`,
      "first",
    );
    const second = byId<Root>("second");
    const part = byId("a");
    Object.assign(part, { copy: { reportPart() {} } });
    second.append(part);
    expect([first.changes, second.changes]).toEqual([0, 0]);

    reportPart(part);
    expect([first.take(), second.take()]).toEqual([1, 1]);
    reportPart(part);
    await settle();
    expect([first.take(), second.take()]).toEqual([0, 1]);
  });

  it("keeps the parts of a root that moves, and tells of no change", async () => {
    const root = await mount(
      `<x-root id="root"><x-trigger></x-trigger><x-item id="a"></x-item></x-root><div id="to"></div>`,
    );
    byId("to").append(root);
    expect(root.take()).toBe(0);
    await settle();
    expect(root.take()).toBe(0);
    byId("a").remove();
    expect(root.take()).toBe(1);
  });

  it("gives a clone its own record of its parts", async () => {
    const root = await mount(`<x-root id="root"><x-item class="a"></x-item></x-root>`);
    const clone = root.cloneNode(true) as Root;
    document.body.append(clone);
    clone.querySelector(".a")!.remove();
    expect([root.changes, clone.changes]).toEqual([0, 1]);
  });
});

describe("Parts, while the component writes", () => {
  it("is not called again for what the component writes on the parts that it has", async () => {
    const root = await mount(`<x-root id="root"><x-item id="a"></x-item></x-root>`);
    root.write = () => {
      reportPart(byId("a"));
      root.append(byId("a"));
    };
    root.append(create("x-item"));
    // The part that it moved left and came back.
    const { changes } = root;
    expect(changes).toBeGreaterThan(0);
    root.write = () => reportPart(byId("a"));
    root.take();
    root.append(create("x-item"));
    await settle();
    expect(root.changes).toBe(1);
  }, 1000);

  it("is called again, after it ends, when a part arrives meanwhile", async () => {
    const root = await mount(`<x-root id="root"></x-root>`);
    let depth = 0;
    const counts: number[] = [];
    root.write = () => {
      expect(++depth).toBe(1);
      counts.push(ownParts(root, "x-item").length);
      if (counts.length === 1) root.append(create("x-item"));
      depth--;
    };
    root.append(create("x-item"));
    expect(counts).toEqual([1, 2]);
  });

  it("works again after the component throws", async () => {
    const root = await mount(`<x-root id="root"></x-root>`);
    const part = create("x-item");
    Object.assign(part, { copy: { reportPart() {} } });
    root.append(part);
    root.write = () => {
      throw new Error("of the component");
    };
    expect(() => reportPart(part)).toThrow("of the component");
    root.write = null;
    root.take();
    root.append(create("x-item"));
    expect(root.changes).toBe(1);
  });
});

describe("Parts, with plain elements that it observes", () => {
  const HTML = `<x-root id="root" observes><div id="deep"><button id="a"></button></div></x-root>`;

  it("tells of one that arrives, is replaced, moves or leaves, once for each batch", async () => {
    const root = await mount(HTML);
    byId("deep").append(create("button"), create("button"));
    expect(root.changes).toBe(0);
    await settle();
    expect(root.take()).toBe(1);

    byId("a").replaceWith(create("button", "b"));
    await settle();
    expect(root.take()).toBe(1);

    root.append(byId("b"));
    await settle();
    expect(root.take()).toBe(1);

    byId("deep").remove();
    await settle();
    expect(root.take()).toBe(1);
  });

  // Each part of a long list would be one call, and each call reads the whole list.
  describe.each([
    ["this copy", () => current],
    ["another copy", () => other],
  ])("that report, from %s", (_name, copy) => {
    const entries = (count: number) =>
      Array.from({ length: count }, () => Object.assign(create<Part>("x-entry"), { copy: copy() }));
    async function calls(root: Root) {
      const atOnce = root.take();
      await settle();
      return [atOnce, root.take()];
    }

    it("tells once for each batch, in a microtask", async () => {
      const root = await mount(HTML);
      const list = entries(20);
      root.append(...list);
      expect(await calls(root)).toEqual([0, 1]);
      root.append(...list.slice(0, 5));
      expect(await calls(root)).toEqual([0, 1]);
      for (const entry of list) reportPart(entry);
      expect(await calls(root)).toEqual([0, 1]);
      for (const entry of list) entry.remove();
      expect(await calls(root)).toEqual([0, 1]);
    });

    it("tells once when they go to another root", async () => {
      const root = await mount(`${HTML}<x-root id="to" observes></x-root>`);
      const list = entries(20);
      root.append(...list);
      await calls(root);
      const to = byId<Root>("to");
      to.append(...list);
      expect([root.take(), to.take()]).toEqual([0, 0]);
      await settle();
      expect([root.take(), to.take()]).toEqual([1, 1]);
    });
  });

  it("tells once of markup that has many that report", async () => {
    document.body.innerHTML = `<x-root id="root" observes>${"<x-entry></x-entry>".repeat(50)}</x-root>`;
    const root = byId<Root>("root");
    expect(root.take()).toBe(0);
    await settle();
    expect(root.take()).toBe(1);
  });

  it("tells of a part of an older package, which does not report", async () => {
    const root = await mount(HTML);
    root.append(create("old-part"));
    await settle();
    expect(root.take()).toBe(1);
  });

  it("tells once of one that arrives with a part that reports", async () => {
    const root = await mount(HTML);
    root.append(create("button"));
    root.append(create("x-item"));
    expect(root.take()).toBe(1);
    await settle();
    expect(root.changes).toBe(0);
  });

  it("ignores the ones in another of the same kind, and elements that are not parts", async () => {
    const outer = await mount(
      `<x-root id="root" observes><x-root id="inner" observes><button id="a"></button></x-root></x-root>`,
    );
    const inner = byId<Root>("inner");
    inner.take();
    inner.append(create("button"));
    byId("a").remove();
    outer.append(create("p"), "text");
    await settle();
    expect(outer.changes).toBe(0);
    expect(inner.changes).toBe(1);
  });

  it("is not called again for what the component writes", async () => {
    const root = await mount(HTML);
    root.write = () => root.prepend(byId("a"));
    root.append(create("button"));
    await settle();
    expect(root.changes).toBe(1);
  });

  it("reads only what changed, and not the whole root, however big it is", async () => {
    const rows = "<li><span>row</span></li>".repeat(2000);
    const root = await mount(
      `<x-root id="root" observes><button></button><ul id="list">${rows}</ul></x-root>`,
    );
    const queries = vi.spyOn(root, "querySelectorAll");
    for (let i = 0; i < 20; i++) byId("list").append(create("li"));
    byId("list").firstElementChild!.remove();
    byId("list").append("text");
    await settle();
    expect(root.changes).toBe(0);
    expect(queries).not.toHaveBeenCalled();
    root.append(create("button"));
    await settle();
    expect(root.changes).toBe(1);
  });
});

describe("Parts, out of the document", () => {
  it("creates an observer only for plain elements, and ends it", async () => {
    const observe = vi.spyOn(MutationObserver.prototype, "observe");
    const disconnect = vi.spyOn(MutationObserver.prototype, "disconnect");
    await mount(`<x-root id="root"><x-item></x-item></x-root>`);
    byId("root").remove();
    expect(observe).not.toHaveBeenCalled();

    const root = await mount(`<x-root id="root" observes><button></button></x-root>`);
    expect(observe).toHaveBeenCalledTimes(1);
    root.remove();
    expect(disconnect).toHaveBeenCalledTimes(1);
    document.body.append(root);
    expect(observe).toHaveBeenCalledTimes(2);
  });

  it("does nothing for a root that leaves with its parts, or that changes while it is out", async () => {
    const root = await mount(
      `<x-root id="root" observes><x-item id="a"></x-item><button></button></x-root>`,
    );
    // What was waiting when it left is not told either.
    reportPart(byId("a"));
    root.append(create("button"));
    root.remove();
    root.append(create("x-item"), create("button"));
    root.querySelector("#a")!.remove();
    await settle();
    expect(root.changes).toBe(0);

    // It knows the ones that it has when it comes back.
    document.body.append(root);
    await settle();
    expect(root.changes).toBe(0);
    reportPart(root.querySelector("x-item")!);
    await settle();
    expect(root.take()).toBe(1);
    root.querySelector("x-item")!.remove();
    expect(root.changes).toBe(1);
  });

  // Its listeners on that part would open a component that is not on the page.
  it("tells a root that is out when one of its parts goes to another place", async () => {
    const root = await mount(`<x-root id="root"><x-trigger id="a"></x-trigger></x-root>`);
    const trigger = byId("a");
    root.remove();
    document.body.append(trigger);
    expect(root.take()).toBe(1);
    trigger.remove();
    document.body.append(trigger);
    expect(root.take()).toBe(0);
  });

  it("leaves nothing of the root on a part that left it, nor on a root that is out", async () => {
    const root = await mount(
      `<x-root id="root" observes><x-item id="a"></x-item><button id="b"></button></x-root>`,
    );
    const part = byId("a");
    const held = (element: object) =>
      Object.getOwnPropertySymbols(element)
        .filter((key) => Symbol.keyFor(key)?.startsWith("headless-primitives."))
        .flatMap((key) => (element as Record<symbol, unknown>)[key]);
    root.parts!.connect();
    expect(held(part)).toHaveLength(1);
    expect(held(root)).toHaveLength(1);
    // It could not tell a root that is out, and would keep it in memory.
    expect(held(byId("b"))).toEqual([]);
    part.remove();
    root.remove();
    expect(held(part)).toEqual([]);
    expect(held(root)).toEqual([]);
  });

  // The page can keep a part for longer than the component.
  it("does not keep a root in memory from a part", async () => {
    await mount(`<x-root id="root"><x-item id="a"></x-item></x-root>`);
    const key = Symbol.for("headless-primitives.partOf");
    const [held] = (byId("a") as unknown as Record<symbol, unknown[]>)[key];
    expect(held).toBeInstanceOf(WeakRef);
  });

  it("connects and disconnects once, however many times it is asked", async () => {
    const root = await mount(`<x-root id="root"></x-root>`);
    root.parts!.connect();
    root.append(create("x-item"));
    expect(root.take()).toBe(1);
    root.parts!.disconnect();
    root.parts!.disconnect();
    root.append(create("x-item"));
    expect(root.take()).toBe(0);
  });
});

describe("two copies of the package on a page", () => {
  it.each([
    ["root", "part"],
    ["part", "root"],
  ])("tell the %s and the %s about each other", async (older) => {
    document.body.innerHTML = `<div id="place"></div>`;
    const root = create<Root>("x-root");
    const part = create<Part>("x-item");
    (older === "root" ? root : part).copy = other;
    byId("place").append(root);
    root.append(part);
    expect(root.take()).toBe(1);

    // The root finds a part that is there before it, and knows when it leaves.
    root.remove();
    document.body.append(root);
    part.remove();
    expect(root.take()).toBe(1);
  });

  it("tell two roots of different copies about one part", async () => {
    const first = create<Root>("x-root");
    const second = create<Root>("x-root");
    second.copy = other;
    const part = create("x-item");
    document.body.append(first, second);
    first.append(part);
    first.take();
    second.append(part);
    expect([first.take(), second.take()]).toEqual([1, 1]);
  });

  it("leave alone a root of an older version, which finds its parts by itself", () => {
    const root = create("old-root");
    document.body.append(root);
    expect(() => root.append(create("x-item"))).not.toThrow();
  });

  it("find a part that does not report when the root connects", async () => {
    const root = create<Root>("x-root");
    const part = create("x-item");
    Object.assign(part, { copy: { reportPart() {} } });
    root.append(part);
    document.body.append(root);
    expect(ownPart(root, "x-item")).toBe(part);
  });
});
