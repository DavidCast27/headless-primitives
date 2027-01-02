/**
 * The components that send a value with a form, in a real one: happy-dom has no `ElementInternals`,
 * sends no click from a label and has no Tab order.
 */
import { expect, test, type Page } from "@playwright/test";
import { pressTab } from "./lib/layer.js";
import { loadPage } from "./lib/page.js";

const select = (attributes = `name="x" value="a"`) => `
  <hp-select id="select" ${attributes}>
    <hp-select-trigger id="trigger"><hp-select-value></hp-select-value></hp-select-trigger>
    <hp-select-content>
      <hp-select-item value="a">Apple</hp-select-item>
      <hp-select-item value="b">Banana</hp-select-item>
    </hp-select-content>
  </hp-select>`;

/** Shows `markup` and counts the events of the select. */
async function load(page: Page, markup: string, packages = ["select"]) {
  await loadPage(page, markup, packages);
  await page.evaluate(() => {
    const events: string[] = [];
    for (const name of ["hp-open", "hp-close", "hp-change"]) {
      document.addEventListener(name, () => events.push(name));
    }
    Object.assign(window, { events });
  });
}

const events = (page: Page) =>
  page.evaluate(() => (window as unknown as { events: string[] }).events);

const sent = (page: Page) =>
  page.evaluate(() => {
    const data = new FormData(document.querySelector("form")!);
    return new URLSearchParams(data as unknown as Record<string, string>).toString();
  });

const set = (page: Page, selector: string, values: object) =>
  page.locator(selector).evaluate((element, values) => Object.assign(element, values), values);

const focusedId = (page: Page) => page.evaluate(() => document.activeElement?.id);

/** The click() of a locator waits until the element is enabled. */
async function press(page: Page, selector: string) {
  const box = (await page.locator(selector).boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

test("hp-select sends its value, and nothing without one or while it is disabled", async ({
  page,
}) => {
  await load(page, `<form>${select()}</form>`);
  expect(await sent(page)).toBe("x=a");
  await press(page, "#trigger");
  await press(page, 'hp-select-item[value="b"]');
  expect(await sent(page)).toBe("x=b");
  await set(page, "#select", { disabled: true });
  expect(await sent(page)).toBe("");
  await set(page, "#select", { disabled: false, value: null });
  expect(await sent(page)).toBe("");
  await expect(page.locator("#select input")).toHaveCount(0);
});

test("hp-select goes back to the value of the markup on a reset, with no event", async ({
  page,
}) => {
  await load(page, `<form>${select()}<button type="reset" id="reset">Reset</button></form>`);
  await set(page, "#select", { value: "b" });
  expect(await sent(page)).toBe("x=b");
  await press(page, "#reset");
  expect(await sent(page)).toBe("x=a");
  await expect(page.locator("hp-select-value")).toHaveText("Apple");
  expect(await events(page)).toEqual([]);
});

test("hp-select sends one entry from a clone, and from outside of the form", async ({ page }) => {
  await load(page, `<form id="form">${select()}</form>`);
  await page.locator("#select").evaluate((element) => element.replaceWith(element.cloneNode(true)));
  expect(await sent(page)).toBe("x=a");
  await page.locator("#select").evaluate((element) => {
    element.setAttribute("form", "form");
    document.body.append(element);
  });
  expect(await sent(page)).toBe("x=a");
});

for (const [name, markup] of [
  ["around it", `<label><span id="text">Fruit</span>${select()}</label>`],
  ["with for", `<label for="select" id="text">Fruit</label>${select()}`],
]) {
  test(`a <label> ${name} focuses hp-select and opens nothing`, async ({ page }) => {
    await load(page, `<form>${markup}</form>`);
    await press(page, "#text");
    expect(await focusedId(page)).toBe("trigger");
    expect(await events(page)).toEqual([]);

    await press(page, "#trigger");
    expect(await events(page)).toEqual(["hp-open"]);
    await press(page, 'hp-select-item[value="b"]');
    // A click that reopens it would come right after.
    await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(await events(page)).toEqual(["hp-open", "hp-change", "hp-close"]);
    expect(await sent(page)).toBe("x=b");

    // As in a native select, a click on the label closes the list.
    await press(page, "#trigger");
    await page.locator("#text").click({ position: { x: 2, y: 2 } });
    await expect(page.locator("#trigger")).toHaveAttribute("aria-expanded", "false");
    expect(await focusedId(page)).toBe("trigger");
  });
}

for (const [tag, packages] of [
  ["fieldset", ["select"]],
  ["hp-fieldset", ["select", "fieldset"]],
  ["hp-fieldset", ["fieldset", "select"]],
] as const) {
  test(`hp-select is disabled in a <${tag}>, loaded as ${packages.join(", ")}`, async ({
    page,
  }) => {
    const markup = `<form>
      <button type="button" id="before" tabindex="0">Before</button>
      <${tag} id="fieldset" disabled>${select()}</${tag}>
      <button type="button" id="after" tabindex="0">After</button>
    </form>`;
    await load(page, markup, [...packages]);
    const trigger = page.locator("#trigger");

    await expect(trigger).toHaveAttribute("aria-disabled", "true");
    expect(await sent(page)).toBe("");
    await press(page, "#trigger");
    expect(await events(page)).toEqual([]);
    await page.locator("#before").focus();
    await pressTab(page);
    expect(await focusedId(page)).toBe("after");

    await set(page, "#fieldset", { disabled: false });
    await expect(trigger).toHaveAttribute("aria-disabled", "false");
    expect(await sent(page)).toBe("x=a");
    await page.locator("#before").focus();
    await pressTab(page);
    expect(await focusedId(page)).toBe("trigger");
    await page.keyboard.press("Enter");
    expect(await events(page)).toEqual(["hp-open"]);

    await set(page, "#fieldset", { disabled: true });
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(trigger).toHaveAttribute("aria-disabled", "true");
    expect(await events(page)).toEqual(["hp-open", "hp-close"]);
    await page.keyboard.press("Enter");
    expect(await events(page)).toEqual(["hp-open", "hp-close"]);
    await expect(page.locator("#select")).toHaveJSProperty("disabled", false);
  });
}
