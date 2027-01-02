/**
 * A control inside a disabled hp-toggle or hp-button, with real input. What is in a disabled
 * toggle still works. In a disabled button only the listeners of the control itself run.
 */
import { expect, test, type Page } from "@playwright/test";
import { loadPage } from "./lib/page.js";

const content = `
  <i id="icon">*</i>
  <input type="checkbox" id="check"><label id="label" for="check">Label</label>
  <a id="link" href="#linked">Link</a>
  <button id="inner">Send</button>`;

const style = `<style>
  #host { display: flex; width: 300px; height: 40px }
  #host > * { box-sizing: border-box; width: 60px; height: 40px; margin: 0; padding: 0 }
</style>`;

/** With the mouse: the click() of a locator waits until what is around it is enabled. */
async function click(page: Page, id: string) {
  const box = (await page.locator(`#${id}`).boundingBox())!;
  await page.mouse.click(Math.round(box.x) + 10, Math.round(box.y) + 10);
}

const log = (page: Page) => page.evaluate(() => (window as unknown as { log: string[] }).log);

/** Shows `markup` in a form. The log gets the clicks that a control hears, and what they do. */
async function load(page: Page, markup: string, packages: string[]) {
  await loadPage(page, `<form>${markup}</form>${style}`, packages);
  await page.evaluate(() => {
    const entries: string[] = [];
    Object.assign(window, { log: entries });
    addEventListener("hp-change", () => entries.push("hp-change"));
    addEventListener("submit", (event) => {
      event.preventDefault();
      entries.push("submit");
    });
    for (const id of ["link", "inner", "icon"]) {
      document.getElementById(id)!.addEventListener("click", () => entries.push(id));
    }
  });
  await expect(page.locator("#host")).toHaveAttribute("aria-disabled", "true");
}

for (const { name, packages, markup } of [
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
    await load(page, markup, packages);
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
    expect(await log(page)).toEqual(["link", "inner", "submit"]);
    await expect(page.locator("#host")).toHaveAttribute("aria-pressed", "false");
  });
}

test("a control inside a disabled hp-button hears the click, and does nothing", async ({
  page,
}) => {
  const markup = `<hp-button id="host" aria-pressed="false" disabled>${content}</hp-button>`;
  await load(page, markup, ["button"]);
  const check = page.locator("#check");
  for (const id of ["check", "label", "link", "inner", "icon"]) await click(page, id);
  for (const id of ["check", "link", "inner"]) {
    await page.locator(`#${id}`).focus();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Space");
  }
  await expect(check).not.toBeChecked();
  expect(page.url()).not.toContain("#linked");
  expect(await log(page)).toEqual(["link", "inner"]);
  await expect(page.locator("#host")).toHaveAttribute("aria-pressed", "false");
});

for (const how of ["property", "attribute"]) {
  test(`a checkbox that disables its hp-toggle by ${how} keeps the focus`, async ({ page }) => {
    const markup = `
      <hp-toggle-group type="multiple">
        <hp-toggle id="host" value="a"><input type="checkbox" id="check" checked /></hp-toggle>
        <hp-toggle value="b">B</hp-toggle>
      </hp-toggle-group>`;
    await loadPage(page, markup, ["toggle-group"]);
    await page.evaluate((how) => {
      const host = document.getElementById("host") as HTMLElement & { disabled: boolean };
      const check = document.getElementById("check") as HTMLInputElement;
      check.addEventListener("change", () => {
        if (how === "property") host.disabled = !check.checked;
        else host.toggleAttribute("disabled", !check.checked);
      });
    }, how);
    const check = page.locator("#check");
    await check.focus();
    for (const isOn of [false, true]) {
      await page.keyboard.press("Space");
      await expect(check).toBeChecked({ checked: isOn });
      // The group moves the focus in a microtask, and the tab stop in the next frame.
      await page.evaluate(async () => {
        for (let frame = 0; frame < 2; frame++) await new Promise(requestAnimationFrame);
      });
      await expect(check).toBeFocused();
      expect(await page.locator("#host").getAttribute("aria-disabled")).toBe(isOn ? null : "true");
    }
  });
}
