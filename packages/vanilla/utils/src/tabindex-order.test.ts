/// <reference types="vite/client" />
import { describe, expect, it, vi } from "vitest";

// hp-toolbar tells the tabindex that a component gives itself from the one that the author
// wrote by their order: a component writes `data-hp-component` first. Every package and
// every page of the docs is loaded here, so a new component is checked as soon as it has
// a page with an example.

// The definitions are held back, so that the first test can define the elements with the
// markup already in the document. happy-dom then puts a new element in the place of each
// one, tag by tag, in the order of the definitions.
type Definition = Parameters<CustomElementRegistry["define"]>;
const held: Definition[] = [];
const define = customElements.define.bind(customElements);
vi.spyOn(customElements, "define").mockImplementation((...definition) => {
  // A package that builds on another one loads the same element again
  if (!held.some(([tag]) => tag === definition[0])) held.push(definition);
});
const loaders = import.meta.glob<unknown>("../../*/src/index.ts");
for (const path of Object.keys(loaders)) if (!path.includes("/utils/")) await loaders[path]();

// happy-dom connects the elements of a tree that is appended from the last level up. A
// browser goes in tree order, so a container connects while its parts are there and have
// not connected yet. While this is set, the callbacks wait to be run in that order. They
// are replaced before the definition, which is when happy-dom reads them.
let waiting: Map<Element, () => void> | null = null;

function defineAll() {
  for (const [tag, element, options] of held.splice(0)) {
    const connected = element.prototype.connectedCallback as () => void;
    element.prototype.connectedCallback = function (this: HTMLElement) {
      if (waiting) waiting.set(this, () => connected.call(this));
      else connected.call(this);
    };
    define(tag, element, options);
  }
}

function appendInTreeOrder(root: Element, tree: Node, beforeConnect?: (el: Element) => void) {
  const callbacks = (waiting = new Map());
  root.appendChild(tree);
  waiting = null;
  for (const el of root.querySelectorAll("*")) {
    beforeConnect?.(el);
    callbacks.get(el)?.();
  }
}

/**
 * Appends the tree as a browser upgrades it: in tree order, and each element hears of its
 * attributes when it is in the document, before its connectedCallback runs.
 */
function appendAndUpgrade(root: Element, tree: DocumentFragment) {
  const attributes = new Map<Element, Attr[]>();
  for (const el of tree.querySelectorAll("*")) {
    if (!customElements.get(el.localName)) continue;
    attributes.set(el, [...el.attributes]);
    for (const { name } of attributes.get(el)!) el.removeAttribute(name);
  }
  appendInTreeOrder(root, tree, (el) => {
    for (const { name, value } of attributes.get(el) ?? []) el.setAttribute(name, value);
  });
}

const template = (html: string) => {
  const element = document.createElement("template");
  element.innerHTML = html;
  return element.content;
};

/** Appends a copy of `source` as the parser does: with its attributes, before its children. */
function parseInto(parent: Node, source: Node) {
  if (!(source instanceof Element)) return void parent.appendChild(source.cloneNode());
  const el = document.createElement(source.localName);
  for (const { name, value } of source.attributes) el.setAttribute(name, value);
  parent.appendChild(el);
  for (const child of source.childNodes) parseInto(el, child);
}

// How the markup of an example reaches the document
const ORDERS: Record<string, (root: HTMLElement, html: string) => void> = {
  "the parser, each element before its children": (root, html) => {
    for (const node of template(html).childNodes) parseInto(root, node);
  },
  "a tree appended at once, as a framework does": (root, html) => {
    appendInTreeOrder(root, template(html));
  },
  "innerHTML, each element upgraded once it is in the document": (root, html) => {
    appendAndUpgrade(root, template(html));
  },
  "the parts connected before their container": (root, html) => {
    root.appendChild(template(html));
  },
};

const pages = import.meta.glob<string>("../../../../apps/docs/components/*.md", {
  query: "?raw",
  import: "default",
  eager: true,
});

/** The first examples of each page, without the tabindex that an example may write. */
const examples = Object.entries(pages).map(([path, markdown]) => {
  const blocks = [...markdown.matchAll(/```html\n([\s\S]*?)```/g)]
    .map(([, html]) => html.replace(/<(script|style)[\s\S]*?<\/\1>/g, ""))
    .filter((html) => html.includes("<hp-"));
  const html = blocks
    .slice(0, 3)
    .join("\n")
    .replace(/\stabindex="[^"]*"/g, "");
  return { page: path.split("/").pop()!.replace(".md", ""), html };
});

// A part that the examples of its page do not show with a tabindex
examples.push({
  page: "callout, dismissible",
  html: `<hp-callout dismissible>Saved<hp-callout-dismiss>Close</hp-callout-dismiss></hp-callout>`,
});

/**
 * The elements whose tabindex comes before `data-hp-component`, and why hp-toolbar is not
 * misled by each. Do not add to this list: write `data-hp-component` first, and let a
 * container wait until its parts have connected.
 */
const KNOWN: Record<string, string> = {
  // The container runs the roving tabindex of its parts and writes it before they connect
  "hp-tab": "role tab, not an item of hp-toolbar",
  "hp-stepper-item": "role tab, not an item of hp-toolbar",
  "hp-tag": "role row, not an item of hp-toolbar",
  "hp-tree-item": "role treeitem, not an item of hp-toolbar",
  "hp-radio": "in a radiogroup, where hp-toolbar does not read the order",
  "hp-dropdown-menu-item": "tabindex -1, in a menu",
  // The item writes its tabindex before its own `data-hp-component`
  "hp-menubar-item": "tabindex -1, in a menu",
  "hp-menubar-checkbox-item": "tabindex -1, in a menu",
  "hp-menubar-radio-item": "tabindex -1, in a menu",
  // The root makes its panel, its list or its handle focusable
  "hp-dropdown-menu-content": "tabindex -1, role menu",
  "hp-context-menu-content": "tabindex -1, role menu",
  "hp-command-list": "tabindex -1",
  "hp-resizable-handle": "role separator, not an item of hp-toolbar",
  // Syncs when it hears of `href`, which on upgrade comes before connectedCallback
  "hp-breadcrumb-link": "role link, not an item of hp-toolbar",
  // NOT COVERED: hp-callout writes the tabindex of its button. Inside hp-toolbar, the button
  // is taken as the tab stop that the author chose.
  "hp-callout-dismiss": "not covered",
  // NOT COVERED either, and not found by these tests: hp-menubar-trigger, when its menubar
  // is inserted with innerHTML or defined before it. The menubar writes the tabindex of a
  // trigger that is not upgraded yet, which happy-dom cannot reproduce.
};

const settle = async () => {
  for (let i = 0; i < 3; i++) {
    await new Promise((resolve) => setTimeout(resolve));
    await new Promise(requestAnimationFrame);
  }
};

/** The tags inside `root` whose tabindex comes before `data-hp-component`. */
function tabindexFirst(root: Element): string[] {
  const tags = new Set<string>();
  for (const el of root.querySelectorAll("[tabindex][data-hp-component]")) {
    const names = el.getAttributeNames();
    if (names.indexOf("tabindex") < names.indexOf("data-hp-component")) tags.add(el.localName);
  }
  return [...tags].sort();
}

const found = new Set<string>();

/** Fails on an element that is not in the list of known cases. */
function check(root: Element) {
  const tags = tabindexFirst(root);
  for (const tag of tags) found.add(tag);
  expect(tags.filter((tag) => !(tag in KNOWN))).toEqual([]);
}

describe("order of data-hp-component and tabindex", () => {
  it("loads all the packages and the pages", () => {
    expect(held.length).toBeGreaterThan(100);
    expect(examples.length).toBeGreaterThan(40);
    expect(examples.find(({ page }) => page === "button")!.html).toContain("<hp-button");
  });

  it("holds when the elements are defined after the markup is in the document", async () => {
    const root = document.createElement("div");
    root.innerHTML = examples.map(({ html }) => html).join("\n");
    document.body.append(root);
    defineAll();
    await settle();

    expect(root.querySelector("hp-button")?.getAttribute("tabindex")).toBe("0");
    check(root);
    root.remove();
  });

  describe.each(Object.keys(ORDERS))("with %s", (order) => {
    it.each(examples)("holds in the examples of $page", async ({ html }) => {
      defineAll();
      const root = document.createElement("div");
      document.body.append(root);
      ORDERS[order](root, html);
      await settle();

      check(root);
      root.remove();
    });
  });

  it("has no entry in the list of known cases that is not one anymore", () => {
    expect([...found].sort()).toEqual(Object.keys(KNOWN).sort());
  });
});
