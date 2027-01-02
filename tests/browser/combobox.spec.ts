/**
 * The field of hp-combobox, with a real parser, mouse and keyboard. How it closes, its place and its
 * keys are in the tests that every component shares.
 */
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { pressTab } from "./lib/layer.js";
import { loadPage, PACKAGES } from "./lib/page.js";

const LIST = `
  <hp-combobox-content>
    <hp-combobox-option value="apple">Apple</hp-combobox-option>
    <hp-combobox-option value="banana">Banana</hp-combobox-option>
  </hp-combobox-content>`;

const combobox = (field: string, attributes = "") => `
  <hp-combobox id="combobox" ${attributes} style="display: block; width: 320px">
    <hp-combobox-input id="field">${field}</hp-combobox-input>${LIST}
  </hp-combobox>`;

const visibleOptions = (page: Page) =>
  page.locator('hp-combobox-option[data-state="visible"]').allTextContents();

const isOpen = (page: Page) =>
  page.locator("#combobox").evaluate((element) => (element as unknown as { open: boolean }).open);

for (const attributes of ["", `type="search"`, `type="email"`, `type="tel"`, `type="url"`]) {
  test(`the user writes in <input ${attributes}>, with no other input`, async ({ page }) => {
    await loadPage(
      page,
      `<label for="input">Fruit</label>${combobox(`<input id="input" ${attributes}>`)}
       <button id="after" tabindex="0">After</button>`,
      ["combobox"],
    );
    await expect(page.locator("input")).toHaveCount(1);
    await page.getByRole("combobox", { name: "Fruit" }).click();
    expect(await isOpen(page)).toBe(true);
    await page.keyboard.type("ba");
    expect(await visibleOptions(page)).toEqual(["Banana"]);
    // An email and a URL give their text without the space at the end.
    await page.keyboard.type(" n");
    await expect(page.locator("#input")).toHaveValue("ba n");
    for (let times = 0; times < 2; times++) await page.keyboard.press("Backspace");
    await page.keyboard.type("n");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.type("na");
    await expect(page.locator("#input")).toHaveValue("banan");
    expect(await visibleOptions(page)).toEqual(["Banana"]);
    await page.keyboard.press("Enter");
    await expect(page.locator("#input")).toHaveValue("Banana");
    expect(await isOpen(page)).toBe(false);
    await pressTab(page);
    await expect(page.locator("#after")).toBeFocused();
  });
}

test("Escape in a search input closes the list, and does not open it again", async ({ page }) => {
  await loadPage(page, combobox(`<input id="input" type="search">`), ["combobox"]);
  await page.locator("#input").click();
  await page.keyboard.type("ban");
  await page.keyboard.press("Escape");
  await expect(page.locator("#input")).toHaveValue("ban");
  // In some browsers, this one removes the text.
  await page.keyboard.press("Escape");
  expect(await isOpen(page)).toBe(false);
  await page.keyboard.type("a");
  expect(await isOpen(page)).toBe(true);
});

/**
 * Opens a page that loads the package in its `<head>`, before the markup. `SLOW` in the markup is a
 * script that takes its time, so the browser shows what it has parsed until there.
 */
async function parse(page: Page, body: string) {
  const html = body.replace("SLOW", `<script src="/slow.js"></script>`);
  await page.route("http://test.local/**", async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === "/combobox.js") {
      return route.fulfill({ path: join(PACKAGES, "combobox/dist/index.umd.cjs") });
    }
    if (pathname === "/slow.js") {
      await new Promise((resolve) => setTimeout(resolve, 150));
      return route.fulfill({ contentType: "text/javascript", body: "" });
    }
    const head = `<title>Test</title><script src="/combobox.js"></script><script>
      const added = [];
      new MutationObserver((records) => {
        for (const { addedNodes } of records) {
          for (const node of addedNodes) if (node.localName === "input") added.push(node.id);
        }
      }).observe(document, { childList: true, subtree: true });
    </script>`;
    return route.fulfill({
      contentType: "text/html",
      body: `<!doctype html><html lang="en"><head>${head}</head><body>${html}</body></html>`,
    });
  });
  await page.goto("http://test.local/");
}

const addedInputs = (page: Page) => page.evaluate("added");

for (const [name, field] of [
  ["at once", `<input id="input">`],
  ["slowly", `SLOW<input id="input">`],
]) {
  test(`only the input of the page is there when it is parsed ${name}`, async ({ page }) => {
    await parse(page, combobox(field!));
    expect(await addedInputs(page)).toEqual(["input"]);
    await page.locator("#input").click();
    await page.keyboard.type("ban");
    expect(await visibleOptions(page)).toEqual(["Banana"]);
  });
}

test("a field without an input gets one when the page is parsed", async ({ page }) => {
  await parse(page, combobox("SLOW"));
  expect(await addedInputs(page)).toEqual([""]);
  await page.locator("#field input").click();
  await page.keyboard.type("ban");
  expect(await visibleOptions(page)).toEqual(["Banana"]);
});
