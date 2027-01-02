/**
 * A control inside a disabled hp-button or hp-toggle, with real input: only the button is
 * disabled, and not what is in it.
 */
import { expect, test, type Page } from "@playwright/test";
import { loadPage } from "./lib/page.js";

const content = `
  <i id="icon">*</i>
  <input type="checkbox" id="check"><label id="label" for="check">Label</label>
  <a id="link" href="#linked">Link</a>
  <button id="inner" type="button">Inner</button>`;

const style = `<style>
  #host { display: flex; width: 300px; height: 40px }
  #host > * { box-sizing: border-box; width: 60px; height: 40px; margin: 0; padding: 0 }
</style>`;

/** With the mouse: the click() of a locator waits until what is around it is enabled. */
async function click(page: Page, id: string) {
  const box = (await page.locator(`#${id}`).boundingBox())!;
  await page.mouse.click(Math.round(box.x) + 10, Math.round(box.y) + 10);
}

const changes = (page: Page) => page.evaluate(() => (window as unknown as { log: string[] }).log);

for (const { name, packages, markup } of [
  {
    name: "hp-button",
    packages: ["button"],
    markup: `<hp-button id="host" aria-pressed="false" disabled>${content}</hp-button>`,
  },
  {
    name: "hp-toggle",
    packages: ["toggle"],
    markup: `<hp-toggle id="host" disabled>${content}</hp-toggle>`,
  },
  {
    name: "hp-toggle of a group",
    packages: ["toggle-group"],
    markup: `<hp-toggle-group type="multiple"><hp-toggle id="host" value="a" disabled>${content}</hp-toggle></hp-toggle-group>`,
  },
  {
    name: "hp-toggle of a disabled group",
    packages: ["toggle-group"],
    markup: `<hp-toggle-group type="multiple" disabled><hp-toggle id="host" value="a">${content}</hp-toggle></hp-toggle-group>`,
  },
]) {
  test(`a control inside a disabled ${name} works, and the rest does not`, async ({ page }) => {
    await loadPage(page, markup + style, packages);
    await page.evaluate(() => {
      const log: string[] = [];
      Object.assign(window, { log });
      addEventListener("hp-change", () => log.push("hp-change"));
      document.getElementById("inner")!.addEventListener("click", () => log.push("inner"));
      document.getElementById("host")!.addEventListener("click", ({ target }) => {
        if ((target as Element).id === "icon") log.push("icon");
      });
    });
    await expect(page.locator("#host")).toHaveAttribute("aria-disabled", "true");
    const check = page.locator("#check");
    await click(page, "check");
    await expect(check).toBeChecked();
    await click(page, "label");
    await expect(check).not.toBeChecked();
    await check.focus();
    await page.keyboard.press("Space");
    await expect(check).toBeChecked();
    await click(page, "link");
    await expect(page).toHaveURL(/#linked$/);
    await click(page, "inner");
    await click(page, "icon");
    expect(await changes(page)).toEqual(["inner"]);
    await expect(page.locator("#host")).toHaveAttribute("aria-pressed", "false");
  });
}
