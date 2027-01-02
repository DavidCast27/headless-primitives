import { expect, type Locator, type Page } from "@playwright/test";
import { KEYS, type ItemKey, type ListScene, type ListSubject } from "../subjects/lists.js";
import { pressTab, watchKeys } from "./layer.js";
import { loadPage } from "./page.js";

/** More presses of `Tab` than a page of these has stops. */
const MAX_STOPS = 40;

/**
 * Shows one list for each scene, with the name of the scene as its id. Before each one there is a
 * button, so that `Tab` can enter it from there, and one more after the last.
 */
export async function showLists<Name extends string>(
  page: Page,
  subject: ListSubject,
  scenes: Record<Name, ListScene>,
  { dir = "ltr" }: { dir?: "ltr" | "rtl" } = {},
) {
  const names = Object.keys(scenes) as Name[];
  const markup = names.map(
    (name) => `
      <button id="${name}-before" tabindex="0">Before</button>
      <div dir="${dir}">${subject.markup(name, scenes[name])}</div>`,
  );
  await loadPage(page, `${markup.join("")}<button id="after" tabindex="0">After</button>`, [
    subject.package,
    ...(subject.with ?? []),
  ]);
  await settle(page);
  const entries = names.map((name) => [name, new ListOnPage(page, subject, name)]);
  return Object.fromEntries(entries) as Record<Name, ListOnPage>;
}

export async function showList(
  page: Page,
  subject: ListSubject,
  scene: ListScene = {},
  options?: { dir?: "ltr" | "rtl" },
) {
  return (await showLists(page, subject, { list: scene }, options)).list;
}

/** Waits for what the components and the browser do in the frame after a change. */
async function settle(page: Page) {
  await page.evaluate(async () => {
    for (let frame = 0; frame < 3; frame++) await new Promise(requestAnimationFrame);
  });
}

/** The ids of what `Tab` stops at, from the first button to the last one. */
export async function tabStops(page: Page) {
  await page.locator("button[id$='-before']").first().focus();
  const stops: string[] = [];
  while (stops.length < MAX_STOPS) {
    await pressTab(page);
    const id = await page.evaluate(() => {
      const { id, localName } = document.activeElement!;
      return id || localName;
    });
    if (id === "after") return stops;
    stops.push(id);
  }
  throw new Error(`Tab does not get to the last button: ${stops.join(", ")}`);
}

/** One list on the page. Every key is a real one. */
export class ListOnPage {
  readonly root: Locator;

  constructor(
    readonly page: Page,
    readonly subject: ListSubject,
    readonly id: string,
  ) {
    this.root = page.locator(`#${id}`);
  }

  item(key: ItemKey) {
    return this.page.locator(`#${this.id}-${key}`);
  }

  /** What has the focus while the list is open, if it is not the item. */
  get host() {
    return this.page.locator(`#${this.id}-host`);
  }

  /** Goes to the list with the keyboard, and opens it. */
  async enter() {
    const { openWith } = this.subject;
    await this.page.locator(`#${this.id}-before`).focus();
    await pressTab(this.page);
    if (openWith) await this.press(openWith);
    await expect.poll(() => this.at(), "the keyboard enters the list").toMatch(/^[a-d]$/);
  }

  /**
   * Where the user is: the key of the item that has the focus or that aria-activedescendant names,
   * "inside" for the item under the first one, or a few words if it is no item of this list.
   */
  at() {
    return this.page.evaluate(
      ({ id, selector }) => {
        const focused = document.activeElement!;
        const active = focused.getAttribute("aria-activedescendant");
        const item = active === null ? focused : document.getElementById(active);
        if (!item) return `no element has the id ${active}`;
        if (item.matches(selector) && item.id.startsWith(`${id}-`)) return item.id.split("-")[1]!;
        if (item.matches('[role="menu"]')) return "on the panel";
        return `on ${item.id || item.localName}`;
      },
      { id: this.id, selector: this.subject.item },
    );
  }

  /** A key on what has the focus, which has to be in the list: on anything else it proves nothing. */
  async press(key: string) {
    const isIn = await this.root.evaluate((root) => root.contains(document.activeElement));
    if (!isIn) throw new Error(`${key} would not go to the list: the focus is ${await this.at()}`);
    await this.page.keyboard.press(key);
  }

  /** Presses each key, and gives where the user is after each one. */
  async walk(keys: string[]) {
    const places: string[] = [];
    for (const key of keys) {
      await this.press(key);
      places.push(await this.at());
    }
    return places;
  }

  /** Presses the arrows until the user is at `item`. */
  async goTo(item: ItemKey) {
    const isVertical = this.subject.expects.direction === "vertical";
    const [next, previous] = isVertical ? ["ArrowDown", "ArrowUp"] : ["ArrowRight", "ArrowLeft"];
    for (let press = 0; press < KEYS.length; press++) {
      const at = await this.at();
      if (at === item) return;
      await this.press(at < item ? next! : previous!);
    }
    expect(await this.at(), `the keyboard gets to ${item}`).toBe(item);
  }

  /** The items that say that they are selected, checked, pressed or open. */
  chosen() {
    return this.root.evaluate(
      (root, { id, selector }) => {
        const states = ["selected", "checked", "pressed", "expanded"];
        return [...root.querySelectorAll(selector)]
          .filter((item) => item.id.startsWith(`${id}-`))
          .filter((item) => states.some((state) => item.getAttribute(`aria-${state}`) === "true"))
          .map((item) => item.id.split("-")[1]!);
      },
      { id: this.id, selector: this.subject.item },
    );
  }

  /** Changes an item as the page does, and waits for what the list does then. */
  async change(key: ItemKey, change: "removed" | "disabled" | "hidden" | "inert") {
    await this.item(key).evaluate(
      (item, { change, unit }) => {
        if (change === "removed") (unit ? item.closest(unit)! : item).remove();
        else item.setAttribute(change, "");
      },
      { change, unit: this.subject.unit },
    );
    await settle(this.page);
  }

  /** Presses each key, and gives the ones that the list used and the page did not get. */
  async keysThatItUses(keys: string[]) {
    const lastKey = await watchKeys(this.page);
    const used: string[] = [];
    for (const key of keys) {
      await this.press(key);
      if ((await lastKey()).used) used.push(key);
    }
    return used;
  }
}
