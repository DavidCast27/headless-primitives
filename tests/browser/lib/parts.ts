import { expect, type Locator, type Page } from "@playwright/test";
import type { PartsSubject } from "../subjects/parts.js";
import { loadPage } from "./page.js";

/**
 * Nothing moves by itself, and every part is in reach of the pointer. What is moved goes to the
 * same place, so that the pointer is still on it. A copy goes beside the original.
 */
const CSS = `
  * { box-sizing: border-box; transition: none !important; animation: none !important; }
  body { margin: 0; height: 720px; font: 14px/18px sans-serif; }
  #stage, #destination, #copies { position: absolute; top: 20px; width: 260px; }
  #stage, #destination { left: 20px; }
  #copies { left: 640px; }
  hp-tab, hp-toggle, hp-radio, hp-stepper-item { display: inline-block; }
  hp-menubar-content, hp-navigation-menu-content { background: #fff; }`;

/*
 * The next three run in the page, which has them as globals. They can use only each other.
 */

/** The component that `element` is a part of, also if it is in the content of another. */
const ownerOf = (element: Element) => element.closest('[data-part$="-root"]');

/** The name of a part. For an element that has none, the way to it from the nearest one. */
function nameOf(element: Element): string {
  const part = element.getAttribute("data-part");
  if (part) return part.replace(/^\w+-/, "");
  const parent = element.parentElement!;
  const same = [...parent.children].filter(
    (one) => one.localName === element.localName && !one.hasAttribute("data-part"),
  );
  const place = same.length > 1 ? `:${same.indexOf(element) + 1}` : "";
  return `${nameOf(parent)} > ${element.localName}${place}`;
}

function pictureOf(root: Element): Picture {
  const said = /^(role|tabindex|data-state|disabled|hidden|inert|for|aria-.*)$/;
  const references = /^(aria-(activedescendant|controls|describedby|labelledby|owns)|for)$/;
  const target = (id: string) => {
    const element = document.getElementById(id);
    if (!element) return "NOTHING";
    return ownerOf(element) === root ? `<${nameOf(element)}>` : "ANOTHER COMPONENT";
  };
  // Not with `getComputedStyle()`: in WebKit it can be out of date inside of `display: none`.
  const isHidden = (element: Element) => !element.checkVisibility({ visibilityProperty: true });

  const own = [root, ...root.querySelectorAll("*")].filter((element) => ownerOf(element) === root);
  const parts = own.map((element) => {
    // A modal has a `tabindex` only while it is open, and a copy of one that is open keeps it.
    const isModal = element.hasAttribute("aria-modal");
    const attributes = [...element.attributes]
      .filter(({ name }) => said.test(name) && !(isModal && name === "tabindex"))
      .map(({ name, value }) => {
        const ids = value.split(/\s+/).filter(Boolean);
        return `${name}=${references.test(name) ? ids.map(target).join(" ") : value}`;
      })
      .sort();
    if (element instanceof HTMLInputElement) attributes.push(`value=${element.value}`);
    if (isHidden(element)) attributes.push("(hidden)");
    return `${nameOf(element)}: ${attributes.join(" ")}`;
  });

  const events = (window as any).partEvents.filter(({ owner }: any) => owner === root);
  return { parts: parts.sort(), events: events.map(({ text }: any) => text) };
}

/** Goes before the components load, so that it sees all of their events. */
const IN_PAGE = `<script>{
  window.ownerOf = ${ownerOf};
  window.nameOf = ${nameOf};
  window.pictureOf = ${pictureOf};
  window.partEvents = [];
  // A part that has left the page can still send one.
  const lastOwners = new WeakMap();
  const dispatch = EventTarget.prototype.dispatchEvent;
  EventTarget.prototype.dispatchEvent = function (event) {
    // What the pointer passes over, and how many times there is a scroll, is not always the same.
    if (this instanceof Element && /^hp-(?!scroll$|highlight$)/.test(event.type)) {
      const detail = JSON.stringify(event.detail, (_, value) =>
        value instanceof Element ? "element" : value,
      );
      const text = event.type + " " + detail + " from " + nameOf(this);
      const owner = ownerOf(this) ?? lastOwners.get(this);
      lastOwners.set(this, owner);
      partEvents.push({ owner, text: text.replace(/hp-[\\da-f]{8}-[-\\da-f]{27}/g, "ID") });
    }
    return dispatch.call(this, event);
  };
}</script>`;

/** What a component looks like to its user, without what is different in two that are the same. */
export interface Picture {
  /** One line for each element: its name, its state, its ARIA and the parts that it refers to. */
  parts: string[];
  /** The events since the last `forgetEvents()`. */
  events: string[];
}

/**
 * One component on the page. Each of its parts has `data-part="<id>-<name>"`, which a copy has too,
 * so they are always looked for inside `scope`.
 */
export class PartsOnPage {
  readonly root: Locator;

  constructor(
    readonly page: Page,
    readonly subject: PartsSubject,
    scope = ":is(#stage, #destination)",
    readonly id = "outer",
  ) {
    this.root = page.locator(`${scope} [data-part="${id}-root"]`);
  }

  part(name: string) {
    if (name === "root") return this.root;
    return this.root.locator(`[data-part="${this.id}-${name}"]`);
  }

  /** What it looks like now. It says nothing of a component of the same kind inside of it. */
  picture(): Promise<Picture> {
    return this.root.evaluate((root) => (window as any).pictureOf(root));
  }

  /** What it looks like when it does not change any more: the same for 5 frames. */
  finalPicture(): Promise<Picture> {
    return this.root.evaluate(async (root) => {
      const { pictureOf } = window as any;
      let picture = pictureOf(root);
      for (let same = 0; same < 5; ) {
        await new Promise(requestAnimationFrame);
        const now = pictureOf(root);
        same = JSON.stringify(now) === JSON.stringify(picture) ? same + 1 : 0;
        picture = now;
      }
      return picture;
    });
  }

  /** Does step `index` of its subject, which it counts from 1, as the user does it. */
  async act(index: number) {
    await this.subject.steps[index - 1]!.act(this);
  }

  /** The parts that have lost the id that the author wrote. */
  changedIds() {
    return this.root.evaluate((root) =>
      [root, ...root.querySelectorAll("[data-part]")]
        .filter(({ id, dataset }: any) => id !== dataset.part)
        .map(({ id, dataset }: any) => `${dataset.part}: ${id}`),
    );
  }

  /** The value of its root. Most of them have none. */
  value() {
    return this.root.evaluate((root, name) => (root as any)[name], this.subject.value ?? "value");
  }
}

/** Where the component of the same kind goes. */
const SLOT = "<inner></inner>";
/** Where it goes to be before the trigger, if the order of the other parts says something. */
const EARLY_SLOT = "<early-inner></early-inner>";

interface Scene {
  /** Puts another one of the same kind inside. */
  nested?: boolean;
  /** What has the one inside goes before the trigger of the outer one. */
  isSlotFirst?: boolean;
  /** Every part has an id that the author wrote, and that is the same as its `data-part`. */
  hasIds?: boolean;
  /** Leaves the stage empty. `insertLate()` fills it. */
  isEmpty?: boolean;
}

function markupOf(subject: PartsSubject, scene: Scene, id = "outer"): string {
  const { nested, hasIds } = scene;
  const inner = nested ? markupOf(subject, { hasIds }, "inner") : "";
  const isEarly = Boolean(scene.isSlotFirst) && subject.markup.includes(EARLY_SLOT);
  return subject.markup
    .replace(SLOT, `<div @slot>${isEarly ? "" : inner}</div>`)
    .replace(EARLY_SLOT, `<div @early-slot>${isEarly ? inner : ""}</div>`)
    .replace(/ @([\w-]+)/g, ` data-part="${id}-$1"${hasIds ? ` id="${id}-$1"` : ""}`);
}

/** Runs before the components load. */
const SLOT_FIRST = `<script>{
  const trigger = document.querySelector('[data-part="outer-trigger"]');
  let holder = document.querySelector('[data-part="outer-slot"]');
  while (!holder.parentElement.contains(trigger)) holder = holder.parentElement;
  holder.parentElement.prepend(holder);
}</script>`;

/** Shows one in the page, in a document that had no other. */
export async function showParts(page: Page, subject: PartsSubject, scene: Scene = {}) {
  const isMoved =
    scene.isSlotFirst && !subject.isTriggerLast && !subject.markup.includes(EARLY_SLOT);
  await page.goto("about:blank");
  await loadPage(
    page,
    `<style>${CSS}${subject.css ?? ""}</style>${IN_PAGE}
    <div id="stage">${scene.isEmpty ? "" : markupOf(subject, scene)}</div>
    <div id="destination"></div>
    <div id="copies"></div>
    ${isMoved ? SLOT_FIRST : ""}`,
    [subject.package],
  );
  await nextFrames(page);
  if (scene.nested && subject.markup.includes(" @trigger")) {
    const isFirst = await page.evaluate(() => {
      const [inner, trigger] = ["inner-root", "outer-trigger"].map(
        (name) => document.querySelector(`[data-part="${name}"]`)!,
      );
      return Boolean(inner!.compareDocumentPosition(trigger!) & Node.DOCUMENT_POSITION_FOLLOWING);
    });
    if (isFirst !== Boolean(scene.isSlotFirst)) {
      throw new Error(`The one inside "${subject.name}" is on the other side of its trigger`);
    }
  }
  return new PartsOnPage(page, subject);
}

/** Connects the root of `subject` with nothing inside, and then gives it its parts. */
export async function insertLate(
  page: Page,
  subject: PartsSubject,
  way: "together" | "one by one",
) {
  await page.evaluate(
    async ({ markup, way }) => {
      const frames = async () => {
        for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
      };
      const template = document.createElement("template");
      template.innerHTML = markup;
      const addOneByOne = async (node: Node, parent: Element) => {
        const copy = document.importNode(node, false);
        parent.append(copy);
        if (copy instanceof Element) await frames();
        for (const child of node.childNodes) await addOneByOne(child, copy as Element);
      };
      const source = template.content.querySelector("[data-part]")!;
      const stage = document.getElementById("stage")!;
      if (way === "one by one") return addOneByOne(source, stage);
      const root = document.importNode(source, false);
      const parts = [...source.childNodes].map((part) => document.importNode(part, true));
      stage.append(root);
      await frames();
      root.append(...parts);
    },
    { markup: markupOf(subject, {}), way },
  );
}

/** Puts a new part in the place of the one that is there. */
export async function replacePart(page: Page, subject: PartsSubject, name: string) {
  await page.evaluate(
    ({ markup, selector }) => {
      const template = document.createElement("template");
      template.innerHTML = markup;
      const part = document.importNode(template.content.querySelector(selector)!, true);
      document.querySelector(selector)!.replaceWith(part);
    },
    { markup: markupOf(subject, {}), selector: `[data-part="outer-${name}"]` },
  );
  await nextFrames(page);
}

const controls = new Map<PartsSubject, Picture[]>();

/**
 * What one that nothing happened to looks like: at first, and after each step. Every rule compares
 * with it. It is the same in every test, so each worker looks only once.
 */
export async function controlOf(page: Page, subject: PartsSubject): Promise<Picture[]> {
  const known = controls.get(subject);
  if (known) return known;
  const parts = await showParts(page, subject);
  const pictures = [await parts.finalPicture()];
  const { atRest } = subject;
  if (atRest && !pictures[0]!.parts.some((line) => line.includes(atRest))) {
    throw new Error(`"${subject.name}" has no ${atRest}`);
  }
  for (const [index, { shows, removes }] of subject.steps.entries()) {
    await forgetEvents(page);
    await parts.act(index + 1);
    if (shows) {
      const [name, attribute, value] = shows;
      await expect(parts.part(name), `step ${index + 1}`).toHaveAttribute(attribute, value);
    }
    if (removes) await expect(parts.part(removes)).toHaveCount(0);
    const picture = await parts.finalPicture();
    // With a control that did nothing, one that does not work would pass.
    const isSame = JSON.stringify(picture.parts) === JSON.stringify(pictures.at(-1)!.parts);
    if (isSame && picture.events.length === 0) {
      throw new Error(`Step ${index + 1} of "${subject.name}" does nothing`);
    }
    pictures.push(picture);
  }
  controls.set(subject, pictures);
  return pictures;
}

/** Forgets the events of all the components until now. */
export const forgetEvents = (page: Page) =>
  page.evaluate(() => void ((window as any).partEvents.length = 0));

/** Lets what a component does by itself after a change happen. */
export const nextFrames = (page: Page, count = 2) =>
  page.evaluate(async (count) => {
    while (count--) await new Promise(requestAnimationFrame);
  }, count);

/** Moves everything that is in `from` to the end of `to`. Both are selectors. */
export const move = (page: Page, from: string, to: string) =>
  page.evaluate(
    ([from, to]) => document.querySelector(to)!.append(...document.querySelector(from)!.childNodes),
    [from, to] as const,
  );

/** Makes a copy of the component beside it, with its parts. */
export async function copy(original: PartsOnPage) {
  await original.root.evaluate((root) => {
    document.getElementById("copies")!.append(root.cloneNode(true));
  });
  return new PartsOnPage(original.page, original.subject, "#copies");
}

/** Takes the component out of the page, and puts it back some frames later. */
export const removeAndAdd = ({ root }: PartsOnPage) =>
  root.evaluate(async (root) => {
    const parent = root.parentElement!;
    const next = root.nextSibling;
    root.remove();
    for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
    parent.insertBefore(root, next);
  });

/** Two parts can have the same id only if the author wrote it. */
export const repeatedIds = (page: Page) =>
  page.evaluate(() => {
    const ids = [...document.querySelectorAll("[id]")].map(({ id }) => id);
    return ids.filter((id, index) => ids.indexOf(id) !== index);
  });
