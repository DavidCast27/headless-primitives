/**
 * What the pointer and the focus do to a tooltip. The rules of `layers*.spec.ts` run on it too, but
 * the CSS of their page lets the pointer go through an open one.
 */
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { leavePointer, pressPage, SETTLE } from "./lib/layer.js";
import { loadPage, PACKAGES } from "./lib/page.js";

const STYLES = ["theme.css", "tooltip.css"];

const TOOLTIP = `
  <hp-tooltip id="tooltip" show-delay="100">
    <hp-tooltip-trigger><button id="button">Save the file</button></hp-tooltip-trigger>
    <hp-tooltip-content id="content">Saves the file in the folder of the project</hp-tooltip-content>
  </hp-tooltip>`;

/** Shows `markup` with the tooltip away from the edges, and notes each `data-state` of it. */
async function show(page: Page, { styles = false, markup = TOOLTIP } = {}) {
  await loadPage(page, `<div style="padding: 200px 400px">${markup}</div>`, ["tooltip"]);
  for (const file of styles ? STYLES : []) {
    await page.addStyleTag({ path: join(PACKAGES, "styles/src", file) });
  }
  const states = await page.locator("#content").evaluateHandle((content) => {
    const states: (string | null)[] = [];
    new MutationObserver(() => states.push(content.getAttribute("data-state"))).observe(content, {
      attributeFilter: ["data-state"],
    });
    return states;
  });
  return { states: () => states.evaluate((all) => [...all]) };
}

const boxOf = async (page: Page, selector: string) => (await page.locator(selector).boundingBox())!;

/** Waits until the entry animation ends, and the tooltip is where it stays. */
async function finishMoving(page: Page) {
  await expect(page.locator("#content")).toHaveAttribute("data-state", "open");
  await page
    .locator("#content")
    .evaluate((content) => Promise.all(content.getAnimations().map((one) => one.finished)));
}

for (const styles of [false, true]) {
  const sheet = styles ? "the optional styles" : "base.css alone";

  test(`with ${sheet}, it does not blink while the pointer moves over its trigger`, async ({
    page,
  }) => {
    const { states } = await show(page, { styles });
    const { x, y, width, height } = await boxOf(page, "#button");
    // Slower than the delays after which it hides and shows.
    for (let step = 0; step <= 40; step++) {
      await page.mouse.move(x + 2 + ((width - 4) * step) / 40, y + height / 2);
      await page.waitForTimeout(40);
    }
    expect(await states()).toEqual(["open"]);
  });

  test(`with ${sheet}, a click on its trigger gets to the button`, async ({ page }) => {
    await show(page, { styles });
    await page.locator("#button").evaluate((button) => {
      button.onclick = () => (button.dataset.clicks = `${Number(button.dataset.clicks ?? 0) + 1}`);
    });
    const { x, y, width, height } = await boxOf(page, "#button");
    const places = [0.1, 0.5, 0.9];
    for (const [index, place] of places.entries()) {
      await page.mouse.move(x + width * place, y + height / 2);
      await finishMoving(page);
      await page.waitForTimeout(SETTLE);
      await page.mouse.down();
      await page.mouse.up();
      await expect(page.locator("#button")).toHaveAttribute("data-clicks", `${index + 1}`);
    }
  });

  test(`with ${sheet}, the pointer can move onto its text`, async ({ page }) => {
    const { states } = await show(page, { styles });
    await page.locator("#button").hover();
    await finishMoving(page);
    const button = await boxOf(page, "#button");
    const content = await boxOf(page, "#content");
    // A part of the text that is not over the button.
    const target = styles
      ? { x: button.x + button.width / 2, y: content.y + content.height / 2 }
      : { x: content.x + content.width - 5, y: content.y + content.height / 2 };
    await page.mouse.move(target.x, target.y, { steps: 20 });
    await page.waitForTimeout(SETTLE);
    expect(await states()).toEqual(["open"]);

    // And back to the button, and away.
    await page.mouse.move(button.x + 5, button.y + button.height / 2, { steps: 20 });
    await page.waitForTimeout(SETTLE);
    expect(await states()).toEqual(["open"]);
    await page.mouse.move(target.x, target.y, { steps: 20 });
    await leavePointer(page);
    await expect(page.locator("#content")).toHaveAttribute("data-state", "closed");
    expect(await states()).toEqual(["open", "closed"]);
  });
}

test("with the optional styles, it is over its trigger and centred, also without motion", async ({
  page,
}) => {
  for (const reducedMotion of ["no-preference", "reduce"] as const) {
    await page.emulateMedia({ reducedMotion });
    await show(page, { styles: true });
    await page.locator("#button").hover();
    await finishMoving(page);
    const trigger = await boxOf(page, "hp-tooltip-trigger");
    const content = await boxOf(page, "#content");
    expect(content.y + content.height).toBeLessThan(trigger.y);
    expect(content.x + content.width / 2).toBeCloseTo(trigger.x + trigger.width / 2, 0);
    await leavePointer(page);
  }
});

test("with the optional styles, a slow pointer gets to its text", async ({ page }) => {
  const { states } = await show(page, { styles: true });
  await page.locator("#button").hover();
  await finishMoving(page);
  const trigger = await boxOf(page, "hp-tooltip-trigger");
  const x = trigger.x + trigger.width / 2 + 15;
  // One pixel each 60 ms: the space between the two takes longer than the delay.
  for (let up = -2; up <= 14; up++) {
    await page.mouse.move(x, trigger.y - up);
    await page.waitForTimeout(60);
  }
  expect(await states()).toEqual(["open"]);
});

test("with the optional styles, a pointer that jumps to its text keeps it", async ({ page }) => {
  const { states } = await show(page, { styles: true });
  await page.locator("#button").hover();
  await finishMoving(page);
  const { x, y, width, height } = await boxOf(page, "#content");
  await page.mouse.move(x + width / 2, y + height / 2);
  await page.waitForTimeout(SETTLE);
  expect(await states()).toEqual(["open"]);
});

test("only its own delay hides it when the focus leaves or the page is pressed", async ({
  page,
}) => {
  const { states } = await show(page, {
    markup: `${TOOLTIP.replace("show-delay", `hide-delay="60000" show-delay`)}
      <button id="next">Next</button>`,
  });
  await page.keyboard.press("Tab");
  await finishMoving(page);
  await page.keyboard.press("Tab");
  await expect(page.locator("#next")).toBeFocused();
  await pressPage(page);
  await page.waitForTimeout(SETTLE);
  expect(await states()).toEqual(["open"]);
});

test("a pointer that only crosses the text of one that the keyboard shows does not hide it", async ({
  page,
}) => {
  const { states } = await show(page, { styles: true });
  await page.keyboard.press("Tab");
  await finishMoving(page);
  await page.locator("#content").hover();
  await leavePointer(page);
  await page.waitForTimeout(SETTLE);
  expect(await states()).toEqual(["open"]);
});

// Only the focus of the keyboard shows it.

const SLOW = TOOLTIP.replace(`"100"`, `"60000"`);

test("a click shows it only by hover, after its delay", async ({ page }) => {
  const { states } = await show(page, { markup: SLOW });
  await page.locator("#button").click();
  await page.waitForTimeout(SETTLE);
  expect(await states()).toEqual([]);
});

test("the focus that a dialog gives back shows it only for the keyboard", async ({ page }) => {
  const { states } = await show(page, {
    markup: `${SLOW}<dialog id="dialog"><button id="close">Close</button></dialog>`,
  });
  await page.evaluate(() => {
    const dialog = document.querySelector<HTMLDialogElement>("#dialog")!;
    document.querySelector<HTMLElement>("#button")!.onclick = () => dialog.showModal();
    document.querySelector<HTMLElement>("#close")!.onclick = () => dialog.close();
  });
  await page.locator("#button").click();
  await page.locator("#close").click();
  await expect(page.locator("#button")).toBeFocused();
  await page.waitForTimeout(SETTLE);
  expect(await states()).toEqual([]);

  await page.locator("#button").blur();
  await page.locator("#button").focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await expect(page.locator("#button")).toBeFocused();
  await expect(page.locator("#content")).toHaveAttribute("data-state", "open");
});

test("the keyboard shows it on a control in a shadow root, and a click does not", async ({
  page,
}) => {
  const { states } = await show(page, {
    markup: SLOW.replace(/<button.*<\/button>/, `<x-button id="button"></x-button>`),
  });
  await page.evaluate(() => {
    customElements.define(
      "x-button",
      class extends HTMLElement {
        constructor() {
          super();
          this.attachShadow({ mode: "open" }).innerHTML = "<button>Save</button>";
        }
      },
    );
    // The trigger does not see the button, so without this it is a tab stop too.
    document.querySelector("hp-tooltip-trigger")!.setAttribute("tabindex", "-1");
  });
  await page.locator("#button button").click();
  await page.waitForTimeout(SETTLE);
  expect(await states()).toEqual([]);

  await page.locator("#button button").blur();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(page.locator("#content")).toHaveAttribute("data-state", "open");
});

test("content that arrives after show() is visible, and Escape closes it", async ({ page }) => {
  await show(page);
  const states = await page.locator("#tooltip").evaluate((tooltip) => {
    const read = () => {
      const content = tooltip.querySelector("hp-tooltip-content")!;
      const button = tooltip.querySelector("button")!;
      const isDescribed = button.getAttribute("aria-describedby") === content.id;
      return [content.getAttribute("data-state"), content.getAttribute("aria-hidden"), isDescribed];
    };
    tooltip.querySelector("hp-tooltip-content")!.remove();
    (tooltip as HTMLElement & { show(): void }).show();
    tooltip.append(document.createElement("hp-tooltip-content"));
    const arrived = read();
    tooltip
      .querySelector("hp-tooltip-content")!
      .replaceWith(document.createElement("hp-tooltip-content"));
    return { arrived, replaced: read() };
  });
  expect(states).toEqual({ arrived: ["open", "false", true], replaced: ["open", "false", true] });

  await page.keyboard.press("Escape");
  await expect(page.locator("hp-tooltip-content")).toHaveAttribute("data-state", "closed");
});
