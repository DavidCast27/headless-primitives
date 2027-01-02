/**
 * The buttons of the library in a disabled fieldset, with real input. The tests of the fieldset
 * package cover the rest: without a browser there is no Tab order, and an element that is in the
 * page before its package loads is never upgraded.
 */
import { expect, test, type Page } from "@playwright/test";
import { pressTab } from "./lib/layer.js";
import { loadPage } from "./lib/page.js";

const BUTTONS = ["button", "toggle", "toggle-group", "toolbar"];

// The native buttons have a tabindex so that Tab stops on them in Safari too.
const markup = (tag: string) => `
  <button id="before" tabindex="0">Before</button>
  <${tag} id="fieldset" disabled>
    <hp-button id="button">Button</hp-button>
    <hp-toggle id="toggle">Toggle</hp-toggle>
    <hp-toggle-group type="multiple"><hp-toggle id="grouped" value="a">Grouped</hp-toggle></hp-toggle-group>
    <hp-toolbar><hp-button id="item">Item</hp-button><hp-toggle>Other</hp-toggle></hp-toolbar>
  </${tag}>
  <button id="after" tabindex="0">After</button>`;

const IDS = ["button", "toggle", "grouped", "item"];

const focusedId = (page: Page) => page.evaluate(() => document.activeElement?.id);

/** Clicks each button, and returns the ones whose click arrived. */
async function clickAll(page: Page) {
  const clicked: string[] = [];
  for (const id of IDS) {
    const box = (await page.locator(`#${id}`).boundingBox())!;
    const heard = await page.locator(`#${id}`).evaluateHandle((element) => {
      const clicks: Event[] = [];
      element.addEventListener("click", (event) => clicks.push(event), { once: true });
      return clicks;
    });
    // The click() of a locator waits until the element is enabled.
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    if (await heard.evaluate((clicks) => clicks.length > 0)) clicked.push(id);
  }
  return clicked;
}

const setDisabled = (page: Page, disabled: boolean) =>
  page
    .locator("#fieldset")
    .evaluate((element, value) => Object.assign(element, { disabled: value }), disabled);

for (const { name, tag, packages } of [
  { name: "hp-fieldset that loads first", tag: "hp-fieldset", packages: ["fieldset", ...BUTTONS] },
  { name: "hp-fieldset that loads last", tag: "hp-fieldset", packages: [...BUTTONS, "fieldset"] },
  { name: "native fieldset", tag: "fieldset", packages: BUTTONS },
]) {
  test(`the buttons in a disabled ${name} cannot be used until it is enabled`, async ({ page }) => {
    await loadPage(page, markup(tag), packages);
    for (const id of IDS) {
      await expect(page.locator(`#${id}`)).toHaveAttribute("aria-disabled", "true");
    }
    expect(await clickAll(page)).toEqual([]);
    await page.locator("#before").focus();
    await pressTab(page);
    expect(await focusedId(page)).toBe("after");

    await setDisabled(page, false);
    for (const id of IDS) await expect(page.locator(`#${id}`)).not.toHaveAttribute("aria-disabled");
    await expect(page.locator("#toggle")).toHaveAttribute("aria-pressed", "false");
    await expect(page.locator("#grouped")).toHaveAttribute("aria-pressed", "false");
    // The group and the toolbar choose their tab stop in the next frame.
    await expect(page.locator("#grouped")).toHaveAttribute("tabindex", "0");
    await expect(page.locator("#item")).toHaveAttribute("tabindex", "0");
    await page.locator("#before").focus();
    for (const id of [...IDS, "after"]) {
      await pressTab(page);
      expect(await focusedId(page)).toBe(id);
    }
    expect(await clickAll(page)).toEqual(IDS);
    await expect(page.locator("#toggle")).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#grouped")).toHaveAttribute("aria-pressed", "true");

    await setDisabled(page, true);
    for (const id of IDS) {
      await expect(page.locator(`#${id}`)).toHaveAttribute("aria-disabled", "true");
    }
    await page.locator("#toggle").evaluate((element) => element.focus());
    await page.keyboard.press("Space");
    await expect(page.locator("#toggle")).toHaveAttribute("aria-pressed", "true");
    expect(await clickAll(page)).toEqual([]);
  });
}
