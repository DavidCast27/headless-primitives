import { expect, type Page } from "@playwright/test";
import type { PanelSubject } from "../subjects/panels.js";
import { layerMarkup, LayerOnPage } from "./layer.js";
import { loadPage } from "./page.js";

/** The size of the window in the rules about panels. */
export const WINDOW = { width: 800, height: 600 };

/** More than the gap of any component, and less than what looks like another place. */
const MAX_GAP = 10;

/** The height of the anchor and of each item, in px. */
export const ROW = 30;

/** The `max-height` of a list or a menu in `base.css`: 20rem. A longer one scrolls. */
const LIST_LIMIT = 320;

export interface PanelScene {
  /** CSS of the block around the component. The anchor is 10px inside it, and is 80px wide. */
  place: string;
  /**
   * The height of the panel is the one of this many rows: the label of a list and its items, or a
   * panel with other content.
   */
  rows?: number;
  /** The width of the panel in px. */
  width?: number;
  dir?: "ltr" | "rtl";
  /** Puts it in a container that scrolls and has this CSS, and not in the page. */
  box?: string;
  /** More CSS for the page. */
  css?: string;
}

/**
 * Every part has the same size in all the components. Nothing moves by itself, so that the place of
 * a panel is final in the next frame.
 */
const css = ({ anchor, inside }: PanelSubject, { rows = 5, width = 200 }: PanelScene) => `
  * { box-sizing: border-box; transition: none !important; animation: none !important; }
  body { margin: 0; height: 3000px; font: 14px/${ROW}px sans-serif; }
  #box { position: absolute; overflow: auto; }
  #box-content { position: relative; height: 1500px; }
  #stage { display: grid; position: absolute; width: 100px; }
  #stage > :not(button) { padding: 10px; }
  #stage > button { position: fixed; left: 0; top: 0; width: 1px; height: 1px; opacity: 0; }
  #stage ${anchor} { display: block; width: ${inside ? "auto" : "80px"}; height: ${ROW}px; min-height: 0; }
  #parent-trigger { display: block; width: 80px; height: ${ROW}px; }
  ${anchor} > #layer-trigger { display: block; width: 100%; height: 100%; padding: 0; }
  #layer-content, #parent-content { gap: 0; margin: 0; border: 0; padding: 0; }
  #layer-content { width: ${width}px; }
  #parent-content { width: 200px; }
  .list { background: #fff; }
  #stage .list > * { display: block; height: ${ROW}px; min-height: 0; margin: 0; border: 0; padding: 0; }
  .panel { height: ${rows * ROW}px; background: #fff; }
  .panel-body { position: relative; height: 100%; }
  .panel-body > * { position: absolute; left: 0; width: 100%; height: ${ROW}px; margin: 0; }
  .first { top: 0; }
  .field { top: ${ROW}px; }
  .text { top: ${2 * ROW}px; }
  .last { bottom: 0; }`;

/** Shows one panel, closed, as `scene` says. */
export async function showPanel(page: Page, subject: PanelSubject, scene: PanelScene) {
  const { layer, inside } = subject;
  const { rows = 5, place, dir = "ltr", box } = scene;
  // The label and two items are always there.
  const moreItems = rows - 3;
  const markup = inside
    ? layerMarkup(inside, "parent", { inner: layer.markup("layer", { moreItems }) })
    : layerMarkup(layer, "layer", { moreItems });
  const stage = `<div id="stage" dir="${dir}" style="${place}">${markup}</div>`;
  await loadPage(
    page,
    `<style>${css(subject, scene)}${scene.css ?? ""}</style>
    ${box ? `<div id="box" style="${box}"><div id="box-content">${stage}</div></div>` : stage}`,
    [layer.package],
  );
  const height = rows * ROW;
  return new PanelOnPage(page, subject, subject.canScroll ? Math.min(height, LIST_LIMIT) : height);
}

/** Where a panel is, as the user sees it. */
export interface PanelView {
  /** The side of the anchor where it is, or "over" if it covers a part of the anchor. */
  side: "below" | "above" | "left" | "right" | "over";
  /** Whether it is so close to the anchor, and so level with it, that it looks like a part of it. */
  isNear: boolean;
  /**
   * How far its start edge is from the one of the anchor: the left one, or the right one from right
   * to left. Beside the anchor, it is the top edge.
   */
  offset: number;
  /** Its height in px, without the scale of what is around it. */
  height: number;
  /** How much of its height it has lost. It is 0 in one that has room. */
  shrunkBy: number;
  /** The edges of the panel, and its items, that the user cannot see or reach by scrolling it. */
  unseen: string[];
  /** The furthest that the page, and the container around the anchor, have been since `open()`. */
  scrolled: { page: number[]; box: number[] };
  /** Only for the report: the edges of the anchor and of the panel. */
  rects: string;
}

/** One panel on the page. Its layer has the id "layer". */
export class PanelOnPage extends LayerOnPage {
  constructor(
    page: Page,
    readonly panel: PanelSubject,
    /** Its height where there is room for it. */
    readonly fullHeight: number,
  ) {
    super(page, panel.layer, "layer");
  }

  override async open() {
    await this.page.evaluate(() => {
      const box = document.getElementById("box");
      const read = () => [scrollX, scrollY, box?.scrollLeft ?? 0, box?.scrollTop ?? 0];
      const start = read();
      const furthest = [0, 0, 0, 0];
      const update = () =>
        read().forEach((now, i) => {
          const distance = Math.round(now - start[i]!);
          if (Math.abs(distance) > Math.abs(furthest[i]!)) furthest[i] = distance;
        });
      // A later scroll can undo one that moved the panel.
      window.addEventListener("scroll", update, { capture: true });
      Object.assign(window, {
        scrolled: () => {
          update();
          return { page: furthest.slice(0, 2), box: furthest.slice(2) };
        },
      });
    });
    const { inside } = this.panel;
    if (inside) await new LayerOnPage(this.page, inside, "parent").open();
    await super.open();
  }

  /** Waits until the anchor, the panel and its highlighted item are in the same place for 5 frames. */
  override async finishMoving() {
    const isStill = await this.content.evaluate(async (content, anchor) => {
      const read = () =>
        [document.querySelector(anchor), content, content.querySelector("[data-highlighted]")]
          .map((element) => element?.getBoundingClientRect())
          .map((rect) => rect && [rect.x, rect.y, rect.width, rect.height].join())
          .join(" ");
      let last = read();
      let same = 0;
      for (let frame = 0; same < 5 && frame < 300; frame++) {
        await new Promise(requestAnimationFrame);
        const now = read();
        same = now === last ? same + 1 : 0;
        last = now;
      }
      return same === 5;
    }, this.panel.anchor);
    expect(isStill, "the panel stops moving").toBe(true);
  }

  /** Where it is once it does not move. */
  async view(): Promise<PanelView> {
    await this.finishMoving();
    const { anchor, atPointer = false, opens } = this.panel;
    return this.content.evaluate(
      (content, { selector, atPointer, opens, maxGap, fullHeight }) => {
        const { offsetHeight } = content as HTMLElement;
        const rect = content.getBoundingClientRect();
        const around = document.querySelector(selector)!.getBoundingClientRect();
        // Playwright presses the middle of an element.
        const middle = new DOMRect(around.x + around.width / 2, around.y + around.height / 2, 0, 0);
        const anchor = atPointer ? middle : around;
        // A browser rounds the place of some of them to whole pixels.
        const px = (value: number) => (Math.abs(value) <= 1.5 ? 0 : Math.round(value));

        const distances = {
          below: rect.top - anchor.bottom,
          above: anchor.top - rect.bottom,
          right: rect.left - anchor.right,
          left: anchor.left - rect.right,
        };
        const sides =
          opens === "below" ? (["below", "above"] as const) : (["right", "left"] as const);
        const side = sides.find((side) => px(distances[side]) >= 0) ?? "over";
        const isLevel =
          opens === "below"
            ? Math.max(distances.left, distances.right) <= 1.5
            : Math.max(distances.above, distances.below) <= 1.5;
        const isRtl = getComputedStyle(content).direction === "rtl";

        /** Whether `element` is what the user sees at all of `points`. */
        const isSeen = (element: Element, points: [number, number][]) =>
          points.every(([x, y]) => element.contains(document.elementFromPoint(x, y)));
        const { left, right, top, bottom } = rect;
        const [x, y] = [(left + right) / 2, (top + bottom) / 2];
        const inset = 3;
        const edges: Record<string, [number, number]> = {
          "top edge": [x, top + inset],
          "bottom edge": [x, bottom - inset],
          "left edge": [left + inset, y],
          "right edge": [right - inset, y],
        };
        const unseen = Object.keys(edges).filter((name) => !isSeen(content, [edges[name]!]));

        const scrollTop = content.scrollTop;
        for (const item of content.querySelectorAll<HTMLElement>("[value], button, input")) {
          // The user can turn the wheel over the panel. It does nothing to one that does not scroll.
          const before = item.getBoundingClientRect();
          const delta =
            Math.min(before.top - rect.top, 0) || Math.max(before.bottom - rect.bottom, 0);
          content.scrollTo({ top: content.scrollTop + delta, behavior: "instant" });
          const box = item.getBoundingClientRect();
          const x = box.x + box.width / 2;
          const heights = [box.top + inset, box.y + box.height / 2, box.bottom - inset];
          if (
            !isSeen(
              item,
              heights.map((y) => [x, y]),
            )
          ) {
            unseen.push(item.textContent.trim() || item.tagName.toLowerCase());
          }
        }
        content.scrollTo({ top: scrollTop, behavior: "instant" });

        const edgesOf = ({ left, top, right, bottom }: DOMRect) =>
          `x ${[left, right].map(Math.round).join("-")} y ${[top, bottom].map(Math.round).join("-")}`;
        return {
          side,
          isNear: side !== "over" && distances[side] <= maxGap && isLevel,
          offset: px(
            opens === "end"
              ? rect.top - anchor.top
              : isRtl
                ? anchor.right - rect.right
                : rect.left - anchor.left,
          ),
          height: offsetHeight,
          shrunkBy: fullHeight - offsetHeight,
          unseen,
          scrolled: (window as any).scrolled(),
          rects: `anchor ${edgesOf(anchor)}, panel ${edgesOf(rect)}`,
        };
      },
      { selector: anchor, atPointer, opens, maxGap: MAX_GAP, fullHeight: this.fullHeight },
    );
  }

  /** The text of its highlighted item, and whether all of it is in view now. */
  async highlighted() {
    await this.finishMoving();
    return this.content.evaluate((content) => {
      const item = content.querySelector("[data-highlighted]");
      if (!item) return { text: null, isSeen: false };
      const { x, top, bottom, width } = item.getBoundingClientRect();
      const isSeen = [top + 3, (top + bottom) / 2, bottom - 3].every((y) =>
        item.contains(document.elementFromPoint(x + width / 2, y)),
      );
      return { text: item.textContent.trim(), isSeen };
    });
  }

  /** Closes the menu around it, if there is one. That one has its own place. */
  async closeAround() {
    const { inside } = this.panel;
    if (!inside) return;
    const parent = new LayerOnPage(this.page, inside, "parent");
    await parent.closeFromCode();
    await expect(parent.content).toHaveAttribute("data-state", "closed");
  }

  /** The furthest that the page and the container have been since `open()`. */
  scrolled() {
    return this.page.evaluate((): PanelView["scrolled"] => (window as any).scrolled());
  }

  /** What it says to the CSS of the page about its place. */
  placeAttributes() {
    return this.content.evaluate((content) => ({
      side: content.getAttribute("data-side"),
      align: content.getAttribute("data-align"),
    }));
  }

  /** Its inline styles, without the ones that are its place. */
  inlineStyles() {
    return this.content.evaluate((content) =>
      Object.fromEntries(
        [...content.style]
          .filter((name) => name !== "top" && name !== "left")
          .sort()
          .map((name) => [name, content.style.getPropertyValue(name)]),
      ),
    );
  }
}

/**
 * The frames that the page asks for. The function that it returns counts them during 10 frames,
 * after the ones in which something that ends can still ask for one.
 */
export async function watchFrames(page: Page) {
  const watch = await page.evaluateHandle(() => {
    const request = window.requestAnimationFrame.bind(window);
    const watch = { count: 0, request };
    window.requestAnimationFrame = (callback) => {
      watch.count++;
      return request(callback);
    };
    return watch;
  });
  return () =>
    watch.evaluate(async (watch) => {
      const wait = async (frames: number) => {
        while (frames--) await new Promise(watch.request);
      };
      await wait(5);
      watch.count = 0;
      await wait(10);
      return watch.count;
    });
}
