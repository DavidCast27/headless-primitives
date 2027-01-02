/**
 * The rules that other libraries learned from their bugs: presses that are not a plain click,
 * what the page does at the same time, and layers that share the page with something else.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { ruleGroup } from "./lib/cells.js";
import {
  EMPTY,
  isFieldWithList,
  layerMarkup,
  LayerOnPage,
  loadStage,
  pressPage,
  SETTLE,
  watchKeys,
} from "./lib/layer.js";
import { PACKAGES } from "./lib/page.js";
import { allLayers, layers, type LayerSubject } from "./subjects/layers.js";

const { layersOf, cell, checkLists } = ruleGroup("X", allLayers);

// Playwright hides the scrollbars of Chromium, and X4 presses one.
test.use({
  launchOptions: [
    async ({ launchOptions }, use) => {
      await use({ ...launchOptions, ignoreDefaultArgs: ["--hide-scrollbars"] });
    },
    { scope: "worker" },
  ],
});

/** The other layer, in the rules that need one of another component. */
const POPOVER = layers.find(({ name }) => name === "popover")!;
/** What is around both, in the rule that needs three. */
const DIALOG = layers.find(({ name }) => name === "dialog")!;

const isModal = ({ expects }: LayerSubject) => expects.tabOut === "trap";
const closesWithEscape = ({ expects }: LayerSubject) => expects.escape === "close";
const closesWithPress = ({ expects }: LayerSubject) => expects.outsidePress === "close";
/** While it is open, a press reaches the controls of the page. */
const leavesPageInReach = (subject: LayerSubject) => !isModal(subject);

async function show(
  page: Page,
  subject: LayerSubject,
  options?: Parameters<LayerSubject["markup"]>[1],
) {
  await loadStage(page, layerMarkup(subject, "layer", options), [subject.package]);
  return new LayerOnPage(page, subject, "layer");
}

/** Shows `subject` with the id "layer", and `other` beside it with the id "other". */
async function showBoth(page: Page, subject: LayerSubject, other: LayerSubject) {
  const markup = `${layerMarkup(subject, "layer")}
    <div style="position: fixed; left: 600px; top: 20px">${layerMarkup(other, "other")}</div>`;
  await loadStage(page, markup, [...new Set([subject.package, other.package])]);
  return [new LayerOnPage(page, subject, "layer"), new LayerOnPage(page, other, "other")] as const;
}

/**
 * A point where a press does nothing but be outside: it leaves the focus where it is, because
 * most layers also close when they lose it. Under a modal only its backdrop is in reach.
 */
async function quietPoint({ page, subject }: LayerOnPage): Promise<[number, number]> {
  if (isModal(subject)) return EMPTY;
  const { x, y } = (await page.locator("#quiet").boundingBox())!;
  return [x + 5, y + 5];
}

/** `markup` in an open shadow root. What is in `slotted` stays outside of it. */
const inShadowRoot = (markup: string, slotted = "") =>
  `<div id="host"><template shadowrootmode="open">${markup}</template>${slotted}</div>`;

/** Gives the styles of the page to the shadow root of inShadowRoot(). */
async function styleShadowRoot(page: Page) {
  await page.locator("#host").evaluate((host) => {
    for (const style of document.querySelectorAll("style")) {
      host.shadowRoot!.append(style.cloneNode(true));
    }
  });
}

/** Checks that `top` closes with one Escape and that each of `others` is still open. */
async function checkOneEscape(check: typeof expect, top: LayerOnPage, others: LayerOnPage[]) {
  await top.page.keyboard.press("Escape");
  await top.checkCloses(check, `${top.id} closes`);
  for (const other of others) {
    check(await other.content.getAttribute("data-state"), `${other.id} stays`).toBe("open");
  }
}

// X1: one Escape closes one layer, also when each one comes from another copy of the package.
for (const subject of layersOf("X1").filter(
  (layer) => layer.expects.contains && closesWithEscape(layer),
)) {
  // A tag can be defined only once, so the second copy has its own.
  const asCopy = (text: string) =>
    text.replaceAll(new RegExp(`(?<![\\w-])hp-(?=${subject.package}\\b)`, "g"), "copy-");
  const read = (path: string) => readFileSync(join(PACKAGES, path), "utf8");

  // After a press on plain text the focus is on the page. Then the way of the key through the
  // elements no longer says which layer is on top: the two copies have to agree on it.
  for (const way of ["after opening", "after a press on its text"]) {
    const title = "two copies, one Escape for each";
    test(
      ...cell(subject, "X1", way, title, async ({ page, judge }) => {
        const inner = asCopy(layerMarkup(subject, "inner"));
        await loadStage(page, layerMarkup(subject, "outer", { inner }), [subject.package]);
        await page.addStyleTag({ content: asCopy(read("utils/src/base.css")) });
        await page.addScriptTag({ content: asCopy(read(`${subject.package}/dist/index.umd.cjs`)) });
        const [outerLayer, innerLayer] = ["outer", "inner"].map(
          (id) => new LayerOnPage(page, subject, id),
        );
        await outerLayer.open();
        await innerLayer.open();
        if (way === "after a press on its text") await innerLayer.part("text").click();
        expect(await outerLayer.settledState()).toBe("open");
        await innerLayer.expectOpen();

        const check = judge();
        await checkOneEscape(check, innerLayer, [outerLayer]);
        await checkOneEscape(check, outerLayer, []);
      }),
    );
  }
}

// X2: a press closes it, also on an element that hides its events from the page around it.
for (const subject of layersOf("X2").filter(
  (layer) => closesWithPress(layer) && leavesPageInReach(layer),
)) {
  test(
    ...cell(subject, "X2", "", "a press that is stopped closes it", async ({ page, judge }) => {
      const layer = await show(page, subject);
      await layer.open();
      await page.locator("#quiet").evaluate((element) => {
        for (const type of ["pointerdown", "mousedown", "pointerup", "mouseup", "click"]) {
          element.addEventListener(type, (event) => event.stopPropagation());
        }
      });
      await page.locator("#quiet").click();
      await layer.checkCloses(judge());
    }),
  );
}

// X3: a drag that crosses its edge closes nothing. A layer that closes when the press starts
// does not wait to see where it ends.
for (const subject of layersOf("X3").filter(closesWithPress)) {
  const press = async (layer: LayerOnPage, from: "inside" | "outside") => {
    const { mouse } = layer.page;
    // The text of a drawer that slides in starts outside of the window, where a press proves nothing.
    await layer.finishMoving();
    const box = (await layer.part("text").boundingBox())!;
    expect(box.x, "its text is in the window").toBeGreaterThanOrEqual(0);
    const inside: [number, number] = [box.x + box.width / 2, box.y + box.height / 2];
    const outside = await quietPoint(layer);
    const [start, end] = from === "inside" ? [inside, outside] : [outside, inside];
    await mouse.move(...start);
    await mouse.down();
    await mouse.move(...end, { steps: 4 });
    await mouse.up();
  };

  // One that opens with hover also closes when the pointer leaves it.
  const starts = subject.openWithHover ? (["outside"] as const) : (["inside", "outside"] as const);
  for (const from of starts) {
    const closes = subject.expects.pressEvent === "pointerdown" && from === "outside";
    const title = `a press that only starts ${from} ${closes ? "closes it" : "does nothing"}`;
    test(
      ...cell(subject, "X3", `from ${from}`, title, async ({ page, judge }) => {
        const layer = await show(page, subject);
        await layer.open();
        await press(layer, from);
        const check = judge();
        if (closes) {
          await layer.checkCloses(check);
          return;
        }
        check(await layer.settledState()).toBe("open");
        // The next press works. Here the pointer that goes there would be enough to close it.
        if (subject.openWithHover) return;
        await page.mouse.click(...(await quietPoint(layer)));
        await layer.checkCloses(check);
      }),
    );
  }
}

/**
 * With its own style it takes room, also on the systems that draw it over the page. WebKit needs
 * the style before it shows the page.
 */
const SCROLLBAR = `<style>
  ::-webkit-scrollbar { width: 16px; background: #ddd; }
  ::-webkit-scrollbar-thumb { background: #555; }
</style>`;

// X4: a press on the scrollbar of the page is not a press outside. A modal hides it.
for (const subject of layersOf("X4").filter(leavesPageInReach)) {
  const closes = subject.expects.pressEvent === "pointerdown";
  const title = `a press on the scrollbar ${closes ? "closes it" : "does nothing"}`;
  test(
    ...cell(subject, "X4", "", title, async ({ page, browserName, judge }) => {
      test.skip(browserName === "firefox", "Firefox shows no scrollbar without a window");
      await loadStage(page, SCROLLBAR + layerMarkup(subject, "layer"), [subject.package]);
      const layer = new LayerOnPage(page, subject, "layer");
      await layer.open();
      const width = await page.evaluate(() => innerWidth - document.documentElement.clientWidth);
      expect(width, "the scrollbar").toBeGreaterThan(0);
      // Its thumb is at the top, so the press does not scroll.
      await page.mouse.click(page.viewportSize()!.width - width / 2, 20);
      expect(await page.evaluate(() => window.scrollY)).toBe(0);

      const check = judge();
      if (closes) await layer.checkCloses(check);
      else check(await layer.settledState()).toBe("open");
    }),
  );
}

// X5: a press on its own trigger closes it, and nothing opens it again.
for (const subject of layersOf("X5").filter(({ expects }) => expects.triggerPress === "toggle")) {
  test(
    ...cell(subject, "X5", "", "a press on its trigger closes it", async ({ page, judge }) => {
      const layer = await show(page, subject);
      await layer.open();
      const states = await layer.watchStates();
      const countCloseEvents = await layer.countCloseEvents();
      await layer.trigger.click();
      const check = judge();
      await layer.checkCloses(check);
      check(await states()).toEqual(["closed"]);
      check(await countCloseEvents()).toBe(1);
    }),
  );
}

// X6: a press on the trigger of another layer closes this one and opens that one.
for (const subject of layersOf("X6")) {
  const checkChange = async (
    check: typeof expect,
    { closes, opens }: { closes: LayerOnPage; opens: LayerOnPage },
  ) => {
    await check(opens.content, `${opens.id} opens`).toHaveAttribute("data-state", "open");
    await closes.checkCloses(check, `${closes.id} closes`);
    check(await opens.content.getAttribute("data-state"), `${opens.id} stays`).toBe("open");
  };

  if (closesWithPress(subject) && leavesPageInReach(subject)) {
    const title = "a press on the trigger of a popover closes it";
    test(
      ...cell(subject, "X6", "closes", title, async ({ page, judge }) => {
        const [layer, popover] = await showBoth(page, subject, POPOVER);
        await layer.open();
        await popover.trigger.click();
        await checkChange(judge(), { closes: layer, opens: popover });
      }),
    );
  }

  // The popover with another popover is the case above.
  if (subject.expects.triggerPress !== "nothing" && subject !== POPOVER) {
    const title = "a press on its trigger closes an open popover";
    test(
      ...cell(subject, "X6", "opens", title, async ({ page, judge }) => {
        const [layer, popover] = await showBoth(page, subject, POPOVER);
        await popover.open();
        // Which comes first, the click or what the pointer opens, must not depend on the machine.
        if (subject.openWithHover) {
          await subject.openWithHover(layer);
          await layer.expectOpen();
        }
        await layer.trigger.click();
        await checkChange(judge(), { closes: popover, opens: layer });
      }),
    );
  }

  if (subject.canHaveOther) {
    const title = "a press on its other trigger changes the panel";
    test(
      ...cell(subject, "X6", "its other panel", title, async ({ page, judge }) => {
        const layer = await show(page, subject, { withOther: true });
        const other = new LayerOnPage(page, subject, "layer-other");
        await layer.open();
        await other.trigger.click();
        await checkChange(judge(), { closes: layer, opens: other });
      }),
    );
  }
}

// X7: the window loses the focus and gets it back. The user did nothing in the page.
const ALWAYS_FOCUSED =
  "Playwright tells every page that it has the focus, and only Chromium can stop";
for (const subject of layersOf("X7")) {
  const leaveAndComeBack = async ({ page }: LayerOnPage) => {
    // Playwright tells every page that it has the focus.
    const devtools = await page.context().newCDPSession(page);
    await devtools.send("Emulation.setFocusEmulationEnabled", { enabled: false });
    const other = await page.context().newPage();
    await other.bringToFront();
    await page.waitForFunction(() => !document.hasFocus());
    await page.waitForTimeout(SETTLE);
    await page.bringToFront();
    await page.waitForFunction(() => document.hasFocus());
  };

  test(
    ...cell(subject, "X7", "open", "another window does not close it", async (args) => {
      const { page, browserName, judge } = args;
      test.skip(browserName !== "chromium", ALWAYS_FOCUSED);
      const layer = await show(page, subject);
      await layer.open();
      const states = await layer.watchStates();
      await leaveAndComeBack(layer);
      const check = judge();
      check(await layer.settledState()).toBe("open");
      check(await states()).toEqual([]);
    }),
  );

  if (subject.opensOnFocus) {
    const title = "coming back from another window does not open it";
    test(
      ...cell(subject, "X7", "closed", title, async ({ page, browserName, judge }) => {
        test.skip(browserName !== "chromium", ALWAYS_FOCUSED);
        const layer = await show(page, subject);
        await layer.open();
        await page.keyboard.press("Escape");
        await layer.checkCloses(expect);
        await expect(layer.trigger).toBeFocused();
        const states = await layer.watchStates();
        await leaveAndComeBack(layer);
        const check = judge();
        check(await layer.settledState()).toBe("closed");
        check(await states()).toEqual([]);
      }),
    );
  }
}

// X8: the page can see that a layer used an Escape, and a layer sees that the page did.
for (const subject of layersOf("X8").filter(closesWithEscape)) {
  test(
    ...cell(subject, "X8", "used", "it uses the Escape that closes it", async (args) => {
      const { page, judge } = args;
      const layer = await show(page, subject);
      await layer.open();
      const lastKey = await watchKeys(page);
      await page.keyboard.press("Escape");
      const check = judge();
      await check(layer.content).toHaveAttribute("data-state", "closed");
      check((await lastKey()).used).toBe(true);
    }),
  );

  if (leavesPageInReach(subject)) {
    const title = "with the focus on the page, the page does not get the Escape";
    test(
      ...cell(subject, "X8", "focus on the page", title, async ({ page, judge }) => {
        const layer = await show(page, subject);
        await layer.openFromCode();
        await layer.settledState();
        // Some take the focus when they open.
        await page.evaluate(() => (document.activeElement as HTMLElement).blur());
        await expect(page.locator("body")).toBeFocused();
        expect(await layer.settledState()).toBe("open");
        const heard = await page.evaluateHandle(() => {
          const keys: string[] = [];
          document.body.addEventListener("keydown", ({ key }) => keys.push(key));
          return keys;
        });
        const lastKey = await watchKeys(page);
        await page.keyboard.press("Escape");
        const check = judge();
        await check(layer.content).toHaveAttribute("data-state", "closed");
        check((await lastKey()).used, "the layer used the key").toBe(true);
        check(await heard.evaluate((keys) => keys), "what the page heard").toEqual([]);
      }),
    );
  }

  const { closesWithOthers } = subject.expects;
  const title = `an Escape that the page used ${closesWithOthers ? "closes it" : "does nothing"}`;
  test(
    ...cell(subject, "X8", "cancelled by the page", title, async ({ page, judge }) => {
      const layer = await show(page, subject);
      await layer.open();
      await subject.focusInside?.(layer);
      const focused = layer.root.locator(":focus");
      await expect(focused).toHaveCount(1);
      await focused.evaluate((element) => {
        // Before any listener of the layer, which can have one on this same element.
        element.addEventListener("keydown", (event) => event.preventDefault(), { capture: true });
      });
      await page.keyboard.press("Escape");
      const check = judge();
      if (closesWithOthers) await layer.checkCloses(check);
      else check(await layer.settledState()).toBe("open");
    }),
  );
}

// X9: whatever closes it, the page has the styles that it had.
for (const subject of layersOf("X9")) {
  /** The order of the declarations makes no difference. */
  const pageAttributes = (page: Page) =>
    page.evaluate(() =>
      [document.documentElement, document.body].flatMap((element) => [
        ...Array.from(element.attributes, ({ name, value }) =>
          name === "style" ? "" : name + value,
        ),
        ...Array.from(element.style, (name) => name + element.style.getPropertyValue(name)).sort(),
      ]),
    );
  const setStyles = (page: Page) =>
    page.evaluate(() => document.body.setAttribute("style", "overflow-y: scroll; cursor: auto;"));

  test(
    ...cell(subject, "X9", "", "it leaves no style on the page", async ({ page, judge }) => {
      const layer = await show(page, subject);
      await setStyles(page);
      const before = await pageAttributes(page);
      const ways: Record<string, () => Promise<unknown>> = {
        "from code": () => layer.closeFromCode(),
      };
      if (closesWithEscape(subject)) ways.Escape = () => page.keyboard.press("Escape");
      if (closesWithPress(subject)) ways["a press outside"] = () => pressPage(page);
      ways.removed = () => layer.root.evaluate((root) => root.remove());

      const check = judge();
      for (const [way, close] of Object.entries(ways)) {
        await layer.part("before").focus();
        await layer.open();
        await close();
        if (way !== "removed") {
          await check(layer.content, way).toHaveAttribute("data-state", "closed");
        }
        await check.poll(() => pageAttributes(page), way).toEqual(before);
      }
      await page.waitForTimeout(SETTLE);
      check(await pageAttributes(page), "later").toEqual(before);
    }),
  );

  // The one inside is still open, but the slot that showed it is gone.
  if (isModal(subject)) {
    const title = "removed with another one open in its slot, it leaves no style on the page";
    test(
      ...cell(subject, "X9", "with a slot", title, async ({ page, judge }) => {
        const outer = new LayerOnPage(page, subject, "outer");
        const inner = new LayerOnPage(page, subject, "inner");
        await loadStage(
          page,
          inShadowRoot(
            layerMarkup(subject, "outer", { inner: "<slot></slot>" }),
            layerMarkup(subject, "inner"),
          ),
          [subject.package],
        );
        await styleShadowRoot(page);
        await setStyles(page);
        const before = await pageAttributes(page);
        await outer.open();
        await inner.open();
        await outer.root.evaluate((root) => root.remove());
        await expect(inner.content).toBeHidden();
        const check = judge();
        await check.poll(() => pageAttributes(page)).toEqual(before);
      }),
    );
  }
}

// X10: it works as in the page when it is in a shadow root, where the page sees only the host.
for (const subject of layersOf("X10")) {
  const showInShadowRoot = async (page: Page, options?: { inner: string }) => {
    const markup = inShadowRoot(layerMarkup(subject, "layer", options));
    await loadStage(page, markup, [...new Set([subject.package, POPOVER.package])]);
    await styleShadowRoot(page);
    return new LayerOnPage(page, subject, "layer");
  };

  const escapeTitle = closesWithEscape(subject) ? "Escape closes it" : "it uses Escape";
  test(
    ...cell(subject, "X10", "Escape", escapeTitle, async ({ page, judge }) => {
      const layer = await showInShadowRoot(page);
      await layer.open();
      const lastKey = await watchKeys(page);
      await page.keyboard.press("Escape");
      const check = judge();
      if (closesWithEscape(subject)) {
        await layer.checkCloses(check);
      } else {
        check((await lastKey()).used, "the layer used the key").toBe(true);
        check(await layer.settledState()).toBe("open");
      }
    }),
  );

  if (closesWithPress(subject)) {
    test(
      ...cell(subject, "X10", "press", "a press outside closes it", async ({ page, judge }) => {
        const layer = await showInShadowRoot(page);
        await layer.open();
        await page.mouse.click(...(await quietPoint(layer)));
        await layer.checkCloses(judge());
      }),
    );
  }

  if (!subject.skip.S5) {
    const title = "a press on its text does nothing";
    test(
      ...cell(subject, "X10", "press on its text", title, async ({ page, judge }) => {
        const layer = await showInShadowRoot(page);
        await layer.open();
        await layer.part("text").click();
        judge()(await layer.settledState()).toBe("open");
      }),
    );
  }

  if (subject.expects.contains) {
    const title = "one Escape closes only the popover in it";
    test(
      ...cell(subject, "X10", "nested", title, async ({ page, judge }) => {
        const outer = await showInShadowRoot(page, { inner: layerMarkup(POPOVER, "inner") });
        const inner = new LayerOnPage(page, POPOVER, "inner");
        await outer.open();
        await inner.open();
        expect(await outer.settledState()).toBe("open");
        await checkOneEscape(judge(), inner, [outer]);
      }),
    );
  }
}

// X11: a tap is a press, and a scroll with the finger is not.
test.describe("on a touch screen", () => {
  test.use({ hasTouch: true });

  for (const subject of layersOf("X11").filter(closesWithPress)) {
    test(
      ...cell(subject, "X11", "tap", "a tap outside closes it", async ({ page, judge }) => {
        const layer = await show(page, subject);
        await layer.open();
        await page.touchscreen.tap(...(await quietPoint(layer)));
        await layer.checkCloses(judge());
      }),
    );

    // The others close because the page scrolls.
    if (subject.expects.scroll === "stay") {
      const closes = subject.expects.pressEvent === "pointerdown";
      const title = `a scroll with the finger ${closes ? "closes it" : "does nothing"}`;
      test(
        ...cell(subject, "X11", "scroll", title, async ({ page, browserName, judge }) => {
          test.skip(browserName !== "chromium", "Playwright can only tap, and Chromium can drag");
          const layer = await show(page, subject);
          await layer.open();
          const devtools = await page.context().newCDPSession(page);
          const [x, bottom] = EMPTY;
          const touch = (type: "touchStart" | "touchMove" | "touchEnd", y?: number) =>
            devtools.send("Input.dispatchTouchEvent", {
              type,
              touchPoints: y === undefined ? [] : [{ x, y }],
            });
          await touch("touchStart", bottom);
          for (let y = bottom - 20; y > bottom - 200; y -= 20) await touch("touchMove", y);
          await touch("touchEnd");
          // The page under a modal does not scroll.
          if (leavesPageInReach(subject)) {
            await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
          }
          const check = judge();
          if (closes) await layer.checkCloses(check);
          else check(await layer.settledState()).toBe("open");
        }),
      );
    }
  }
});

// X12: an Escape right after the opening is for the layer that opens.
for (const subject of layersOf("X12").filter(closesWithEscape)) {
  test(
    ...cell(subject, "X12", "", "Escape right after opening closes it", async (args) => {
      const { page, judge } = args;
      const layer = await show(page, subject);
      await page.locator("#control").focus();
      // Real keys come in another task.
      await layer.root.evaluate((root, source) => {
        new Function(`return ${source}`)()(root);
        const init = { key: "Escape", code: "Escape", keyCode: 27 };
        document.activeElement!.dispatchEvent(
          new KeyboardEvent("keydown", {
            ...init,
            bubbles: true,
            cancelable: true,
            composed: true,
          }),
        );
      }, String(subject.openFromCode));
      const check = judge();
      check(await layer.settledState()).toBe("closed");
    }),
  );
}

// X13: of two layers side by side, Escape closes the one that opened last.
for (const subject of layersOf("X13").filter(closesWithEscape)) {
  for (const order of ["last", "first"]) {
    test(
      ...cell(
        subject,
        "X13",
        `opened ${order}`,
        `with a popover beside it, it closes ${order}`,
        async ({ page, judge }) => {
          const [layer, popover] = await showBoth(page, subject, POPOVER);
          const [first, last] = order === "last" ? [popover, layer] : [layer, popover];
          await page.locator("#control").focus();
          // From code: a press on the trigger of the second one closes the first one.
          await first.openFromCode();
          await last.openFromCode();
          expect(await first.settledState(), "both are open").toBe("open");
          expect(await last.content.getAttribute("data-state"), "both are open").toBe("open");

          const check = judge();
          const { closesWithOthers } = first.subject.expects;
          await checkOneEscape(check, last, closesWithOthers ? [] : [first]);
          if (closesWithOthers) await first.checkCloses(check);
        },
      ),
    );
  }
}

// X14: three levels need three Escapes.
for (const subject of layersOf("X14").filter(
  (layer) => layer.expects.contains && closesWithEscape(layer),
)) {
  const title = "between a dialog and a popover, one Escape for each";
  test(
    ...cell(subject, "X14", "", title, async ({ page, judge }) => {
      await page.setViewportSize({ width: 1280, height: 1000 });
      const popover = layerMarkup(POPOVER, "inner");
      const middle = layerMarkup(subject, "middle", { inner: popover });
      const packages = new Set([DIALOG.package, subject.package, POPOVER.package]);
      await loadStage(page, layerMarkup(DIALOG, "outer", { inner: middle }), [...packages]);
      const outerLayer = new LayerOnPage(page, DIALOG, "outer");
      const middleLayer = new LayerOnPage(page, subject, "middle");
      const innerLayer = new LayerOnPage(page, POPOVER, "inner");
      for (const layer of [outerLayer, middleLayer, innerLayer]) await layer.open();
      expect(await middleLayer.settledState()).toBe("open");

      const check = judge();
      await checkOneEscape(check, innerLayer, [middleLayer, outerLayer]);
      await checkOneEscape(check, middleLayer, [outerLayer]);
      await checkOneEscape(check, outerLayer, []);
    }),
  );
}

// X15: the page scrolls, or the window changes its size.
for (const subject of layersOf("X15")) {
  const changes = {
    scroll: async (page: Page) => {
      await page.evaluate(() => window.scrollBy(0, 100));
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(100);
    },
    resize: async (page: Page) => {
      await page.setViewportSize({ width: 1270, height: 700 });
    },
  };
  const { scroll, contains } = subject.expects;

  if (scroll === "close") {
    for (const [way, change] of Object.entries(changes)) {
      test(
        ...cell(subject, "X15", way, `a ${way} closes it`, async ({ page, judge }) => {
          const layer = await show(page, subject);
          await layer.open();
          // It ignores the scroll that it causes itself.
          expect(await layer.settledState()).toBe("open");
          await change(page);
          await layer.checkCloses(judge());
        }),
      );
    }
  }

  if (scroll === "stay" || contains) {
    const inner = scroll === "close" ? "with a modal open in it" : "";
    const title = "a scroll and a resize do nothing";
    test(
      ...cell(subject, "X15", inner, title, async ({ page, judge }) => {
        const markup = layerMarkup(subject, "layer", {
          inner: inner && layerMarkup(DIALOG, "inner"),
        });
        const packages = inner ? [subject.package, DIALOG.package] : [subject.package];
        await loadStage(page, markup, packages);
        const layer = new LayerOnPage(page, subject, "layer");
        await layer.open();
        if (inner) {
          await new LayerOnPage(page, DIALOG, "inner").open();
          expect(await layer.settledState()).toBe("open");
        }
        await changes.scroll(page);
        await changes.resize(page);
        judge()(await layer.settledState()).toBe("open");
      }),
    );
  }
}

// X16: a native modal and a layer. The one on top gets the first Escape.
for (const subject of layersOf("X16")) {
  const isNativeOpen = (page: Page) =>
    page.locator("#native").evaluate((dialog: HTMLDialogElement) => dialog.open);

  // The others close when the focus goes to the native one.
  if (subject.expects.tabOut !== "close") {
    for (const focus of ["in it", "on the page"]) {
      const title = "Escape closes only the native dialog over it";
      test(
        ...cell(subject, "X16", `under, focus ${focus}`, title, async ({ page, judge }) => {
          const layer = await show(page, subject);
          await layer.open();
          await page.evaluate((focus) => {
            document.body.insertAdjacentHTML(
              "beforeend",
              `<dialog id="native"><button id="native-button">Native</button></dialog>`,
            );
            document.querySelector<HTMLDialogElement>("#native")!.showModal();
            if (focus === "on the page") (document.activeElement as HTMLElement).blur();
          }, focus);
          const focused = page.locator(focus === "in it" ? "#native-button" : "body");
          await expect(focused).toBeFocused();
          expect(await layer.settledState()).toBe("open");

          await page.keyboard.press("Escape");
          const check = judge();
          await check.poll(() => isNativeOpen(page), "the native one closes").toBe(false);
          check(await layer.settledState()).toBe("open");
        }),
      );
    }
  }

  test(
    ...cell(subject, "X16", "inside", "in a native dialog, Escape is for it", async (args) => {
      const { page, judge } = args;
      const native = `<dialog id="native" style="width: 900px; height: 600px">
        ${layerMarkup(subject, "layer")}</dialog>`;
      await loadStage(page, native, [subject.package]);
      await page.locator("#native").evaluate((dialog: HTMLDialogElement) => dialog.showModal());
      const layer = new LayerOnPage(page, subject, "layer");
      await layer.open();

      const check = judge();
      await page.keyboard.press("Escape");
      if (closesWithEscape(subject)) await layer.checkCloses(check);
      else check(await layer.settledState()).toBe("open");
      check(await isNativeOpen(page), "the native one stays").toBe(true);
      if (closesWithEscape(subject)) {
        await page.keyboard.press("Escape");
        await check.poll(() => isNativeOpen(page), "then the native one closes").toBe(false);
      }
    }),
  );
}

// X17: one press can give several events, and it is still one press.
for (const subject of layersOf("X17")) {
  const title = "opened when a press starts, it stays";
  test(
    ...cell(subject, "X17", "pointerdown", title, async ({ page, judge }) => {
      const layer = await show(page, subject);
      const opened = await layer.openOnClickOf("#control", "pointerdown");
      await page.locator("#control").click({ delay: 50 });
      expect(await opened(), "the press opened it").toBe(1);
      const check = judge();
      check(await layer.settledState()).toBe("open");
      // Only that press is not for it.
      if (closesWithPress(subject)) {
        await page.mouse.click(...(await quietPoint(layer)));
        await layer.checkCloses(check, "the next press closes it");
      }
    }),
  );

  // A keyboard, assistive technology and code give a click and nothing before it.
  if (closesWithPress(subject) && leavesPageInReach(subject)) {
    const title = "a click with no press outside closes it";
    test(
      ...cell(subject, "X17", "only a click", title, async ({ page, judge }) => {
        const layer = await show(page, subject);
        await layer.open();
        await page.locator("#control").evaluate((control: HTMLElement) => control.click());
        await layer.checkCloses(judge());
      }),
    );
  }

  // The browser sends a second click to the control of the label.
  if (closesWithPress(subject) && leavesPageInReach(subject)) {
    test(
      ...cell(subject, "X17", "label", "a press on a label closes it once", async (args) => {
        const { page, judge } = args;
        const layer = await show(page, subject);
        await page.evaluate(() => {
          document.body.insertAdjacentHTML(
            "beforeend",
            `<label id="label" style="position: absolute; left: 1100px; top: 160px">
              Name <input style="width: 50px"></label>`,
          );
        });
        await layer.open();
        const states = await layer.watchStates();
        const countCloseEvents = await layer.countCloseEvents();
        await page.locator("#label").click({ position: { x: 5, y: 8 } });
        const check = judge();
        await layer.checkCloses(check);
        check(await states()).toEqual(["closed"]);
        check(await countCloseEvents()).toBe(1);
      }),
    );
  }

  // The field of the layer gets the second click of a label around all of it.
  if (isFieldWithList(subject)) {
    const title = "in a label, a press on an item closes it once";
    test(
      ...cell(subject, "X17", "label around it", title, async ({ page, judge }) => {
        await loadStage(page, `<label>Name ${subject.markup("layer")}</label>`, [subject.package]);
        const layer = new LayerOnPage(page, subject, "layer");
        await layer.open();
        const states = await layer.watchStates();
        await layer.part("choice").click();
        const check = judge();
        await layer.checkCloses(check);
        check(await states()).toEqual(["closed"]);
      }),
    );

    const controlTitle = "in a label, a press on a control in an item is also for the control";
    test(
      ...cell(subject, "X17", "control in a label", controlTitle, async ({ page, judge }) => {
        await loadStage(page, `<label>Name ${subject.markup("layer")}</label>`, [subject.package]);
        const layer = new LayerOnPage(page, subject, "layer");
        const box = page.locator("#box");
        await layer.part("choice").evaluate((item) => {
          const host = item.appendChild(document.createElement("span"));
          host.attachShadow({ mode: "open" }).innerHTML = `<input type="checkbox" id="box">`;
        });
        await layer.open();
        const states = await layer.watchStates();
        await box.click();
        const check = judge();
        await layer.checkCloses(check);
        check(await states()).toEqual(["closed"]);
        await check(box).toBeChecked();
      }),
    );
  }
}

// X18: a button of the page that opens and closes it. Each press gives one change. A layer that
// closes when the press starts needs its own method for that: the click always finds it closed.
for (const subject of layersOf("X18").filter(
  (layer) =>
    leavesPageInReach(layer) &&
    (layer.expects.pressEvent === "click" || layer.toggleFromCode !== undefined),
)) {
  const { openFromCode, closeFromCode, toggleFromCode } = subject;
  const toggleOnClick = (layer: LayerOnPage) =>
    layer.content.evaluate(
      (content, codes) => {
        const root = document.querySelector("#layer")!;
        const [whenOpen, whenClosed] = codes.map((code) => new Function(`return ${code}`)());
        document.querySelector("#control")!.addEventListener("click", () => {
          (content.getAttribute("data-state") === "open" ? whenOpen : whenClosed)(root);
        });
      },
      [toggleFromCode ?? closeFromCode, toggleFromCode ?? openFromCode].map(String),
    );
  const checkToggle = async (
    { page, judge }: { page: Page; judge: () => typeof expect },
    press: () => Promise<void>,
  ) => {
    const layer = await show(page, subject);
    await toggleOnClick(layer);
    const states = await layer.watchStates();
    const check = judge();
    await press();
    check(await layer.settledState(), "the first press opens it").toBe("open");
    check(await states(), "the first press").toEqual(["open"]);
    await press();
    check(await layer.settledState(), "the second press closes it").toBe("closed");
    check(await states(), "the second press").toEqual(["open", "closed"]);
  };

  const title = "each press on a button outside changes it once";
  test(
    ...cell(subject, "X18", "click", title, (args) =>
      checkToggle(args, () => args.page.locator("#control").click()),
    ),
  );

  test.describe("on a touch screen", () => {
    test.use({ hasTouch: true });
    test(
      ...cell(subject, "X18", "tap", title, (args) =>
        checkToggle(args, () => args.page.locator("#control").tap()),
      ),
    );
  });

  // The keyboard is not here: a menu has the focus in it, so its key cannot be on the button.
  test(
    ...cell(subject, "X18", "only a click", title, (args) =>
      checkToggle(args, () =>
        args.page.locator("#control").evaluate((control: HTMLElement) => control.click()),
      ),
    ),
  );
}

/**
 * Opens a plain `<div>` that the page uses as a modal: it covers the window, sets `inert` on the
 * rest of the page, and closes with an Escape that nothing else used.
 */
async function openPageModal(page: Page, focus: "in it" | "on the page") {
  await page.evaluate((focus) => {
    for (const element of document.body.children) element.toggleAttribute("inert", true);
    document.body.insertAdjacentHTML(
      "beforeend",
      `<div id="page-modal" role="dialog" aria-modal="true" aria-label="Of the page"
        style="position: fixed; inset: 0; z-index: 2147483647; background: #fff">
        <button id="page-modal-button" tabindex="0">In the modal</button></div>`,
    );
    const modal = document.querySelector<HTMLElement>("#page-modal")!;
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !event.defaultPrevented) modal.hidden = true;
    });
    if (focus === "in it") modal.querySelector("button")!.focus();
    else (document.activeElement as HTMLElement | null)?.blur();
  }, focus);
  await expect(page.locator(focus === "in it" ? "#page-modal-button" : "body")).toBeFocused();
}

// X19: a modal of the page makes the open layer inert. The key is for the modal.
for (const subject of layersOf("X19")) {
  const { tabOut, closesWithOthers } = subject.expects;
  const title = `Escape is for the modal, and the layer ${closesWithOthers ? "also closes" : "stays"}`;
  // The others close when the focus goes to the modal.
  const ways =
    tabOut === "close" ? (["on the page"] as const) : (["in it", "on the page"] as const);
  for (const focus of ways) {
    test(
      ...cell(subject, "X19", `focus ${focus}`, title, async ({ page, judge }) => {
        const layer = await show(page, subject);
        // From code: one that opened with the focus of its trigger closes when it loses it.
        await layer.openFromCode();
        await openPageModal(page, focus);
        expect(await layer.settledState()).toBe("open");

        const lastKey = await watchKeys(page);
        await page.keyboard.press("Escape");
        const check = judge();
        check((await lastKey()).used, "a layer used the key").toBe(false);
        await check(page.locator("#page-modal"), "the modal closes").toBeHidden();
        if (closesWithOthers) await layer.checkCloses(check);
        else check(await layer.settledState()).toBe("open");
      }),
    );
  }
}

// X20: a press on that modal closes no dialog: not one that is inert, and not with the layer
// around it.
for (const subject of layersOf("X20")) {
  const checkPress = async (
    { page, judge }: { page: Page; judge: () => typeof expect },
    [outer, inner]: readonly [LayerSubject, LayerSubject],
  ) => {
    const markup = layerMarkup(outer, "outer", { inner: layerMarkup(inner, "inner") });
    await loadStage(page, markup, [...new Set([outer.package, inner.package])]);
    const both = [new LayerOnPage(page, outer, "outer"), new LayerOnPage(page, inner, "inner")];
    for (const layer of both) await layer.open();
    await openPageModal(page, "on the page");
    const modals = both.filter((layer) => isModal(layer.subject));
    for (const layer of modals) expect(await layer.settledState(), layer.id).toBe("open");

    await pressPage(page);
    const check = judge();
    for (const layer of modals) {
      check(await layer.settledState(), layer.id).toBe("open");
      // One that closed around it would hide it.
      await check(layer.content, layer.id).toBeVisible();
    }
  };

  const title = "a press on a modal of the page does not close the dialog";
  test(
    ...cell(subject, "X20", "in a dialog", title, (args) => checkPress(args, [DIALOG, subject])),
  );
  if (subject.expects.contains) {
    test(
      ...cell(subject, "X20", "around a dialog", title, (args) =>
        checkPress(args, [subject, DIALOG]),
      ),
    );
  }
}

// X21: the page makes inert only what is inside a layer, as a form that it is saving. Closing the
// layer would close the inert one with it, so the key is for the page.
for (const subject of layersOf("X21").filter(({ expects }) => expects.contains)) {
  const title = "with an inert popover in it, Escape is for the page";
  for (const focus of ["in it", "on the page"]) {
    test(
      ...cell(subject, "X21", `focus ${focus}`, title, async ({ page, judge }) => {
        const markup = layerMarkup(subject, "outer", { inner: layerMarkup(POPOVER, "inner") });
        await loadStage(page, markup, [...new Set([subject.package, POPOVER.package])]);
        const outer = new LayerOnPage(page, subject, "outer");
        const inner = new LayerOnPage(page, POPOVER, "inner");
        await outer.open();
        await inner.open();
        await inner.root.evaluate((root) => root.parentElement!.toggleAttribute("inert", true));
        if (focus === "in it") await outer.part("first").focus();
        else await page.evaluate(() => (document.activeElement as HTMLElement).blur());
        await expect(focus === "in it" ? outer.part("first") : page.locator("body")).toBeFocused();
        expect(await outer.settledState()).toBe("open");
        await inner.expectOpen();

        const lastKey = await watchKeys(page);
        await page.keyboard.press("Escape");
        const check = judge();
        check((await lastKey()).used, "a layer used the key").toBe(false);
        for (const layer of [inner, outer]) {
          check(await layer.settledState(), layer.id).toBe("open");
        }
      }),
    );
  }
}

checkLists();
