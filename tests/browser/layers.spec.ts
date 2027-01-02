/** The rules that one layer keeps when it is the only one on the page. */
import { expect, test, type Locator, type Page } from "@playwright/test";
import { ruleGroup } from "./lib/cells.js";
import {
  isFieldWithList,
  isWebKit,
  layerMarkup,
  LayerOnPage,
  leavePointer,
  loadStage,
  pressPage,
  pressTab,
  watchKeys,
} from "./lib/layer.js";
import { allLayers, layers, type LayerSubject } from "./subjects/layers.js";

const { layersOf, cell, checkLists } = ruleGroup("S", allLayers);

async function show(page: Page, subject: LayerSubject, options?: { withField?: boolean }) {
  await loadStage(page, layerMarkup(subject, "layer", options), [subject.package]);
  return new LayerOnPage(page, subject, "layer");
}

// S1: Escape closes it, with the focus where it really is.
for (const subject of layersOf("S1")) {
  const { expects, openWithHover } = subject;
  const title = expects.escape === "close" ? "Escape closes it" : "it uses Escape and stays open";
  const checkEscape = async (layer: LayerOnPage, judge: () => typeof expect) => {
    const lastKey = await watchKeys(layer.page);
    const check = judge();
    await layer.page.keyboard.press("Escape");
    if (expects.escape === "close") {
      await layer.checkCloses(check);
    } else {
      check((await lastKey()).used, "the layer used the key").toBe(true);
      check(await layer.settledState()).toBe("open");
    }
  };

  test(
    ...cell(subject, "S1", "opened by the user", title, async ({ page, judge }) => {
      const layer = await show(page, subject);
      await layer.open();
      await checkEscape(layer, judge);
    }),
  );

  if (openWithHover) {
    test(
      ...cell(subject, "S1", "opened with hover", title, async ({ page, judge }) => {
        const layer = await show(page, subject);
        await openWithHover(layer);
        await layer.expectOpen();
        await checkEscape(layer, judge);
      }),
    );
  }

  test(
    ...cell(subject, "S1", "opened from code", title, async ({ page, judge }) => {
      const layer = await show(page, subject);
      await page.locator("#control").focus();
      await layer.openFromCode();
      await checkEscape(layer, judge);
    }),
  );

  // The press takes the focus out of a modal that stays open after it.
  if (expects.tabOut === "trap" && expects.outsidePress !== "close") {
    test(
      ...cell(subject, "S1", "after a press on the page", title, async ({ page, judge }) => {
        const layer = await show(page, subject);
        await layer.open();
        await pressPage(page);
        expect(await layer.settledState()).toBe("open");
        await checkEscape(layer, judge);
      }),
    );
  }
}

/** Writes a character with an input method in `field`, which has the focus. */
async function compose(field: Locator, browserName: string) {
  if (browserName !== "chromium") {
    await field.evaluate((element: HTMLInputElement) => {
      element.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
      element.value = "か";
      const init = { bubbles: true, data: "か", inputType: "insertCompositionText" };
      element.dispatchEvent(new CompositionEvent("compositionupdate", init));
      element.dispatchEvent(new InputEvent("input", { ...init, isComposing: true }));
    });
    return;
  }
  // Playwright has no input method. Chromium turns this into real events.
  const devtools = await field.page().context().newCDPSession(field.page());
  await devtools.send("Input.imeSetComposition", {
    text: "か",
    selectionStart: 1,
    selectionEnd: 1,
  });
}

/** The Escape that cancels what compose() wrote. */
async function cancelComposition(field: Locator, browserName: string) {
  if (browserName !== "chromium") {
    // Only an event from code can be part of a composition here. Safari ends the composition
    // first, so its key says it only with the code.
    const isSafari = browserName === "webkit";
    await field.evaluate((element, isSafari) => {
      const end = () =>
        element.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true, data: "" }));
      if (isSafari) end();
      element.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Escape",
          code: "Escape",
          keyCode: 229,
          isComposing: !isSafari,
          bubbles: true,
          cancelable: true,
          composed: true,
        }),
      );
      if (!isSafari) end();
    }, isSafari);
    return;
  }
  const devtools = await field.page().context().newCDPSession(field.page());
  await devtools.send("Input.dispatchKeyEvent", {
    type: "rawKeyDown",
    key: "Escape",
    code: "Escape",
    windowsVirtualKeyCode: 229,
  });
}

// S2: an Escape that an input method uses is not for the layer.
for (const subject of layersOf("S2")) {
  test(
    ...cell(subject, "S2", "", "Escape in a composition does nothing", async (args) => {
      const { page, browserName, judge } = args;
      const layer = await show(page, subject, { withField: true });
      const field = layer.part(subject.textField!);
      await layer.open();
      await field.click();
      await compose(field, browserName);
      await expect(field).toHaveValue("か");
      await layer.expectOpen();

      const lastKey = await watchKeys(page);
      await cancelComposition(field, browserName);
      expect((await lastKey()).composing).toBe(true);
      const check = judge();
      check((await lastKey()).used, "the layer used the key").toBe(false);
      check(await layer.settledState()).toBe("open");
    }),
  );
}

// S3: a press on an empty part of the page closes it.
for (const subject of layersOf("S3")) {
  const { outsidePress } = subject.expects;
  const title =
    outsidePress === "close" ? "a press outside closes it" : "a press outside does nothing";
  test(
    ...cell(subject, "S3", "", title, async ({ page, judge }) => {
      const layer = await show(page, subject);
      await layer.open();
      // Where the press itself does nothing, it must not move the focus either: a tooltip hides
      // when its trigger loses it.
      if (outsidePress === "ignore") await page.locator("#quiet").click();
      else await pressPage(page);
      const check = judge();
      if (outsidePress === "close") await layer.checkCloses(check);
      else check(await layer.settledState()).toBe("open");
    }),
  );
}

// S4: a press on another control closes it, and that control keeps the focus. A modal stays.
for (const subject of layersOf("S4")) {
  const isModal = subject.expects.tabOut === "trap";
  const title = isModal
    ? "a press on a control does nothing"
    : "a press on a control closes it and leaves the focus there";
  test(
    ...cell(subject, "S4", "", title, async ({ page, judge }) => {
      const layer = await show(page, subject);
      const control = page.locator("#control");
      await layer.open();
      await control.click();
      const check = judge();
      if (isModal) {
        check(await layer.settledState()).toBe("open");
      } else {
        await layer.checkCloses(check);
        await check(control).toBeFocused();
      }
    }),
  );
}

// S5: a press on plain text inside does nothing, and the next Escape still works.
for (const subject of layersOf("S5")) {
  test(
    ...cell(
      subject,
      "S5",
      "",
      "Escape works after a press on its text",
      async ({ page, judge }) => {
        const layer = await show(page, subject);
        await layer.open();
        await layer.part("text").click();
        const check = judge();
        check(await layer.settledState()).toBe("open");
        const lastKey = await watchKeys(page);
        await page.keyboard.press("Escape");
        if (subject.expects.escape === "close") {
          await layer.checkCloses(check);
        } else {
          check((await lastKey()).used, "the layer used the key").toBe(true);
        }
      },
    ),
  );
}

// A list with a field takes no press from what else the page puts in it.
for (const subject of layersOf("S5").filter(isFieldWithList)) {
  const fieldTitle = "a field in a shadow root in it can be used";
  test(
    ...cell(subject, "S5", "field in a shadow root", fieldTitle, async ({ page, judge }) => {
      const layer = await show(page, subject);
      await layer.part("text").evaluate((text) => {
        text.attachShadow({ mode: "open" }).innerHTML = `<input id="search">`;
      });
      await layer.open();
      await page.locator("#search").click();
      await page.keyboard.type("abc");
      const check = judge();
      await check(page.locator("#search")).toHaveValue("abc");
      check(await layer.settledState()).toBe("open");
    }),
  );

  test(
    ...cell(subject, "S5", "drag", "its text can be selected", async ({ page, judge }) => {
      const layer = await show(page, subject);
      await layer.open();
      const { x, y, height } = (await layer.part("text").boundingBox())!;
      await page.mouse.move(x + 1, y + height / 2);
      await page.mouse.down();
      await page.mouse.move(x + 100, y + height / 2, { steps: 5 });
      await page.mouse.up();
      const check = judge();
      check(await layer.settledState()).toBe("open");
      check(await page.evaluate(() => getSelection()!.toString().trim())).toBe("Fruits");
    }),
  );
}

/** Presses `Tab` or `Shift+Tab` where it moves the focus out of the layer. */
async function tabOutOf(layer: LayerOnPage, key: "Tab" | "Shift+Tab") {
  const [first, last] = [layer.part("first"), layer.part("last")];
  // The lists, the menus and the tooltip have one tab stop, which has the focus after opening.
  if (await last.count()) {
    if (key === "Tab") await last.focus();
    else if (layer.subject.expects.tabOut === "trap") await first.focus();
    else {
      // Safari moves on from the last press if the focus does not change. The others go straight
      // from the trigger, as a user who never was in the content.
      if (isWebKit(layer.page)) await first.focus();
      // The trigger is before the content. A trigger with a button inside can be two tab stops.
      await layer.root.locator('[tabindex="0"], button, a').first().focus();
    }
  }
  await pressTab(layer.page, key);
}

// S6: Tab past its last element, and Shift+Tab before its first one.
for (const subject of layersOf("S6")) {
  const { tabOut } = subject.expects;
  const result = { close: "closes it", stay: "leaves it open", trap: "goes around" }[tabOut];
  for (const key of ["Tab", "Shift+Tab"] as const) {
    test(
      ...cell(subject, "S6", key, `${key} past its end ${result}`, async ({ page, judge }) => {
        const layer = await show(page, subject);
        await layer.open();
        await tabOutOf(layer, key);

        const check = judge();
        if (tabOut === "close") {
          await layer.checkCloses(check);
          return;
        }
        check(await layer.settledState()).toBe("open");
        if (tabOut === "trap") {
          await check(layer.part(key === "Tab" ? "first" : "last")).toBeFocused();
        } else {
          await check(layer.root.locator(":focus"), "the focus left it").toHaveCount(0);
        }
      }),
    );
  }
}

// A modal around it takes the focus with a press on what does not take it.
for (const subject of layersOf("S6").filter(isFieldWithList)) {
  const title = "Tab closes it after a press on a disabled item";
  test(
    ...cell(subject, "S6", "disabled item", title, async ({ page, judge }) => {
      await loadStage(page, `<div tabindex="-1">${subject.markup("layer")}</div>`, [
        subject.package,
      ]);
      const layer = new LayerOnPage(page, subject, "layer");
      const item = layer.part("choice");
      await item.evaluate((item: HTMLElement & { disabled: boolean }) => (item.disabled = true));
      await layer.open();
      const { x, y, width, height } = (await item.boundingBox())!;
      await page.mouse.click(x + width / 2, y + height / 2);
      const check = judge();
      await check(layer.trigger).toBeFocused();
      check(await layer.settledState()).toBe("open");
      await pressTab(page, "Tab");
      await layer.checkCloses(check);
    }),
  );
}

// Tab chooses the item that the arrows reached. If the page then moves the focus, the browser and
// the focus trap of a modal leave it there.
const DIALOG = layers.find(({ name }) => name === "dialog")!;
for (const subject of layersOf("S6").filter(isFieldWithList)) {
  for (const place of ["page", "dialog"]) {
    for (const key of ["Tab", "Shift+Tab"] as const) {
      const title = `${key} leaves the focus where a listener puts it`;
      test(
        ...cell(subject, "S6", `${key} chooses in a ${place}`, title, async ({ page, judge }) => {
          const inner = layerMarkup(subject, "layer");
          const isInDialog = place === "dialog";
          await loadStage(
            page,
            isInDialog ? layerMarkup(DIALOG, "outer", { inner }) : inner,
            isInDialog ? [DIALOG.package, subject.package] : [subject.package],
          );
          if (isInDialog) await new LayerOnPage(page, DIALOG, "outer").open();
          // The key would go on from here: past the end of the dialog, or to the other control.
          const [forward, back] = isInDialog
            ? ["#outer-last", "#outer-first"]
            : ["#control", "#next-control"];
          const target = key === "Tab" ? forward : back;
          const layer = new LayerOnPage(page, subject, "layer");
          await layer.root.evaluate((root, target) => {
            root.addEventListener("hp-change", () => {
              document.querySelector<HTMLElement>(target)!.focus();
            });
          }, target);
          await layer.open();
          await page.keyboard.press("ArrowDown");
          await pressTab(page, key);
          const check = judge();
          await layer.checkCloses(check);
          await check(page.locator(target)).toBeFocused();
        }),
      );
    }
  }
}

// S7: Escape gives the focus back to what opened it.
for (const subject of layersOf("S7")) {
  const { focusInside, returnsFocusTo } = subject;
  const title = "Escape gives the focus back";
  const checkReturn = async (layer: LayerOnPage, check: typeof expect) => {
    await layer.page.keyboard.press("Escape");
    await layer.checkCloses(check);
    const target = returnsFocusTo === "trigger" ? layer.pressedTrigger : layer.part(returnsFocusTo);
    await check(target).toBeFocused();
  };

  test(
    ...cell(subject, "S7", "after opening", title, async ({ page, judge }) => {
      const layer = await show(page, subject);
      await layer.part("before").focus();
      await layer.open();
      await checkReturn(layer, judge());
    }),
  );

  if (focusInside) {
    test(
      ...cell(subject, "S7", "from inside", title, async ({ page, judge }) => {
        const layer = await show(page, subject);
        await layer.part("before").focus();
        await layer.open();
        await focusInside(layer);
        await expect(layer.focused).toHaveCount(1);
        await checkReturn(layer, judge());
      }),
    );
  }
}

// S8: removed while it is open, it does not react to anything, and the page can scroll.
for (const subject of layersOf("S8")) {
  test(
    ...cell(subject, "S8", "", "removed while open, it leaves nothing", async ({ page, judge }) => {
      const layer = await show(page, subject);
      await layer.open();
      const countCloseEvents = await layer.countCloseEvents();
      const removed = await layer.root.elementHandle();
      await removed!.evaluate((root) => root.remove());
      const eventsBefore = await countCloseEvents();
      const lastKey = await watchKeys(page);

      const check = judge();
      await page.keyboard.press("Escape");
      check((await lastKey()).used, "something used the key").toBe(false);
      await page.locator("#control").click();
      await check(page.locator("#control")).toBeFocused();
      await pressTab(page);
      await check(page.locator("#next-control")).toBeFocused();
      await page.mouse.wheel(0, 200);
      await check.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
      check(await countCloseEvents()).toBe(eventsBefore);
    }),
  );
}

// S9: moved to another parent while it is open, it closes as before and one action opens it.
for (const subject of layersOf("S9")) {
  const { escape, outsidePress } = subject.expects;
  const ways: Record<string, (layer: LayerOnPage) => Promise<void>> = {
    press: (layer) =>
      outsidePress === "block" ? layer.part("choice").click() : pressPage(layer.page),
  };
  if (escape === "close") ways.Escape = (layer) => layer.page.keyboard.press("Escape");

  for (const [way, close] of Object.entries(ways)) {
    test(
      ...cell(subject, "S9", way, "moved while open, it works as before", async (args) => {
        const { page, judge } = args;
        const layer = await show(page, subject);
        // From code: what a browser does with the focus or the pointer of an element that moves
        // makes no difference then.
        await layer.openFromCode();
        await page.evaluate(async () => {
          const layer = document.querySelector("#stage")!.children;
          document.querySelector("#destination")!.append(...layer);
          // The parts are set up again in the next two frames.
          for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
        });
        const check = judge();
        // Whether the move closes it is not judged.
        if ((await layer.content.getAttribute("data-state")) === "open") {
          await close(layer);
          await layer.checkCloses(check);
        }
        await subject.open(layer);
        await check(layer.content).toHaveAttribute("data-state", "open");
        check(await layer.settledState(), "it stays open").toBe("open");
      }),
    );
  }
}

// S10: `disabled` set while it is open closes it.
for (const subject of layersOf("S10")) {
  test(
    ...cell(subject, "S10", "", "`disabled` closes it", async ({ page, judge }) => {
      const layer = await show(page, subject);
      await layer.open();
      await layer.root.evaluate((root) => Object.assign(root, { disabled: true }));
      await layer.checkCloses(judge());
    }),
  );
}

// S11: the click on a button outside that opens it does not also close it.
for (const subject of layersOf("S11")) {
  test(
    ...cell(subject, "S11", "", "opened by a button outside, it stays", async ({ page, judge }) => {
      const layer = await show(page, subject);
      const opened = await layer.openOnClickOf("#control");
      await page.locator("#control").click();
      expect(await opened(), "the click opened it").toBe(1);
      judge()(await layer.settledState()).toBe("open");
    }),
  );
}

// S12: one close event for each close, whatever closes it.
for (const subject of layersOf("S12")) {
  const { closeEvent, expects } = subject;
  const title = "one close event for each close";
  test(
    ...cell(subject, "S12", "", title, async ({ page, judge }) => {
      const layer = await show(page, subject);
      const isModal = expects.tabOut === "trap";
      const ways: Record<string, () => Promise<unknown>> = {};
      if (expects.escape === "close") ways.Escape = () => page.keyboard.press("Escape");
      if (!isModal) ways["a press on a control"] = () => page.locator("#control").click();
      else if (expects.outsidePress === "close") ways["a press outside"] = () => pressPage(page);
      // No other rule checks that it stays closed after these two.
      const settled: typeof ways = { "from code": () => layer.closeFromCode() };
      const choice = layer.part("choice");
      if (await choice.count()) settled["a press on an item"] = () => choice.click();

      const countCloseEvents = await layer.countCloseEvents();
      const check = judge();
      let expected = 0;
      for (const [way, close] of Object.entries({ ...ways, ...settled })) {
        await layer.part("before").focus();
        await layer.open();
        await close();
        if (way in settled) await layer.checkCloses(check, way);
        else await check(layer.content, way).toHaveAttribute("data-state", "closed");
        if (way !== "from code" || closeEvent.fromCode) expected++;
        // One more that comes late breaks the count of the next way.
        await check.poll(countCloseEvents, way).toBe(expected);
      }
    }),
  );

  if (expects.tabOut === "close") {
    test(
      ...cell(subject, "S12", "Tab", title, async ({ page, judge }) => {
        const layer = await show(page, subject);
        await layer.open();
        const countCloseEvents = await layer.countCloseEvents();
        await tabOutOf(layer, "Tab");
        const check = judge();
        await layer.checkCloses(check);
        check(await countCloseEvents()).toBe(1);
      }),
    );
  }
}

// S13: with the focus on the trigger, Tab goes to its first element. A modal and a list take the
// focus by themselves.
for (const subject of layersOf("S13")) {
  if (!subject.expects.contains || subject.expects.tabOut === "trap") continue;
  test(
    ...cell(subject, "S13", "", "Tab goes from its trigger into it", async ({ page, judge }) => {
      const layer = await show(page, subject);
      await layer.open();
      await layer.trigger.focus();
      await pressTab(page);
      const check = judge();
      await check(layer.part("first")).toBeFocused();
      check(await layer.settledState()).toBe("open");
    }),
  );
}

// S14: the pointer leaves it and comes back at once, before it closes by itself.
for (const subject of layersOf("S14")) {
  const { openWithHover, expects } = subject;
  if (!openWithHover || !expects.contains) continue;
  test(
    ...cell(subject, "S14", "", "a pointer that comes back keeps it", async ({ page, judge }) => {
      const layer = await show(page, subject);
      // The default is so short that a slow machine can come back too late.
      const closeDelay = 1500;
      await layer.root.evaluate(
        (root, delay) => root.setAttribute("close-delay", String(delay)),
        closeDelay,
      );
      await openWithHover(layer);
      await layer.expectOpen();
      // On an element inside: the pointer leaves two elements, and each one can count.
      await layer.part("first").hover();
      const box = (await layer.part("first").boundingBox())!;
      await leavePointer(page);
      await page.mouse.move(box.x + 5, box.y + 5);
      await page.waitForTimeout(closeDelay);
      judge()(await layer.settledState()).toBe("open");
    }),
  );
}

checkLists();
