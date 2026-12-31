import { expect, type Locator, type Page } from "@playwright/test";
import type { LayerSubject } from "../subjects/layers.js";
import { loadPage } from "./page.js";

/**
 * Longer than every delay after which a layer closes or opens by itself (300 ms). A check that
 * a layer is still open, or still closed, waits this long first: on a slow machine it can miss
 * a fault, but not see one that is not there.
 */
export const SETTLE = 400;

/** An empty point of the page, away from every layer. A backdrop covers it. */
export const EMPTY: [number, number] = [1200, 650];

/**
 * Leaves every part, and the page around it, in reach of the pointer in a window of 1280 x 720. A
 * tooltip has no place of its own here and can cover its trigger, so the pointer goes through it:
 * WebKit tells the trigger that the pointer left, and that it is back, also if it does not move.
 * This hides a fault of the library in every browser. With the optional styles, an open tooltip
 * covers its trigger and takes the pointer, so it closes and opens while the pointer moves there.
 */
const CSS = `
  * { box-sizing: border-box; }
  body { margin: 0; height: 3000px; font: 14px/18px sans-serif; }
  #stage { position: absolute; left: 20px; top: 20px; width: 220px; }
  #destination { position: absolute; left: 300px; top: 20px; width: 220px; }
  #control, #next-control, #quiet { position: absolute; left: 1100px; width: 120px; margin: 0; }
  #control { top: 20px; }
  #next-control { top: 60px; }
  #quiet { top: 110px; }
  .area { width: 200px; height: 30px; }
  .list { width: 200px; background: #fff; }
  .panel { width: 300px; height: 180px; background: #fff; }
  .panel:has(.slot) { width: 700px; height: 560px; }
  hp-drawer-content { --hp-drawer-width: 320px; }
  hp-drawer-content:has(.slot) { --hp-drawer-width: 700px; }
  .list:has(.list) { overflow: visible; }
  [data-hp-tooltip-content][data-state="open"] { pointer-events: none; }
  .panel-body { position: relative; height: 100%; }
  .panel-body > * { position: absolute; margin: 0; }
  .first { left: 10px; top: 10px; width: 100px; }
  .field { left: 130px; top: 10px; width: 100px; }
  .slot { left: 10px; top: 60px; width: 200px; }
  .text { right: 10px; bottom: 10px; }
  .cancel { left: 120px; bottom: 10px; }
  .last { left: 10px; bottom: 10px; width: 100px; }`;

/**
 * The markup of `subject` after a button, so that `Tab` can reach its trigger from there. Give
 * the result as the `inner` of another layer to nest them.
 */
export function layerMarkup(
  subject: LayerSubject,
  id: string,
  options?: Parameters<LayerSubject["markup"]>[1],
) {
  return `<button id="${id}-before" tabindex="0">Before</button>${subject.markup(id, options)}`;
}

/**
 * Shows `markup` in a page with other controls outside of it, and loads `packages`. A press on a
 * button gives it the focus in Safari only if it has a `tabindex`.
 */
export async function loadStage(page: Page, markup: string, packages: string[]) {
  await loadPage(
    page,
    `<style>${CSS}</style>
    <div id="stage">${markup}</div>
    <div id="destination"></div>
    <button id="control" tabindex="0">Control</button>
    <button id="next-control" tabindex="0">Next control</button>
    <p id="quiet" onmousedown="event.preventDefault()">Keeps the focus</p>`,
    packages,
  );
}

/** A text field that has a list of items, which a press on the field opens. */
export const isFieldWithList = (subject: LayerSubject) =>
  subject.textField === "trigger" && subject.markup("layer").includes("layer-choice");

/** One layer on the page. Every action is a real key or a real press, except the ones from code. */
export class LayerOnPage {
  readonly root: Locator;
  readonly trigger: Locator;
  readonly content: Locator;

  constructor(
    readonly page: Page,
    readonly subject: LayerSubject,
    readonly id: string,
  ) {
    this.root = page.locator(`#${id}`);
    this.trigger = this.part("trigger");
    this.content = this.part("content");
  }

  /** The element with the id `<id of the layer>-<name>`. */
  part(name: string) {
    return this.page.locator(`#${this.id}-${name}`);
  }

  /**
   * What has the focus after a press on its trigger. Safari gives it to the nearest element
   * around the button that takes it, which is the part of the trigger.
   */
  get pressedTrigger() {
    if (!isSafari(this.page)) return this.trigger;
    return this.trigger
      .and(this.page.locator(":focus"))
      .or(this.root.locator(":focus", { has: this.trigger }));
  }

  /** The element of the content that has the focus, if there is one. */
  get focused() {
    return this.content.locator(":focus");
  }

  async open() {
    await this.subject.open(this);
    await this.expectOpen();
  }

  async openFromCode() {
    await this.root.evaluate(this.subject.openFromCode);
    await this.expectOpen();
  }

  /**
   * Makes a click on `selector`, or another `event`, open it from code, as the page of a consumer
   * does. The function that it returns gives how many of them found it closed and opened it.
   */
  async openOnClickOf(selector: string, event: "click" | "pointerdown" = "click") {
    const result = await this.content.evaluateHandle(
      (content, { id, selector, event, source }) => {
        const open = new Function(`return ${source}`)() as (root: Element) => void;
        const result = { opened: 0 };
        document.querySelector(selector)!.addEventListener(event, () => {
          const before = content.getAttribute("data-state");
          open(document.getElementById(id)!);
          if (before !== "open" && content.getAttribute("data-state") === "open") result.opened++;
        });
        return result;
      },
      { id: this.id, selector, event, source: String(this.subject.openFromCode) },
    );
    return () => result.evaluate(({ opened }) => opened);
  }

  async closeFromCode() {
    await this.root.evaluate(this.subject.closeFromCode);
  }

  /** Moves the focus to the trigger with the keyboard. */
  async tabToTrigger() {
    await this.part("before").focus();
    await pressTab(this.page);
    await expect(this.trigger).toBeFocused();
  }

  /** Waits until its content is where it stays, for whoever needs its place on the screen. */
  async finishMoving() {
    await this.content.evaluate(async (content) => {
      const moving = () => content.getAnimations().filter((one) => one.playState === "running");
      // One that another replaces ends with an error, and then the other one is moving.
      while (moving().length) await Promise.allSettled(moving().map((one) => one.finished));
    });
  }

  /**
   * A press on its text while `inner` is open in it. Nothing waits for the text to be free: the
   * backdrop of a modal covers it, and then the press is on that one.
   */
  async pressTextAround(inner: LayerOnPage) {
    const box = (await this.part("text").boundingBox())!;
    const point: [number, number] = [box.x + box.width / 2, box.y + box.height / 2];
    const isBetween = await this.page.evaluate(
      ([[x, y], outer, inner]) => {
        const target = document.elementFromPoint(x, y);
        const isIn = (id: string) => document.getElementById(`${id}-content`)!.contains(target);
        return isIn(outer) && !isIn(inner);
      },
      [point, this.id, inner.id] as const,
    );
    expect(isBetween, "the press is in the outer one and not in the inner one").toBe(true);
    await this.page.mouse.click(...point);
  }

  /**
   * The function that it returns gives its `data-state` 250 ms after the next click: late enough
   * for what the press closes, and before what closes 300 ms after the pointer leaves. The page
   * reads it, so that a slow machine changes nothing.
   */
  async stateAfterNextClick() {
    const state = await this.content.evaluateHandle((content) => ({
      afterClick: new Promise<string | null>((resolve) => {
        const read = () => setTimeout(() => resolve(content.getAttribute("data-state")), 250);
        window.addEventListener("click", read, { capture: true, once: true });
      }),
    }));
    return () => state.evaluate(({ afterClick }) => afterClick);
  }

  hasFocusOnTrigger() {
    return this.trigger.evaluate((trigger) => trigger === document.activeElement);
  }

  /** Fails if it does not open and get visible. */
  async expectOpen() {
    await expect(this.content).toHaveAttribute("data-state", "open");
    await expect(this.content).toBeVisible();
  }

  /** `data-state` after the time in which the layer could still close or open by itself. */
  async settledState() {
    await this.page.waitForTimeout(SETTLE);
    return this.content.getAttribute("data-state");
  }

  /**
   * Checks that it closes and is still closed after the time in which something could open it
   * again. What the caller checks next, such as the focus, is also final.
   */
  async checkCloses(check: typeof expect, message?: string) {
    await check(this.content, message).toHaveAttribute("data-state", "closed");
    check(await this.settledState(), message ?? "it stays closed").toBe("closed");
  }

  /** Notes each change of `data-state` from now on. The function that it returns gives them. */
  async watchStates() {
    const states = await this.content.evaluateHandle((content) => {
      const states: (string | null)[] = [];
      let last = content.getAttribute("data-state");
      new MutationObserver((records) => {
        records.forEach((_, index) => {
          const state = records[index + 1]
            ? records[index + 1].oldValue
            : content.getAttribute("data-state");
          if (state !== last) states.push((last = state));
        });
      }).observe(content, { attributeFilter: ["data-state"], attributeOldValue: true });
      return states;
    });
    return () => states.evaluate((all) => all);
  }

  /** Counts its close events from now on. The function that it returns gives the number. */
  async countCloseEvents() {
    const events = await this.root.evaluateHandle((root, { type, detail = {} }) => {
      const events: string[] = [];
      root.addEventListener(type, (event) => {
        // The events of a layer inside this one bubble through it.
        if (event.target !== root) return;
        const actual = (event as CustomEvent<Record<string, unknown>>).detail;
        if (Object.entries(detail).every(([key, value]) => actual[key] === value)) {
          events.push(event.type);
        }
      });
      return events;
    }, this.subject.closeEvent);
    return () => events.evaluate((all) => all.length);
  }
}

export const isWebKit = (page: Page) => page.context().browser()!.browserType().name() === "webkit";

/** Playwright has no Safari, and its WebKit behaves as Safari only on macOS. */
const isSafari = (page: Page) => process.platform === "darwin" && isWebKit(page);

/**
 * `Tab` as the user of each browser presses it. With that key alone, Safari stops only at text
 * fields, lists and what has a `tabindex`. With Option it stops at everything. In a modal the key
 * alone is enough, because the modal moves the focus itself.
 */
export async function pressTab(page: Page, key: "Tab" | "Shift+Tab" = "Tab") {
  const needsOption =
    isSafari(page) &&
    (await page.evaluate(() => !document.activeElement?.closest('[aria-modal="true"]')));
  await page.keyboard.press(needsOption ? `Alt+${key}` : key);
}

/** A press on an empty part of the page, or on the backdrop that covers it. */
export async function pressPage(page: Page) {
  await page.mouse.click(...EMPTY);
}

/** Moves the pointer to an empty part of the page, or to the backdrop that covers it. */
export async function leavePointer(page: Page) {
  await page.mouse.move(...EMPTY);
}

/** Turns the wheel over an empty part of the page, which scrolls it if nothing locks it. */
export async function turnWheel(page: Page) {
  await leavePointer(page);
  await page.mouse.wheel(0, 200);
}

/** Notes what the page got of each key from now on. */
export async function watchKeys(page: Page) {
  const keys = await page.evaluateHandle(() => {
    const events: KeyboardEvent[] = [];
    window.addEventListener("keydown", (event) => events.push(event), true);
    return events;
  });
  /**
   * The last key: whether a layer used it, and whether it was part of a composition. Safari ends
   * the composition before the key, and then only the code 229 says it. In the others the code
   * proves nothing, because the test sends it.
   */
  return () =>
    keys.evaluate((events, isWebKit) => {
      const event = events.at(-1);
      return {
        used: event?.defaultPrevented,
        composing: event?.isComposing || (isWebKit && event?.keyCode === 229),
      };
    }, isWebKit(page));
}
