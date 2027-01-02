import { beforeEach, describe, expect, it, vi } from "vitest";
import "./index.js";
import type { HeadlessCollapsible } from "./index.js";

const TRIGGER = "<hp-collapsible-trigger>More</hp-collapsible-trigger>";
const CONTENT = "<hp-collapsible-content>Text</hp-collapsible-content>";
const collapsible = (inside = TRIGGER + CONTENT, attributes = "") =>
  `<hp-collapsible ${attributes}>${inside}</hp-collapsible>`;

const frame = () => new Promise(requestAnimationFrame);
const html = (markup: string) => {
  const template = document.createElement("template");
  template.innerHTML = markup;
  return document.importNode(template.content, true).firstElementChild as HTMLElement;
};

/**
 * Appends to a connected element. While something connects, happy-dom repeats the last answer of
 * querySelectorAll() on the elements around it, unless something is written on them before.
 */
function append(parent: Element, ...parts: Element[]) {
  parent.toggleAttribute("data-written");
  parent.append(...parts);
}

/** The parts of `root`, which has nothing nested. */
const partsOf = (root: Element) => ({
  triggers: [...root.querySelectorAll<HTMLElement>("hp-collapsible-trigger")],
  content: root.querySelector<HTMLElement>("hp-collapsible-content")!,
});

/** The parts of `root` refer to each other and carry the state. */
function expectWorking(root: HeadlessCollapsible, open: boolean) {
  const { triggers, content } = partsOf(root);
  expect(content.id).not.toBe("");
  expect(triggers[0].id).not.toBe("");
  expect(content.getAttribute("aria-labelledby")).toBe(triggers[0].id);
  expect(content.getAttribute("data-state")).toBe(open ? "open" : "closed");
  for (const trigger of triggers) {
    expect(trigger.getAttribute("aria-controls")).toBe(content.id);
    expect(trigger.getAttribute("aria-expanded")).toBe(String(open));
  }
}

function expectNoRepeatedIds() {
  const ids = [...document.querySelectorAll("[id]")].map(({ id }) => id);
  expect(new Set(ids).size).toBe(ids.length);
}

async function mount(markup = collapsible()) {
  document.body.innerHTML = markup;
  await frame();
  return document.body.firstElementChild as HeadlessCollapsible;
}

beforeEach(() => document.body.replaceChildren());

describe("parts that arrive after the collapsible", () => {
  it.each(["", "open"])("get its state at once, one by one (%s)", async (attributes) => {
    const root = await mount(collapsible("", attributes));
    const content = html(CONTENT);
    append(root, content);
    expect(content.getAttribute("data-state")).toBe(attributes ? "open" : "closed");
    await frame();
    root.prepend(html(TRIGGER));
    expectWorking(root, Boolean(attributes));
    partsOf(root).triggers[0].click();
    expectWorking(root, !attributes);
  });

  it("get a state that is not in the attribute yet", async () => {
    const root = await mount(collapsible(""));
    root.open = true;
    append(root, html(TRIGGER), html(CONTENT));
    expectWorking(root, true);
  });

  it.each([null, undefined, ""])("are enabled when disabled is cleared with %j", async (value) => {
    const root = await mount(collapsible(undefined, "disabled"));
    Object.assign(root, { disabled: value });
    expect(root.disabled).toBe(false);
    expect((partsOf(root).triggers[0] as HTMLElement & { disabled: unknown }).disabled).toBe(false);
  });

  it("of a class that extends ours, with another tag name, work too", async () => {
    const Content = customElements.get("hp-collapsible-content")!;
    if (!customElements.get("my-content")) {
      customElements.define("my-content", class extends Content {});
    }
    const root = await mount(collapsible(TRIGGER));
    append(root, document.createElement("my-content"));
    const content = root.querySelector("my-content")!;
    expect(content.getAttribute("data-state")).toBe("closed");
    expect(partsOf(root).triggers[0].getAttribute("aria-controls")).toBe(content.id);
    root.open = true;
    expect(content.getAttribute("data-state")).toBe("open");
  });

  it.each([null, undefined, ""])("are closed when open is cleared with %j", async (value) => {
    const root = await mount(collapsible(undefined, "open"));
    Object.assign(root, { open: value });
    expectWorking(root, false);
    await frame();
    expect(root.open).toBe(false);
    expectWorking(root, false);
  });

  it("have the state that was set before the collapsible connected", () => {
    const root = html(collapsible()) as HeadlessCollapsible;
    root.open = true;
    document.body.append(root);
    expectWorking(root, true);
  });

  it("work inside another element", async () => {
    const root = await mount(collapsible(""));
    append(root, html(`<div><p>${TRIGGER}</p>${CONTENT}</div>`));
    expectWorking(root, false);
  });

  it("emit nothing", async () => {
    const root = await mount(collapsible("", "open"));
    const listener = vi.fn();
    for (const name of ["hp-open", "hp-close", "hp-change"]) root.addEventListener(name, listener);
    append(root, html(TRIGGER), html(CONTENT));
    partsOf(root).content.replaceWith(html(CONTENT));
    await frame();
    expect(listener).not.toHaveBeenCalled();
  });
});

describe("parts that replace others", () => {
  it.each([
    ["trigger", TRIGGER],
    ["content", CONTENT],
  ])("a new %s works at once, and repeats no id of the old one", async (name, markup) => {
    const root = await mount(collapsible(undefined, "open"));
    const old = root.querySelector<HTMLElement>(`hp-collapsible-${name}`)!;
    old.replaceWith(html(markup));
    expectWorking(root, true);
    document.body.append(old);
    expectNoRepeatedIds();
  });

  it("the old trigger does nothing any more", async () => {
    const root = await mount();
    const [old] = partsOf(root).triggers;
    old.replaceWith(html(TRIGGER));
    document.body.append(old);
    old.click();
    expect(root.open).toBe(false);
  });

  it("the references to one that leaves go with it, also with an id of the author", async () => {
    const root = await mount(
      collapsible(`<hp-collapsible-trigger id="mine"></hp-collapsible-trigger>
        <hp-collapsible-content id="panel"></hp-collapsible-content>`),
    );
    const {
      triggers: [trigger],
      content,
    } = partsOf(root);
    content.remove();
    expect(trigger.hasAttribute("aria-controls")).toBe(false);
    root.append(content);
    expectWorking(root, false);
    trigger.remove();
    expect(content.hasAttribute("aria-labelledby")).toBe(false);
  });

  it("a content with no trigger has an id, for a button of the page", async () => {
    const { content } = partsOf(await mount(collapsible(CONTENT)));
    expect(content.id).not.toBe("");
  });

  it("keeps an aria-labelledby of the author on a content with no trigger", async () => {
    const root = await mount(
      collapsible(`<hp-collapsible-content aria-labelledby="title"></hp-collapsible-content>`),
    );
    expect(partsOf(root).content.getAttribute("aria-labelledby")).toBe("title");
  });

  it.each(["", 'id="mine"'])(
    "a content that moves to a collapsible with no trigger has no label (%s)",
    async (attributes) => {
      const trigger = `<hp-collapsible-trigger ${attributes}></hp-collapsible-trigger>`;
      await mount(collapsible(trigger + CONTENT) + collapsible(""));
      const [first, second] = document.querySelectorAll<HeadlessCollapsible>("hp-collapsible");
      const { content } = partsOf(first);
      append(second, content);
      expect(content.hasAttribute("aria-labelledby")).toBe(false);
      append(second, html(TRIGGER));
      expectWorking(second, false);
      expectNoRepeatedIds();
    },
  );

  it("links the ones of two collapsibles that exchange them", async () => {
    await mount(collapsible() + collapsible(undefined, "open"));
    const [first, second] = document.querySelectorAll<HeadlessCollapsible>("hp-collapsible");
    const content = partsOf(first).content;
    first.append(partsOf(second).content);
    second.append(content);
    expectWorking(first, false);
    expectWorking(second, true);
    expectNoRepeatedIds();
  });
});

describe("a copy of a collapsible", () => {
  it.each(["", "open"])("has its own ids and works (%s)", async (attributes) => {
    const root = await mount(collapsible(undefined, attributes));
    const before = root.outerHTML;
    const copy = root.cloneNode(true) as HeadlessCollapsible;
    document.body.append(copy);
    expectWorking(copy, Boolean(attributes));
    expectNoRepeatedIds();
    partsOf(copy).triggers[0].click();
    expectWorking(copy, !attributes);
    await frame();
    expect(root.outerHTML).toBe(before);
  });

  it("keeps the ids of the author", async () => {
    const root = await mount(
      collapsible(`<hp-collapsible-trigger id="a"></hp-collapsible-trigger>
        <hp-collapsible-content id="b"></hp-collapsible-content>`),
    );
    const copy = root.cloneNode(true) as HeadlessCollapsible;
    document.body.append(copy);
    const { triggers, content } = partsOf(copy);
    expect([triggers[0].id, content.id]).toEqual(["a", "b"]);
  });

  it("of a trigger in the same collapsible does not repeat the id", async () => {
    const root = await mount();
    const [trigger] = partsOf(root).triggers;
    for (const add of ["after", "before"] as const) {
      trigger[add](trigger.cloneNode(true) as HTMLElement);
      expectWorking(root, false);
      expectNoRepeatedIds();
    }
  });

  it("of a content in the same collapsible does not repeat the id", async () => {
    const root = await mount();
    const { content } = partsOf(root);
    for (const add of ["after", "before"] as const) {
      content[add](content.cloneNode(true) as HTMLElement);
      expectWorking(root, false);
      expectNoRepeatedIds();
    }
  });

  it("of the first trigger, as the second of another, does not repeat the id", async () => {
    await mount(collapsible() + collapsible());
    const [first, second] = document.querySelectorAll<HeadlessCollapsible>("hp-collapsible");
    second.append(partsOf(first).triggers[0].cloneNode(true));
    expectWorking(first, false);
    expectWorking(second, false);
    expectNoRepeatedIds();
  });

  it("with no trigger has no label", async () => {
    const copy = (await mount()).cloneNode(true) as HeadlessCollapsible;
    partsOf(copy).triggers[0].remove();
    document.body.append(copy);
    expect(partsOf(copy).content.hasAttribute("aria-labelledby")).toBe(false);
  });

  it("keeps the one inside apart", async () => {
    const inner = collapsible(undefined, "open");
    const root = await mount(
      collapsible(`<hp-collapsible-content>${inner}</hp-collapsible-content>${TRIGGER}`),
    );
    document.body.append(root.cloneNode(true));
    await frame();
    expectNoRepeatedIds();
    const states = [...document.querySelectorAll("hp-collapsible-trigger")].map((each) =>
      each.getAttribute("aria-expanded"),
    );
    expect(states).toEqual(["true", "false", "true", "false"]);
  });
});

describe("a collapsible that moves", () => {
  it("keeps its ids and its state", async () => {
    const root = await mount(collapsible(undefined, "open"));
    const before = root.outerHTML;
    const box = document.body.appendChild(document.createElement("div"));
    box.append(root);
    await frame();
    expect(root.outerHTML).toBe(before);
  });

  it("writes nothing on its parts once it is out of the page", async () => {
    const root = await mount();
    const { content } = partsOf(root);
    root.remove();
    content.removeAttribute("data-state");
    await frame();
    expect(content.hasAttribute("data-state")).toBe(false);
    document.body.append(root);
    expect(content.getAttribute("data-state")).toBe("closed");
  });

  it("links a trigger that replaced another while it was out of the page", async () => {
    const root = await mount();
    const [old] = partsOf(root).triggers;
    root.remove();
    old.replaceWith(html(TRIGGER));
    document.body.append(old, root);
    expectWorking(root, false);
    expectNoRepeatedIds();
  });
});
