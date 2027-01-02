/** The rules that every panel placed by code keeps, so that the user can see it and use it. */
import { expect, test, type Page } from "@playwright/test";
import { ruleGroup } from "./lib/cells.js";
import { isFieldWithList } from "./lib/layer.js";
import { loadPage } from "./lib/page.js";
import { showPanel, watchFrames, WINDOW, type PanelScene, type PanelView } from "./lib/panel.js";
import { panels, type PanelSubject } from "./subjects/panels.js";

const { layersOf: panelsOf, cell, checkLists } = ruleGroup("P", panels);

test.use({ viewport: WINDOW });

/** All of it can be seen, with its whole height, and nothing scrolled for that. */
const IN_VIEW = {
  unseen: [],
  shrunkBy: 0,
  scrolled: { page: [0, 0], box: [0, 0] },
} satisfies Partial<PanelView>;

/** It is also where the user expects it: close to the anchor, and from its start edge. */
const IN_PLACE = { ...IN_VIEW, isNear: true, offset: 0 } satisfies Partial<PanelView>;

/** Room for the panel on every side. */
const MIDDLE = "left: 330px; top: 200px";

/** Where it opens, or where it goes if there is no room there. */
function sideOf({ opens }: PanelSubject, { dir = "ltr", flips = false } = {}): PanelView["side"] {
  if (opens === "below") return flips ? "above" : "below";
  return (dir === "ltr") === flips ? "left" : "right";
}

async function open(page: Page, subject: PanelSubject, scene: PanelScene) {
  const panel = await showPanel(page, subject, scene);
  await panel.open();
  return panel;
}

/** Whether it gets shorter when it fits on no side, and so does not cover its anchor. */
const getsShorter = ({ canScroll, opens }: PanelSubject) => canScroll && opens === "below";

const report = ({ rects }: PanelView) => `where it is: ${rects}`;

/**
 * What a panel that gets shorter leaves free of the `room` that it has, at most: its gap and a few
 * px. One that gets much shorter than that is also in view, but shows too little.
 */
const MARGIN = 15;

/** Checks that `view` is as `expected`, for a panel that has only `room` px for its height. */
function checkShorter(check: typeof expect, view: PanelView, expected: object, room: number) {
  // How much it loses depends on its gap.
  check(view, report(view)).toMatchObject({ ...expected, shrunkBy: view.shrunkBy });
  check(view.height, "it uses the room that there is").toBeGreaterThanOrEqual(room - MARGIN);
}

// P1: it has no room below.
for (const subject of panelsOf("P1")) {
  const isBelow = subject.opens === "below";
  const title = isBelow ? "without room below, it opens above" : "without room below, it moves up";
  test(
    ...cell(subject, "P1", "", title, async ({ page, judge }) => {
      const panel = await open(page, subject, { place: "left: 300px; top: 520px" });
      const view = await panel.view();
      judge()(view, report(view)).toMatchObject(
        isBelow ? { ...IN_PLACE, side: "above" } : { ...IN_VIEW, side: "right", isNear: true },
      );
    }),
  );
}

// P2: it has no room below nor above. One that can scroll gets shorter, and does not cover what
// the user opened it from. There is more room above.
for (const subject of panelsOf("P2")) {
  const title = getsShorter(subject)
    ? "without room on either side, it gets shorter on the larger one"
    : subject.neverCovers
      ? "without room on either side, it stays next to its anchor"
      : "without room on either side, it stays in the window";
  test(
    ...cell(subject, "P2", "", title, async ({ page, judge }) => {
      const panel = await open(page, subject, { place: "left: 300px; top: 290px", rows: 17 });
      const view = await panel.view();
      const check = judge();
      if (getsShorter(subject)) checkShorter(check, view, { ...IN_PLACE, side: "above" }, 300);
      else if (subject.neverCovers) {
        const { scrolled, shrunkBy } = IN_VIEW;
        check(view, report(view)).toMatchObject({
          side: "below",
          isNear: true,
          offset: 0,
          scrolled,
          shrunkBy,
        });
      } else check(view, report(view)).toMatchObject(IN_VIEW);
    }),
  );
}

// P3: the anchor is in a container that scrolls, and that cuts what is outside of it. Every item
// is in view or the user gets to it by scrolling the panel: a scroll of the page closes most.
const BOX = "left: 100px; top: 150px; width: 600px; height: 300px";
/** Too many for either side of the anchor in BOX. All of them fit in it only if nothing can scroll. */
const rowsForBox = ({ canScroll }: PanelSubject) => (canScroll ? 15 : 9);
/** What BOX has above the anchor. A menu at the pointer has no side, and uses all of it. */
const roomInBox = ({ opens }: PanelSubject) => (opens === "below" ? 210 : 300);
for (const subject of panelsOf("P3")) {
  for (const [way, rows, hasRoom] of [
    ["with room above", 5, true],
    ["without room", rowsForBox(subject), false],
  ] as const) {
    const title = "in a container that scrolls, every item can be seen";
    test(
      ...cell(subject, "P3", way, title, async ({ page, judge }) => {
        const place = "left: 30px; top: 200px";
        const panel = await open(page, subject, { box: BOX, place, rows });
        const view = await panel.view();
        const check = judge();
        const isNear = hasRoom || getsShorter(subject);
        const expected = { ...IN_VIEW, ...(isNear && { isNear }) };
        if (hasRoom || !subject.canScroll) check(view, report(view)).toMatchObject(expected);
        else checkShorter(check, view, expected, roomInBox(subject));
      }),
    );
  }
}

// P4: it starts where the text starts.
for (const subject of panelsOf("P4")) {
  for (const [way, dir] of [
    ["left to right", "ltr"],
    ["right to left", "rtl"],
  ] as const) {
    test(
      ...cell(subject, "P4", way, "it opens from the start edge", async ({ page, judge }) => {
        const panel = await open(page, subject, { place: MIDDLE, dir });
        const view = await panel.view();
        judge()(view, report(view)).toMatchObject({ ...IN_PLACE, side: sideOf(subject, { dir }) });
      }),
    );
  }
}

// P5: it has no room at the side where the text goes, or at any of the two.
for (const subject of panelsOf("P5")) {
  for (const [way, scene] of [
    ["left to right", { place: "left: 690px; top: 200px" }],
    ["right to left", { place: "left: 10px; top: 200px", dir: "rtl" }],
    ["wide", { place: MIDDLE, width: 560 }],
  ] satisfies [string, PanelScene][]) {
    const title = "without room at the side, it stays in the window";
    test(
      ...cell(subject, "P5", way, title, async ({ page, judge }) => {
        const panel = await open(page, subject, scene);
        const view = await panel.view();
        // One that opens at the side has no place there when it is wide.
        const isBeside = subject.opens === "below" || way !== "wide";
        judge()(view, report(view)).toMatchObject({
          ...IN_VIEW,
          ...(isBeside && { isNear: true }),
        });
      }),
    );
  }
  // The container cuts what is outside of it, and no scroll gets to what is before its start. The
  // panel is wider than the container: its end can be out of view, as it is out of the window.
  const title = "moved by the window, it does not go out of its container";
  test(
    ...cell(subject, "P5", "in a container", title, async ({ page, judge }) => {
      const box = "right: 0; top: 100px; width: 240px; height: 400px";
      const panel = await open(page, subject, { box, place: "left: 60px; top: 20px", width: 300 });
      const view = await panel.view();
      const unseen = view.unseen.filter((part) => part !== "right edge");
      judge()(unseen, report(view)).toEqual([]);
    }),
  );
}

// P6: something moves the anchor, and the panel stays open.
for (const subject of panelsOf("P6")) {
  const title = "it goes with its anchor";
  test(
    ...cell(subject, "P6", "the page changes", title, async ({ page, judge }) => {
      const panel = await open(page, subject, { place: MIDDLE });
      await page.locator("#stage").evaluate((stage) => {
        stage.style.top = "300px";
        stage.style.left = "350px";
      });
      const view = await panel.view();
      const check = judge();
      check(view, report(view)).toMatchObject({ ...IN_PLACE, side: sideOf(subject) });
      await check(panel.content).toHaveAttribute("data-state", "open");
    }),
  );

  if (subject.layer.expects.scroll === "close") continue;
  const isBelow = subject.opens === "below";

  test(
    ...cell(subject, "P6", "scroll", title, async ({ page, judge }) => {
      const panel = await showPanel(page, subject, { place: "left: 300px; top: 590px" });
      await page.evaluate(() => window.scrollTo(0, 300));
      await panel.open();
      // To where there is no room below, or for a submenu to where there is more.
      await page.evaluate((y) => window.scrollTo(0, y), isBelow ? 60 : 500);
      const view = await panel.view();
      judge()(view, report(view)).toMatchObject({
        ...IN_PLACE,
        scrolled: view.scrolled,
        side: sideOf(subject, { flips: isBelow }),
      });
    }),
  );

  test(
    ...cell(subject, "P6", "resize", title, async ({ page, judge }) => {
      const panel = await open(page, subject, { place: "right: 350px; top: 290px" });
      // The anchor goes to the left, and has no room below.
      await page.setViewportSize({ width: 700, height: 400 });
      await page.waitForFunction(() => window.innerWidth === 700 && window.innerHeight === 400);
      const view = await panel.view();
      judge()(view, report(view)).toMatchObject({
        ...IN_PLACE,
        side: sideOf(subject, { flips: isBelow }),
      });
    }),
  );
}

// P7: the arrow keys go through the items. A scroll of anything around the panel would move it,
// and closes most of them.
for (const subject of panelsOf("P7")) {
  const box = { box: BOX, place: "left: 30px; top: 10px", rows: rowsForBox(subject) };
  for (const [way, scene] of [
    ["in the page", { place: "left: 300px; top: 10px", rows: 15 }],
    ["in a container", box],
    ["with a smooth scroll", { ...box, css: "* { scroll-behavior: smooth; }" }],
  ] satisfies [string, PanelScene][]) {
    const title = "the highlighted item is in view, and only the panel scrolls";
    test(
      ...cell(subject, "P7", way, title, async ({ page, judge }) => {
        const panel = await open(page, subject, scene);
        // An item that scrolls to where the pointer is would get the highlight.
        await page.mouse.move(WINDOW.width - 5, WINDOW.height - 5);
        const { text: first } = await panel.highlighted();
        const visited = new Set(first ? [first] : []);
        const unseen: string[] = [];
        const items = scene.rows - 1;
        for (let press = 0; press < items; press++) {
          await page.keyboard.press("ArrowDown");
          const { text, isSeen } = await panel.highlighted();
          if (!text) break;
          visited.add(text);
          if (!isSeen) unseen.push(text);
        }
        judge()({
          state: await panel.content.getAttribute("data-state"),
          visited: visited.size,
          unseen,
          scrolled: await panel.scrolled(),
        }).toEqual({
          state: "open",
          visited: items,
          unseen: IN_VIEW.unseen,
          scrolled: IN_VIEW.scrolled,
        });
      }),
    );
  }
}

// P8: the block around it has a transform. It changes what the coordinates of the panel mean, and
// with a scale also their size.
for (const subject of panelsOf("P8")) {
  for (const [way, transform] of [
    ["moved", "translate(40px, 30px)"],
    ["scaled", "scale(0.75)"],
  ] as const) {
    test(
      ...cell(subject, "P8", way, "it is next to its anchor", async ({ page, judge }) => {
        const place = `${MIDDLE}; transform: ${transform}`;
        const panel = await open(page, subject, { place });
        const view = await panel.view();
        judge()(view, report(view)).toMatchObject({ ...IN_PLACE, side: sideOf(subject) });
      }),
    );
  }
}

// P9: what places it in every frame ends with it.
for (const subject of panelsOf("P9")) {
  const title = "it asks for no more frames";
  test(
    ...cell(subject, "P9", "closed", title, async ({ page, judge }) => {
      const panel = await showPanel(page, subject, { place: MIDDLE });
      const countFrames = await watchFrames(page);
      await panel.open();
      await page.keyboard.press("Escape");
      await expect(panel.content).toHaveAttribute("data-state", "closed");
      await panel.closeAround();
      judge()(await countFrames()).toBe(0);
    }),
  );

  test(
    ...cell(subject, "P9", "removed while open", title, async ({ page, judge }) => {
      const panel = await showPanel(page, subject, { place: MIDDLE });
      const countFrames = await watchFrames(page);
      await panel.open();
      // Each character changes the list, and with it the place.
      if (isFieldWithList(subject.layer)) await page.keyboard.type("a");
      await panel.expectOpen();
      await panel.root.evaluate((root) => root.remove());
      await panel.closeAround();
      judge()(await countFrames()).toBe(0);
    }),
  );
}

// P10: the page can style it by its place, such as an arrow or the origin of an animation.
for (const subject of panelsOf("P10")) {
  const isBelow = subject.opens === "below";
  for (const [way, flips] of [
    ["with room", false],
    ["without room", true],
  ] as const) {
    test(
      ...cell(subject, "P10", way, "its attributes say where it is", async ({ page, judge }) => {
        const noRoom = isBelow ? "left: 300px; top: 520px" : "left: 690px; top: 200px";
        const panel = await open(page, subject, { place: flips ? noRoom : MIDDLE });
        await panel.finishMoving();
        const [side, otherSide] = isBelow ? ["bottom", "top"] : ["inline-end", "inline-start"];
        judge()(await panel.placeAttributes()).toEqual({
          side: flips ? otherSide : side,
          align: "start",
        });
      }),
    );
  }
}

// The automatic width of a panel depends on where its left edge is in its container. The dropdown
// menu is the only one that keeps it: the others say in `base.css` how wide they are.
for (const [name, css, dir] of [
  ["at the end of its container", "display: flex; justify-content: right", "ltr"],
  [
    "before the end of its container",
    "display: flex; justify-content: right; padding-right: 30px",
    "ltr",
  ],
  ["at the end of its container, from right to left", "display: block", "rtl"],
] as const) {
  test(`dropdown-menu, trigger ${name}: its labels need one line`, async ({ page }) => {
    const label = "An item with a long label";
    const markup = `
      <style>
        #root { position: absolute; top: 20px; left: 300px; right: 10px; ${css} }
        hp-dropdown-menu-trigger { width: 60px }
        hp-dropdown-menu-item { white-space: normal }
      </style>
      <hp-dropdown-menu id="root" dir="${dir}">
        <hp-dropdown-menu-trigger>User</hp-dropdown-menu-trigger>
        <hp-dropdown-menu-content>
          <hp-dropdown-menu-item>${label}</hp-dropdown-menu-item>
          <hp-dropdown-menu-item>Short</hp-dropdown-menu-item>
        </hp-dropdown-menu-content>
      </hp-dropdown-menu>`;
    await loadPage(page, markup, ["dropdown-menu"]);
    await page.locator("hp-dropdown-menu-trigger").click();
    const items = page.locator("hp-dropdown-menu-item");
    await expect(items.first()).toBeInViewport({ ratio: 1 });
    const [long, short] = await items.evaluateAll((all) => all.map((item) => item.clientHeight));
    expect(long, "the height of an item in one line").toBe(short);
  });
}

// A panel that cannot scroll covers its trigger when it has no room. The next click there can be the
// second one of a double click, or the one of a user who the hover was faster than.
test.describe("menubar, a click where a panel has just covered the trigger", () => {
  const items = (count: number, value: string) =>
    Array.from({ length: count }, (_, i) => {
      return `<hp-menubar-item value="${value}-${i}">Item ${i}</hp-menubar-item>`;
    }).join("");

  /** Time only goes on with `clock.runFor()`: the browsers are not always fast enough. */
  async function loadMenubar(page: Page) {
    await page.clock.install({ time: 0 });
    await page.setViewportSize({ width: 400, height: 400 });
    const markup = `
      <style>
        hp-menubar { position: absolute; left: 190px; top: 190px; display: flex }
        [role="menuitem"] { height: 30px; box-sizing: border-box }
        hp-menubar-sub-trigger { width: 180px }
        hp-menubar-sub-content { width: 250px }
      </style>
      <hp-menubar aria-label="Main">
        <hp-menubar-menu value="file">
          <hp-menubar-trigger id="file">File</hp-menubar-trigger>
          <hp-menubar-content>
            <hp-menubar-sub>
              <hp-menubar-sub-trigger id="more">More</hp-menubar-sub-trigger>
              <hp-menubar-sub-content>${items(3, "more")}</hp-menubar-sub-content>
            </hp-menubar-sub>
          </hp-menubar-content>
        </hp-menubar-menu>
        <hp-menubar-menu value="edit">
          <hp-menubar-trigger id="edit">Edit</hp-menubar-trigger>
          <hp-menubar-content>${items(10, "edit")}</hp-menubar-content>
        </hp-menubar-menu>
      </hp-menubar>`;
    await loadPage(page, markup, ["menubar"]);
    // Far from the start: the clock goes on while the page loads.
    await page.clock.pauseAt(3_600_000);
    await page.evaluate(() => {
      document.addEventListener("hp-select", (event) => {
        document.body.dataset.selected = (event as CustomEvent<{ value: string }>).detail.value;
      });
    });
    const centerOf = async (id: string) => {
      const { x, y, width, height } = (await page.locator(id).boundingBox())!;
      return [x + width / 2, y + height / 2] as const;
    };
    const open = page.locator('[role="menu"][data-state="open"]');
    const checkIsCovered = async (point: readonly [number, number], value: string) => {
      const over = await page.evaluate(([x, y]) => {
        return document.elementFromPoint(x, y)?.closest("[value]")?.getAttribute("value");
      }, point);
      expect(over, "what is over the trigger").toContain(value);
    };
    const checkNothingHappens = async (count: number) => {
      await page.clock.runFor(100);
      await expect(page.locator("body")).not.toHaveAttribute("data-selected");
      await expect(open).toHaveCount(count);
    };
    return { centerOf, checkIsCovered, checkNothingHappens };
  }

  test("a double click chooses nothing", async ({ page }) => {
    const menu = await loadMenubar(page);
    const point = await menu.centerOf("#edit");
    await page.mouse.click(...point);
    await page.clock.runFor(300);
    await menu.checkIsCovered(point, "edit-");
    await page.mouse.click(...point, { clickCount: 2 });
    await menu.checkNothingHappens(1);
  });

  test("one click after the hover opened it chooses nothing", async ({ page }) => {
    const menu = await loadMenubar(page);
    await page.mouse.click(...(await menu.centerOf("#file")));
    await page.clock.runFor(1000);
    const point = await menu.centerOf("#edit");
    await page.mouse.move(...point);
    await page.clock.runFor(300);
    await menu.checkIsCovered(point, "edit-");
    await page.mouse.click(...point);
    await menu.checkNothingHappens(1);
  });

  test("one click on the trigger of a submenu chooses nothing", async ({ page }) => {
    const menu = await loadMenubar(page);
    await page.mouse.click(...(await menu.centerOf("#file")));
    await page.clock.runFor(1000);
    const point = await menu.centerOf("#more");
    await page.mouse.move(...point);
    // The hover opens it after 100ms.
    await page.clock.runFor(400);
    await menu.checkIsCovered(point, "more-");
    await page.mouse.click(...point);
    await menu.checkNothingHappens(2);
  });

  test("the keyboard chooses at once", async ({ page }) => {
    await loadMenubar(page);
    await page.locator("#edit").focus();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(page.locator("body")).toHaveAttribute("data-selected", "edit-0");
  });

  test.describe("on a touch screen", () => {
    test.use({ hasTouch: true });
    test("a second tap chooses nothing", async ({ page }) => {
      const menu = await loadMenubar(page);
      const point = await menu.centerOf("#edit");
      await page.touchscreen.tap(...point);
      await page.clock.runFor(400);
      await menu.checkIsCovered(point, "edit-");
      await page.touchscreen.tap(...point);
      await menu.checkNothingHappens(1);
    });
  });
});

// Their content is anything that the page puts there, and they go by the window.
for (const name of ["popover", "hover-card"]) {
  const subject = panels.find((panel) => panel.name === name)!;

  test(`${name}: it moves along the window and keeps its edge`, async ({ page }) => {
    const panel = await open(page, subject, { place: "left: 690px; top: 200px" });
    await panel.finishMoving();
    const box = (await panel.content.boundingBox())!;
    expect(Math.round(WINDOW.width - box.x - box.width), "its distance to the window").toBe(8);
    expect(await panel.placeAttributes()).toEqual({ side: "bottom", align: "start" });
  });

  test(`${name}: taller than its container, it opens where the window has room`, async ({
    page,
  }) => {
    const box = "left: 100px; top: 280px; width: 600px; height: 300px; transform: translate(0, 0)";
    const scene = { box, place: "left: 30px; top: 240px", rows: 12 };
    const panel = await open(page, subject, scene);
    const view = await panel.view();
    expect(view, report(view)).toMatchObject({ side: "above", isNear: true });
  });

  for (const angle of [90, 180]) {
    test(`${name}: it stays next to its trigger in a block turned ${angle}deg`, async ({
      page,
    }) => {
      const place = `${MIDDLE}; transform: rotate(${angle}deg)`;
      const panel = await open(page, subject, { place });
      const view = await panel.view();
      expect(view, report(view)).toMatchObject({ unseen: [], isNear: true });
    });
  }
}

// It has room on no side, so it covers its trigger.
test.describe("popover, a press where the panel has just covered the trigger", () => {
  /** Time only goes on with `clock.runFor()`: the browsers are not always fast enough. */
  async function openCovering(page: Page, content: string) {
    await page.clock.install({ time: 0 });
    await page.setViewportSize({ width: 400, height: 400 });
    const markup = `
      <style>
        #root { position: absolute; left: 150px; top: 190px }
        #trigger { display: block; width: 80px; height: 20px }
        #content { display: grid; width: 200px; background: #fff }
        #content > * { height: 30px; margin: 0 }
      </style>
      <hp-popover id="root">
        <hp-popover-trigger id="trigger">Open</hp-popover-trigger>
        <hp-popover-content id="content">${content.repeat(12)}</hp-popover-content>
      </hp-popover>`;
    await loadPage(page, markup, ["popover"]);
    // Far from the start: the clock goes on while the page loads.
    await page.clock.pauseAt(3_600_000);
    await page.evaluate(() => {
      for (const type of ["pointerdown", "mousedown", "click", "input"]) {
        document.addEventListener(type, ({ target }) => {
          if ((target as Element).closest("#content")) document.body.dataset.got = type;
        });
      }
    });
    const { x, y, width, height } = (await page.locator("#trigger").boundingBox())!;
    const point = [x + width / 2, y + height / 2] as const;
    const panel = page.locator("#content");
    return {
      point,
      async checkIsCovered() {
        await expect(panel).toHaveAttribute("data-state", "open");
        const isCovered = await panel.evaluate(
          (content, [x, y]) => content.contains(document.elementFromPoint(x, y)),
          point,
        );
        expect(isCovered, "the panel is over the trigger").toBe(true);
      },
      async checkNothingHappens() {
        await page.clock.runFor(100);
        await expect(page.locator("body")).not.toHaveAttribute("data-got");
        await expect(panel).toHaveAttribute("data-state", "open");
      },
    };
  }

  test("a double click presses nothing in it", async ({ page }) => {
    const { point, ...panel } = await openCovering(page, "<button>Button</button>");
    await page.mouse.click(...point);
    await page.clock.runFor(300);
    await panel.checkIsCovered();
    await page.mouse.click(...point, { clickCount: 2 });
    await panel.checkNothingHappens();
  });

  test("a later press gets to what is in it", async ({ page }) => {
    const { point, ...panel } = await openCovering(page, "<button>Button</button>");
    await page.mouse.click(...point);
    await page.clock.runFor(2000);
    await panel.checkIsCovered();
    await page.mouse.click(...point);
    await expect(page.locator("body")).toHaveAttribute("data-got", "click");
  });

  test.describe("on a touch screen", () => {
    test.use({ hasTouch: true });
    for (const [name, content] of [
      ["button", "<button>Button</button>"],
      // The browser moves it with the touch itself, before any event of a mouse.
      ["slider", '<input type="range" value="0">'],
    ] as const) {
      test(`a second tap does nothing to a ${name}`, async ({ page }) => {
        const { point, ...panel } = await openCovering(page, content);
        await page.touchscreen.tap(...point);
        await page.clock.runFor(300);
        await panel.checkIsCovered();
        await page.touchscreen.tap(...point);
        await panel.checkNothingHappens();
      });
    }

    test("a later tap moves a slider", async ({ page }) => {
      const { point, ...panel } = await openCovering(page, '<input type="range" value="0">');
      await page.touchscreen.tap(...point);
      await page.clock.runFor(2000);
      await panel.checkIsCovered();
      await page.touchscreen.tap(...point);
      await expect(page.locator("body")).toHaveAttribute("data-got", /input|click/);
    });
  });
});

// The user opens it on the way to a click on the link, and can need a while for that.
for (const [name, window, top, height] of [
  ["a card of 360px", { width: 1000, height: 640 }, 310, 360],
  // A laptop with a zoom of 200%.
  ["a small window", { width: 640, height: 395 }, 189, 200],
] as const) {
  for (const wait of [200, 1200]) {
    const title = `hover-card, ${name} without room: the link works ${wait}ms after it opens`;
    test(title, async ({ page }) => {
      await page.clock.install({ time: 0 });
      await page.setViewportSize(window);
      const markup = `
        <style>
          #root { position: absolute; left: 150px; top: ${top}px; font: 14px/20px sans-serif }
          #content { background: #fff }
          #content a { display: block; width: 200px; height: ${height}px }
        </style>
        <hp-hover-card id="root">
          <hp-hover-card-trigger><a id="link" href="#link">A link</a></hp-hover-card-trigger>
          <hp-hover-card-content id="content"><a href="#card">Card</a></hp-hover-card-content>
        </hp-hover-card>`;
      await loadPage(page, markup, ["hover-card"]);
      await page.clock.pauseAt(3_600_000);
      const { x, y, width, height: lineHeight } = (await page.locator("#link").boundingBox())!;
      const point = [x + width / 2, y + lineHeight / 2] as const;
      await page.mouse.move(...point);
      await page.clock.runFor(700 + wait);
      await expect(page.locator("#content")).toHaveAttribute("data-state", "open");
      await page.evaluate(() => {
        document.addEventListener("click", (event) => {
          event.preventDefault();
          document.body.dataset.clicked = (event.target as Element).getAttribute("href") ?? "none";
        });
      });
      await page.mouse.click(...point);
      await expect(page.locator("body")).toHaveAttribute("data-clicked", "#link");
    });
  }
}

// P11: the component writes inline styles to make it fit, over the ones of the page.
for (const subject of panelsOf("P11")) {
  const title = "once closed, it has the inline styles of the page";
  test(
    ...cell(subject, "P11", "", title, async ({ page, judge }) => {
      // Where some need a limit to fit.
      const scene = { place: "left: 300px; top: 290px", rows: 17 };
      const panel = await showPanel(page, subject, scene);
      await panel.content.evaluate((content) => {
        content.style.cssText += "; min-width: 120px; max-height: 400px; margin-right: 3px";
      });
      const ofThePage = await panel.inlineStyles();
      await panel.open();
      await panel.finishMoving();
      await page.keyboard.press("Escape");
      await expect(panel.content).toHaveAttribute("data-state", "closed");
      await judge()
        .poll(() => panel.inlineStyles())
        .toEqual(ofThePage);
    }),
  );
}

checkLists();
