/** The rules that two layers keep when one is open inside the other. */
import { expect, test, type Page } from "@playwright/test";
import { ruleGroup } from "./lib/cells.js";
import {
  layerMarkup,
  LayerOnPage,
  leavePointer,
  loadStage,
  pressPage,
  turnWheel,
} from "./lib/layer.js";
import { allLayers, layersInside, type LayerSubject } from "./subjects/layers.js";

const { layersOf, cell, checkLists } = ruleGroup("N", allLayers);

interface Pair {
  outer: LayerOnPage;
  inner: LayerOnPage;
}

/** How the inner layer is opened. "from inside" also puts the focus in it, if it can have it. */
type Way = "" | "from inside" | "opened with hover";

/** Every pair that `rule` says something about. */
const pairsOf = (rule: string) =>
  layersOf(rule).flatMap((outer) => layersInside(outer).map((inner) => ({ outer, inner })));

const isModal = ({ expects }: LayerSubject) => expects.tabOut === "trap";

/** The animations still run, but hundreds of tests do not wait for their full time. */
const FAST_MOTION = `<style>
  :root { --hp-duration-fast: 10ms; --hp-duration: 10ms; --hp-duration-slow: 10ms; }
</style>`;

/** Shows one inside the other and opens both. */
async function openBoth(page: Page, outer: LayerSubject, inner: LayerSubject, way: Way = "") {
  const isMenu = !outer.expects.contains;
  // Only items go in a menu, so what is inside one has no button before it.
  const markup = isMenu
    ? inner.markup("inner", { item: `hp-${outer.package}-item` })
    : layerMarkup(inner, "inner");
  await loadStage(page, FAST_MOTION + layerMarkup(outer, "outer", { inner: markup }), [
    ...new Set([outer.package, inner.package]),
  ]);
  const pair: Pair = {
    outer: new LayerOnPage(page, outer, "outer"),
    inner: new LayerOnPage(page, inner, "inner"),
  };

  await pair.outer.open();
  await outer.focusInside?.(pair.outer);
  await expect(pair.outer.focused).toHaveCount(1);

  if (way === "opened with hover") {
    await inner.openWithHover!(pair.inner);
  } else if (isMenu && inner.openWithHover && inner.opensOnFocus) {
    // Its trigger is an item, and the arrows of the menu take the focus there.
    while (!(await pair.inner.hasFocusOnTrigger())) await outer.focusInside!(pair.outer);
  } else {
    await inner.open(pair.inner);
  }
  await pair.inner.expectOpen();
  if (way === "from inside" && inner.focusInside) {
    // A modal takes the focus when it opens. A press in it could leave the pointer outside of
    // the outer one, which then closes if it is one that opens with hover.
    if (!isModal(inner)) await inner.focusInside(pair.inner);
    await expect(pair.inner.focused).toHaveCount(1);
  }
  await pair.inner.finishMoving();
  await pair.inner.expectOpen();
  await pair.outer.expectOpen();
  return pair;
}

/** Checks both, and again after the time in which one of them could still change. */
async function checkStates(
  check: typeof expect,
  { outer, inner }: Pair,
  expected: { outer: string; inner: string },
) {
  await check(inner.content, "the inner one").toHaveAttribute("data-state", expected.inner);
  await check(outer.content, "the outer one").toHaveAttribute("data-state", expected.outer);
  const settled = {
    inner: await inner.settledState(),
    outer: await outer.content.getAttribute("data-state"),
  };
  check(settled, "they stay like that").toEqual(expected);
}

/** One Escape, and what closes an inner layer that stays open after it. */
async function closeInner(check: typeof expect, { outer, inner }: Pair) {
  await inner.page.keyboard.press("Escape");
  await check(outer.content, "the outer one").toHaveAttribute("data-state", "open");
  if (inner.subject.expects.escape === "block") await inner.part("choice").click();
  await check(inner.content, "the inner one").toHaveAttribute("data-state", "closed");
}

// N1: one Escape closes only the inner one. N6 does the same with the focus inside of it.
for (const { outer, inner } of pairsOf("N1")) {
  const innerState = inner.expects.escape === "close" ? "closed" : "open";
  const title =
    innerState === "closed" ? "Escape closes only the inner one" : "Escape does nothing";
  const ways: Way[] = inner.openWithHover ? ["", "opened with hover"] : [""];
  for (const way of ways) {
    test(
      ...cell(outer, "N1", `> ${inner.name} ${way}`.trim(), title, async ({ page, judge }) => {
        const pair = await openBoth(page, outer, inner, way);
        const check = judge();
        await page.keyboard.press("Escape");
        await checkStates(check, pair, { outer: "open", inner: innerState });
      }),
    );
  }
}

// N2: after the inner one has closed, the next Escape closes the outer one.
for (const { outer, inner } of pairsOf("N2")) {
  const title = "the next Escape closes the outer one";
  test(
    ...cell(outer, "N2", `> ${inner.name}`, title, async ({ page, judge }) => {
      const pair = await openBoth(page, outer, inner);
      const check = judge();
      await closeInner(check, pair);
      await page.keyboard.press("Escape");
      await checkStates(check, pair, { outer: "closed", inner: "closed" });
    }),
  );
}

// N3: a press inside the outer one and outside the inner one closes only the inner one.
for (const { outer, inner } of pairsOf("N3")) {
  const innerState = inner.expects.outsidePress === "block" ? "open" : "closed";
  const title =
    innerState === "closed"
      ? "a press between them closes only the inner one"
      : "a press between them does nothing";
  test(
    ...cell(outer, "N3", `> ${inner.name}`, title, async ({ page, judge }) => {
      const pair = await openBoth(page, outer, inner);
      await pair.outer.pressTextAround(pair.inner);
      await checkStates(judge(), pair, { outer: "open", inner: innerState });
    }),
  );
}

// N4: a press outside both closes both, or only the inner one if that one is a modal. An
// alert-dialog takes the press and stays.
for (const { outer, inner } of pairsOf("N4")) {
  const innerState = inner.expects.outsidePress === "block" ? "open" : "closed";
  const isProtected = isModal(inner) || outer.expects.outsidePress === "block";
  const title =
    innerState === "open"
      ? "a press outside does nothing"
      : `a press outside closes ${isProtected ? "only the inner one" : "both"}`;
  // What opens with hover also closes a moment after the pointer leaves it, and nothing holds
  // it once the modal has closed. That is not the press, so it is judged before that.
  const closesLater = isProtected && innerState === "closed" && Boolean(outer.openWithHover);
  test(
    ...cell(outer, "N4", `> ${inner.name}`, title, async ({ page, judge }) => {
      const pair = await openBoth(page, outer, inner);
      if (closesLater) {
        const outerState = await pair.outer.stateAfterNextClick();
        await pressPage(page);
        const check = judge();
        check(await outerState(), "the outer one, after the press").toBe("open");
        await pair.inner.checkCloses(check);
      } else {
        await pressPage(page);
        const outerState = isProtected ? "open" : "closed";
        await checkStates(judge(), pair, { outer: outerState, inner: innerState });
      }
    }),
  );
}

// N5: the outer one closes from code, and the inner one with it. The page can scroll. Opened
// again, the outer one is alone, and the next Escape is for it.
for (const { outer, inner } of pairsOf("N5")) {
  const title = "closed from code, it leaves nothing open";
  test(
    ...cell(outer, "N5", `> ${inner.name}`, title, async ({ page, judge }) => {
      const pair = await openBoth(page, outer, inner);
      await pair.outer.closeFromCode();
      // What closes because the pointer has left does it now, and not after it is opened again.
      await leavePointer(page);
      const check = judge();
      await checkStates(check, pair, { outer: "closed", inner: "closed" });
      await turnWheel(page);
      await check.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

      // A layer that closes with a scroll must not get the one that goes back.
      await page.evaluate(async () => {
        window.scrollTo(0, 0);
        for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
      });
      await pair.outer.openFromCode();
      if (!(await pair.outer.focused.count())) await outer.focusInside?.(pair.outer);
      await checkStates(check, pair, { outer: "open", inner: "closed" });
      if (outer.expects.escape === "close") {
        await page.keyboard.press("Escape");
        await check(pair.outer.content, "opened again").toHaveAttribute("data-state", "closed");
      }
    }),
  );
}

// N6: Escape with the focus inside the inner one closes only that one, and the focus goes back to
// what opened it, in the outer one. If the outer one is a modal, the page is still locked.
for (const { outer, inner } of pairsOf("N6")) {
  const title = "Escape gives the focus back in the outer one";
  test(
    ...cell(outer, "N6", `> ${inner.name}`, title, async ({ page, judge }) => {
      const pair = await openBoth(page, outer, inner, "from inside");
      const check = judge();
      await closeInner(check, pair);
      await checkStates(check, pair, { outer: "open", inner: "closed" });
      await check(pair.outer.focused).toHaveCount(1);
      if (inner.returnsFocusTo === "trigger") {
        await check(pair.inner.pressedTrigger).toBeFocused();
      }
      if (isModal(outer)) {
        await turnWheel(page);
        await pair.outer.settledState();
        check(await page.evaluate(() => window.scrollY), "the page is locked").toBe(0);
      }
    }),
  );
}

checkLists();
