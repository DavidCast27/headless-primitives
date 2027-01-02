/** Scroll areas with a real layout: the limits of `scrollLeft`, the place of the thumb and nesting. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { loadPage, PACKAGES } from "./lib/page.js";

/** 400px wide, with 1200px of content: it scrolls 800px. */
const WIDE = `
  <hp-scroll-area id="area" style="height: 200px; width: 400px">
    <hp-scroll-area-viewport id="viewport">
      <hp-scroll-area-content><div style="width: 1200px; height: 100px">wide</div></hp-scroll-area-content>
    </hp-scroll-area-viewport>
    <hp-scroll-area-scrollbar id="scrollbar" orientation="horizontal">
      <hp-scroll-area-thumb id="thumb"></hp-scroll-area-thumb>
    </hp-scroll-area-scrollbar>
  </hp-scroll-area>`;

const STYLES = readFileSync(join(PACKAGES, "styles/src/scroll-area.css"), "utf8");

/** The styles come first: an area measures itself when it connects, and then when it scrolls. */
async function show(page: Page, markup: string) {
  await loadPage(page, `<style>${STYLES}</style>${markup}`, ["scroll-area"]);
  await nextFrames(page);
}

/** A scroll is told in the next frame. */
const nextFrames = (page: Page) =>
  page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  );

const boxOf = async (page: Page, selector: string) => (await page.locator(selector).boundingBox())!;

async function scrollTo(page: Page, left: number) {
  await page.locator("#viewport").evaluate((viewport, x) => (viewport.scrollLeft = x), left);
  await nextFrames(page);
}

async function stateOf(page: Page) {
  await nextFrames(page);
  return page.evaluate(() => {
    const [area, viewport, scrollbar, thumb] = ["area", "viewport", "scrollbar", "thumb"].map(
      (id) => document.getElementById(id)!,
    );
    const pixels = (name: string) => Math.round(parseFloat(viewport.style.getPropertyValue(name)));
    const track = scrollbar.getBoundingClientRect();
    const box = thumb.getBoundingClientRect();
    return {
      scrollLeft: Math.round(viewport.scrollLeft),
      now: Number(scrollbar.getAttribute("aria-valuenow")),
      max: Number(scrollbar.getAttribute("aria-valuemax")),
      before:
        area.hasAttribute("data-overflow-x-start") && pixels("--scroll-area-overflow-x-start"),
      after: area.hasAttribute("data-overflow-x-end") && pixels("--scroll-area-overflow-x-end"),
      /** From 0, at the left of the track, to 1. */
      thumb: Number(((box.left - track.left) / (track.width - box.width)).toFixed(2)),
    };
  });
}

// What each direction has at the start, in the middle and at the end of the text.
const DIRECTIONS = {
  ltr: {
    start: { scrollLeft: 0, now: 0, max: 800, before: false, after: 800, thumb: 0 },
    middle: { scrollLeft: 400, now: 400, max: 800, before: 400, after: 400, thumb: 0.5 },
    end: { scrollLeft: 800, now: 800, max: 800, before: 800, after: false, thumb: 1 },
  },
  rtl: {
    start: { scrollLeft: 0, now: 0, max: 800, before: false, after: 800, thumb: 1 },
    middle: { scrollLeft: -400, now: 400, max: 800, before: 400, after: 400, thumb: 0.5 },
    end: { scrollLeft: -800, now: 800, max: 800, before: 800, after: false, thumb: 0 },
  },
};

for (const [dir, { start, middle, end }] of Object.entries(DIRECTIONS)) {
  test.describe(`a horizontal scrollbar in ${dir}`, () => {
    /** The place on the page of a part of the track, from 0 at its start to 1. */
    async function onTrack(page: Page, part: number) {
      const { x, y, width, height } = await boxOf(page, "#scrollbar");
      const fromLeft = dir === "rtl" ? 1 - part : part;
      return { x: x + fromLeft * width, y: y + height / 2 };
    }

    test.beforeEach(({ page }) => show(page, `<div dir="${dir}">${WIDE}</div>`));

    test("says where it is", async ({ page }) => {
      for (const place of [middle, end, start]) {
        await scrollTo(page, place.scrollLeft);
        expect(await stateOf(page)).toEqual(place);
      }
    });

    test("goes to the place of the track that is pressed", async ({ page }) => {
      const centre = await onTrack(page, 0.5);
      await page.mouse.click(centre.x, centre.y);
      expect(await stateOf(page)).toEqual(middle);

      await scrollTo(page, 0);
      const nearEnd = await onTrack(page, 0.99);
      await page.mouse.click(nearEnd.x, nearEnd.y);
      const { scrollLeft } = await stateOf(page);
      expect(Math.abs(scrollLeft - end.scrollLeft)).toBeLessThan(15);
    });

    test("moves with the keyboard", async ({ page }) => {
      await page.locator("#scrollbar").focus();
      for (const [key, expected] of [
        ["End", end],
        ["PageDown", end],
        ["PageUp", middle],
        ["PageDown", end],
        ["Home", start],
        ["PageDown", middle],
      ] as const) {
        await page.keyboard.press(key);
        expect(await stateOf(page), key).toEqual(expected);
      }
      // The arrows go to the side that they show.
      await page.keyboard.press("ArrowLeft");
      expect((await stateOf(page)).scrollLeft).toBe(middle.scrollLeft - 40);
      await page.keyboard.press("ArrowRight");
      expect((await stateOf(page)).scrollLeft).toBe(middle.scrollLeft);
    });

    test("follows the thumb", async ({ page }) => {
      // Firefox and WebKit round the pointer to whole pixels. Each one of the thumb scrolls 3px.
      const thumb = await boxOf(page, "#thumb");
      const x = Math.round(thumb.x + thumb.width / 2);
      const y = Math.round(thumb.y + thumb.height / 2);
      const sign = dir === "rtl" ? -1 : 1;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + sign * 80, y);
      expect(await stateOf(page)).toEqual({
        scrollLeft: sign * 240,
        now: 240,
        max: 800,
        before: 240,
        after: 560,
        thumb: dir === "rtl" ? 0.7 : 0.3,
      });
      // It stops at the end of the track.
      await page.mouse.move(x + sign * 300, y);
      await page.mouse.up();
      expect(await stateOf(page)).toEqual(end);
    });

    test("follows the wheel", async ({ page }) => {
      const { x, y } = await boxOf(page, "#viewport");
      await page.mouse.move(x + 50, y + 50);
      await page.mouse.wheel(middle.scrollLeft, 0);
      await expect.poll(() => stateOf(page)).toEqual(middle);
    });
  });
}

test.describe("the direction", () => {
  test("can change while the area is scrolled, with syncScrollbars()", async ({ page }) => {
    await show(page, `<div id="around">${WIDE}</div>`);
    // Not every browser sends a `scroll` when the direction takes the area back to its start.
    const turn = (dir: string) =>
      page.evaluate((value) => {
        document.getElementById("around")!.dir = value;
        const viewport = document.getElementById("viewport") as HTMLElement & {
          syncScrollbars(): void;
        };
        viewport.syncScrollbars();
      }, dir);
    const { ltr, rtl } = DIRECTIONS;
    await scrollTo(page, 400);

    await turn("rtl");
    expect(await stateOf(page)).toEqual(rtl.start);
    await page.locator("#scrollbar").focus();
    await page.keyboard.press("PageDown");
    expect(await stateOf(page)).toEqual(rtl.middle);

    await turn("ltr");
    expect(await stateOf(page)).toEqual(ltr.start);
    await page.keyboard.press("End");
    expect(await stateOf(page)).toEqual(ltr.end);
  });

  test("can change around a viewport that has its own, with syncScrollbars()", async ({ page }) => {
    await show(page, WIDE.replace('id="viewport"', 'id="viewport" dir="ltr"'));
    await scrollTo(page, 400);
    await page.evaluate(() => {
      document.body.dir = "rtl";
      const viewport = document.getElementById("viewport") as HTMLElement & {
        syncScrollbars(): void;
      };
      viewport.syncScrollbars();
    });
    expect(await stateOf(page)).toEqual(DIRECTIONS.ltr.middle);
  });

  test("keeps the value inside the range with fractional sizes", async ({ page }) => {
    const fractional = WIDE.replace("width: 400px", "width: 301.37px").replace(
      "1200px",
      "903.73px",
    );
    await show(page, `<div dir="rtl">${fractional}</div>`);
    await page.locator("#scrollbar").focus();
    for (const key of ["ArrowLeft", "ArrowRight", "ArrowRight", "ArrowRight"]) {
      await page.keyboard.press(key);
      await nextFrames(page);
    }
    expect(await stateOf(page)).toMatchObject({ now: 0, before: false });
    const property = await page
      .locator("#viewport")
      .evaluate((viewport) => viewport.style.getPropertyValue("--scroll-area-overflow-x-start"));
    expect(parseFloat(property)).toBe(0);

    await page.keyboard.press("End");
    const { now, max, after } = await stateOf(page);
    expect(now).toBeLessThanOrEqual(max);
    expect(now).toBeGreaterThan(max - 2);
    expect(after).toBe(false);
  });

  // In vertical text, the scroll starts at the side of the first line, in any direction.
  for (const [mode, dir, side] of [
    ["vertical-lr", "rtl", "ltr"],
    ["vertical-lr", "ltr", "ltr"],
    ["vertical-rl", "ltr", "rtl"],
    ["vertical-rl", "rtl", "rtl"],
  ] as const) {
    test(`does not say where ${mode} text starts, with ${dir}`, async ({ page }) => {
      await show(page, `<div dir="${dir}" style="writing-mode: ${mode}">${WIDE}</div>`);
      const { start, middle, end } = DIRECTIONS[side];
      for (const place of [middle, end, start]) {
        await scrollTo(page, place.scrollLeft);
        expect(await stateOf(page)).toEqual(place);
      }
      await page.locator("#scrollbar").focus();
      await page.keyboard.press("End");
      expect(await stateOf(page)).toEqual(end);
      await page.keyboard.press("PageUp");
      expect(await stateOf(page)).toEqual(middle);
      const { x, y, width, height } = await boxOf(page, "#scrollbar");
      await scrollTo(page, 0);
      await page.mouse.click(x + width / 2, y + height / 2);
      expect(await stateOf(page)).toEqual(middle);
    });
  }

  test("can come from the text, with dir=auto", async ({ page }) => {
    await show(page, `<div dir="auto">${WIDE.replace("wide", "שלום")}</div>`);
    await scrollTo(page, -400);
    expect(await stateOf(page)).toEqual(DIRECTIONS.rtl.middle);
  });

  test("can be another one in the viewport", async ({ page }) => {
    const around = `<div dir="rtl">${WIDE.replace('id="viewport"', 'id="viewport" dir="ltr"')}</div>`;
    await show(page, around);
    for (const place of Object.values(DIRECTIONS.ltr).reverse()) {
      await scrollTo(page, place.scrollLeft);
      expect(await stateOf(page)).toEqual(place);
    }
  });
});

/**
 * An area of `size`, with a track as long as it and 600px of content. It is less wide than the one
 * around it, whose scrollbar it would cover.
 */
function nestable(id: string, orientation: string, { size = 300, inside = "", first = false }) {
  const isVertical = orientation === "vertical";
  const rest = isVertical ? "height: 600px; width: 100%" : "width: 600px; height: 100px";
  const across = size - 50;
  const box = isVertical
    ? `height: ${size}px; width: ${across}px`
    : `width: ${size}px; height: ${across}px`;
  const viewport = `
    <hp-scroll-area-viewport id="${id}-viewport">
      <hp-scroll-area-content><div style="${rest}">${inside}</div></hp-scroll-area-content>
    </hp-scroll-area-viewport>`;
  const scrollbar = `
    <hp-scroll-area-scrollbar id="${id}-scrollbar" orientation="${orientation}">
      <hp-scroll-area-thumb id="${id}-thumb"></hp-scroll-area-thumb>
    </hp-scroll-area-scrollbar>`;
  const parts = first ? scrollbar + viewport : viewport + scrollbar;
  return `<hp-scroll-area id="${id}" style="${box}">${parts}</hp-scroll-area>`;
}

for (const orientation of ["vertical", "horizontal"]) {
  for (const first of [false, true]) {
    const order = first ? "before" : "after";
    test.describe(`nested ${orientation} areas, with the scrollbar ${order} the viewport`, () => {
      const isVertical = orientation === "vertical";
      const inner = nestable("inner", orientation, { size: 120, first });

      /** What the scrollbar says, and the length of the thumb and its distance from the start. */
      async function thumbOf(page: Page, id: string) {
        await nextFrames(page);
        const scrollbar = page.locator(`#${id}-scrollbar`);
        const track = await boxOf(page, `#${id}-scrollbar`);
        const thumb = await boxOf(page, `#${id}-thumb`);
        return {
          now: Number(await scrollbar.getAttribute("aria-valuenow")),
          state: await scrollbar.getAttribute("data-state"),
          length: Math.round(isVertical ? thumb.height : thumb.width),
          place: Math.round(isVertical ? thumb.y - track.y : thumb.x - track.x),
        };
      }

      /** Each thumb is as long as the part of the content that is seen, in a track of `size`. */
      const at = (now: number, size: number) => ({
        now,
        state: "visible",
        length: size ** 2 / 600,
        place: (now * size) / 600,
      });

      /** Turns the wheel over the end of the outer area, where the inner one is not. */
      async function wheelOverOuter(page: Page, distance: number) {
        const { x, y, width, height } = await boxOf(page, "#outer-viewport");
        if (isVertical) await page.mouse.move(x + width / 2, y + 250);
        else await page.mouse.move(x + 250, y + height / 2);
        await page.mouse.wheel(isVertical ? 0 : distance, isVertical ? distance : 0);
        await expect.poll(async () => (await thumbOf(page, "outer")).now).toBe(distance);
      }

      /** Without the wheel: after one, a browser can keep the next ones for the same area. */
      const scrollArea = (page: Page, id: string, distance: number) =>
        page
          .locator(`#${id}-viewport`)
          .evaluate((viewport, to) => viewport.scrollTo(to, to), distance);

      test("scroll each one with its own thumb", async ({ page }) => {
        await show(page, nestable("outer", orientation, { inside: inner, first }));
        expect(await thumbOf(page, "outer")).toEqual(at(0, 300));
        expect(await thumbOf(page, "inner")).toEqual(at(0, 120));

        await scrollArea(page, "inner", 100);
        expect(await thumbOf(page, "outer")).toEqual(at(0, 300));
        expect(await thumbOf(page, "inner")).toEqual(at(100, 120));

        await wheelOverOuter(page, 60);
        expect(await thumbOf(page, "outer")).toEqual(at(60, 300));
        expect(await thumbOf(page, "inner")).toEqual(at(100, 120));
      });

      test("drag the outer thumb, and move each one with the keyboard", async ({ page }) => {
        await show(page, nestable("outer", orientation, { inside: inner, first }));
        const box = await boxOf(page, "#outer-thumb");
        const x = Math.round(box.x + box.width / 2);
        const y = Math.round(box.y + box.height / 2);
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(isVertical ? x : x + 30, isVertical ? y + 30 : y);
        await page.mouse.up();
        expect(await thumbOf(page, "outer")).toEqual(at(60, 300));
        expect(await thumbOf(page, "inner")).toEqual(at(0, 120));

        await page.locator("#inner-scrollbar").focus();
        await page.keyboard.press("End");
        await page.locator("#outer-scrollbar").focus();
        await page.keyboard.press("Home");
        expect(await thumbOf(page, "inner")).toEqual(at(480, 120));
        expect(await thumbOf(page, "outer")).toEqual(at(0, 300));
      });

      test("stay apart when the inner one arrives later, is replaced and moves", async ({
        page,
      }) => {
        const others = ["outer", "other"].map((id) => nestable(id, orientation, { first }));
        await show(page, others.join(""));
        const place = (id: string) =>
          page.locator(`#${id}-viewport > hp-scroll-area-content > div`);

        for (const distance of [60, 120]) {
          await place("outer").evaluate((content, html) => (content.innerHTML = html), inner);
          await scrollArea(page, "outer", distance);
          expect(await thumbOf(page, "outer")).toEqual(at(distance, 300));
          expect(await thumbOf(page, "inner")).toEqual(at(0, 120));
        }

        await place("other").evaluate((content) =>
          content.append(document.getElementById("inner")!),
        );
        await scrollArea(page, "inner", 100);
        await scrollArea(page, "outer", 180);
        expect(await thumbOf(page, "outer")).toEqual(at(180, 300));
        expect(await thumbOf(page, "other")).toEqual(at(0, 300));
        expect(await thumbOf(page, "inner")).toEqual(at(100, 120));
      });
    });
  }
}

/** What the scrolls and the size of an area say, in its attributes and for its CSS. */
const overflowOf = (page: Page, id: string) =>
  page.evaluate((id) => {
    const [area, viewport, scrollbar, thumb] = ["", "-viewport", "-scrollbar", "-thumb"].map(
      (part) => document.getElementById(id + part),
    );
    return {
      attributes: area!
        .getAttributeNames()
        .filter((name) => name.includes("overflow"))
        .sort(),
      start: getComputedStyle(viewport!).getPropertyValue("--scroll-area-overflow-y-start"),
      end: getComputedStyle(viewport!).getPropertyValue("--scroll-area-overflow-y-end"),
      now: scrollbar?.getAttribute("aria-valuenow"),
      state: scrollbar?.getAttribute("data-state"),
      thumb: Math.round(thumb?.getBoundingClientRect().height ?? 0),
    };
  }, id);

/** An area of 300px, which scrolls 300px, at `now`. */
const scrolledTo = (now: number) => ({
  attributes: [
    "data-has-overflow-y",
    "data-overflow-y-end",
    ...(now ? ["data-overflow-y-start"] : []),
  ],
  start: `${now}px`,
  end: `${300 - now}px`,
  now: String(now),
  state: "visible",
  thumb: 150,
});

test.describe("the state before the first scroll", () => {
  const AREA = nestable("area", "vertical", {});
  const SCROLLBAR = `
    <hp-scroll-area-scrollbar id="area-scrollbar" orientation="vertical">
      <hp-scroll-area-thumb id="area-thumb"></hp-scroll-area-thumb>
    </hp-scroll-area-scrollbar>`;

  test("is there in the first frame, without a scroll", async ({ page }) => {
    await loadPage(page, `<style>${STYLES}</style><main></main>`, ["scroll-area"]);
    const inFirstFrame = await page.evaluate(async (html) => {
      document.querySelector("main")!.innerHTML = html;
      await new Promise(requestAnimationFrame);
      return document.getElementById("area")!.hasAttribute("data-overflow-y-end");
    }, AREA);
    expect(inFirstFrame).toBe(true);
    expect(await overflowOf(page, "area")).toEqual(scrolledTo(0));
  });

  test("counts a scroll from before the element is defined", async ({ page }) => {
    await loadPage(page, `<style>${STYLES}</style>${AREA}`, []);
    await page.locator("#area-viewport").evaluate((viewport) => (viewport.scrollTop = 100));
    await nextFrames(page);
    await page.addScriptTag({ path: join(PACKAGES, "scroll-area/dist/index.umd.cjs") });
    await nextFrames(page);
    expect(await overflowOf(page, "area")).toEqual(scrolledTo(100));
  });

  test("is the one of the new place when the area moves", async ({ page }) => {
    await show(page, `${AREA}<main></main>`);
    await page.locator("#area-viewport").evaluate((viewport) => (viewport.scrollTop = 100));
    await nextFrames(page);
    expect(await overflowOf(page, "area")).toEqual(scrolledTo(100));
    await page.evaluate(() =>
      document.querySelector("main")!.append(document.getElementById("area")!),
    );
    await nextFrames(page);
    // The browser takes it back to its start.
    const now = await page.locator("#area-viewport").evaluate((viewport) => viewport.scrollTop);
    expect(await overflowOf(page, "area")).toEqual(scrolledTo(now));
  });

  test("reaches a scrollbar and a thumb that arrive later", async ({ page }) => {
    await show(page, AREA);
    await page.evaluate((html) => {
      document.getElementById("area-scrollbar")!.remove();
      document.getElementById("area-viewport")!.insertAdjacentHTML("afterend", html);
    }, SCROLLBAR);
    await nextFrames(page);
    expect(await overflowOf(page, "area")).toEqual(scrolledTo(0));

    await page.evaluate(() => {
      const thumb = document.createElement("hp-scroll-area-thumb");
      thumb.id = "area-thumb";
      document.getElementById("area-thumb")!.replaceWith(thumb);
    });
    await nextFrames(page);
    expect(await overflowOf(page, "area")).toEqual(scrolledTo(0));
  });

  test("points the scrollbar at a viewport that replaces another one", async ({ page }) => {
    await show(page, AREA);
    const ids = await page.evaluate(async () => {
      const viewport = document.getElementById("area-viewport")!;
      const other = viewport.cloneNode(true) as HTMLElement;
      other.id = "other";
      viewport.replaceWith(other);
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      return document.getElementById("area-scrollbar")!.getAttribute("aria-controls");
    });
    expect(ids).toBe("other");
  });

  test("is written when the content arrives after the other parts", async ({ page }) => {
    await show(page, AREA);
    await page.locator("#area hp-scroll-area-content").evaluate(async (content) => {
      const viewport = content.parentElement!;
      content.remove();
      document.getElementById("area")!.append(document.getElementById("area-scrollbar")!);
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      viewport.append(content);
    });
    await nextFrames(page);
    expect(await overflowOf(page, "area")).toEqual(scrolledTo(0));
  });

  test.describe("in an area without a box", () => {
    const setDisplay = (page: Page, display: string) =>
      page.evaluate((value) => (document.getElementById("area")!.style.display = value), display);

    test("stays as it was when a part connects", async ({ page }) => {
      await show(page, AREA);
      await page.locator("#area-viewport").evaluate((viewport) => (viewport.scrollTop = 100));
      await nextFrames(page);
      await setDisplay(page, "none");
      await page.evaluate(() => {
        const area = document.getElementById("area")!;
        area.append(document.createElement("hp-scroll-area-corner"));
        area.append(document.getElementById("area-scrollbar")!);
      });
      await nextFrames(page);
      // Still hidden: when it is shown, some browsers take it back to its start.
      expect(await overflowOf(page, "area")).toEqual({ ...scrolledTo(100), thumb: 0 });
    });

    test("is right with syncScrollbars() once the area is shown", async ({ page }) => {
      await show(page, AREA.replace('style="', 'style="display: none; '));
      const scrollbar = page.locator("#area-scrollbar");
      await expect(scrollbar).toHaveAttribute("aria-controls", "area-viewport");
      await expect(scrollbar).toHaveAttribute("aria-valuenow", "0");
      await expect(scrollbar).toHaveAttribute("aria-valuemax", "0");
      expect((await overflowOf(page, "area")).attributes).toEqual([]);

      await setDisplay(page, "");
      await page.evaluate(() => {
        const viewport = document.getElementById("area-viewport") as HTMLElement & {
          syncScrollbars(): void;
        };
        viewport.syncScrollbars();
      });
      expect(await overflowOf(page, "area")).toEqual(scrolledTo(0));
    });

    // The scrollbar has nothing to show yet, and is over the edge of the content.
    for (const orientation of ["vertical", "horizontal"]) {
      test(`lets the ${orientation} edge be pressed once it is shown`, async ({ page }) => {
        const button = `<button id="button" style="display: block; width: 100%; height: 250px">Save</button>`;
        const markup = nestable("area", orientation, { inside: button });
        await show(page, markup.replace('style="', 'style="display: none; '));
        await setDisplay(page, "");
        await nextFrames(page);
        await page.locator("#button").evaluate((button) => {
          button.addEventListener("click", () => (button.textContent = "Saved"));
        });

        const { x, y, width, height } = await boxOf(page, "#area");
        if (orientation === "vertical") await page.mouse.click(x + width - 4, y + 100);
        else await page.mouse.click(x + 100, y + height - 4);
        await expect(page.locator("#button")).toHaveText("Saved");
        const scrolled = await page
          .locator("#area-viewport")
          .evaluate(({ scrollTop, scrollLeft }) => [scrollTop, scrollLeft]);
        expect(scrolled).toEqual([0, 0]);
      });
    }

    test("is not confused with one of zero size", async ({ page }) => {
      await show(page, AREA.replace("height: 300px", "height: 0px"));
      expect(await overflowOf(page, "area")).toMatchObject({
        attributes: ["data-has-overflow-y", "data-overflow-y-end"],
        end: "600px",
        state: "visible",
      });
    });
  });

  test("is not the one of the outer area in an inner one", async ({ page }) => {
    const inner = nestable("inner", "vertical", { size: 120 });
    await show(page, nestable("outer", "vertical", { inside: inner }));
    await page.locator("#outer-viewport").evaluate((viewport) => (viewport.scrollTop = 100));
    await nextFrames(page);
    expect(await overflowOf(page, "outer")).toEqual(scrolledTo(100));
    expect(await overflowOf(page, "inner")).toMatchObject({ start: "0px", end: "480px", now: "0" });
  });

  // To write between two reads makes the browser do the layout again for each area.
  test("is read for all the areas before it is written", async ({ page }) => {
    await show(page, "<main></main>");
    const layouts = async () => {
      const session = await page.context().newCDPSession(page);
      await session.send("Performance.enable");
      const { metrics } = await session.send("Performance.getMetrics");
      return metrics.find(({ name }) => name === "LayoutCount")!.value;
    };
    test.skip(
      page.context().browser()!.browserType().name() !== "chromium",
      "only Chromium counts",
    );
    const many = Array.from({ length: 50 }, (_, i) => nestable(`area${i}`, "vertical", {}));
    const before = await layouts();
    await page.evaluate(
      (html) => (document.querySelector("main")!.innerHTML = html),
      many.join(""),
    );
    await nextFrames(page);
    expect(await overflowOf(page, "area49")).toEqual(scrolledTo(0));
    expect((await layouts()) - before).toBeLessThan(10);
  });
});
