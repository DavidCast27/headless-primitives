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

const picker = (attributes = `name="x" value="#ff0000"`) => `
  <hp-color-picker id="picker" ${attributes} style="display: block; width: 300px; padding: 20px">
    <hp-color-slider id="hue" channel="hue"></hp-color-slider>
    <hp-color-swatch id="green" selectable value="#00ff00">Green</hp-color-swatch>
    <hp-color-swatch id="preview"></hp-color-swatch>
    <hp-color-input id="text"></hp-color-input>
  </hp-color-picker>
  <style>[data-hp-color-slider-track], #green { display: block; height: 20px; }</style>`;

/** Shows `markup` and counts the events of the components. */
async function load(page: Page, markup: string, packages = ["select"]) {
  await loadPage(page, markup, packages);
  await page.evaluate(() => {
    const events: string[] = [];
    for (const name of ["hp-open", "hp-close", "hp-input", "hp-change"]) {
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

const TRACK = "[data-hp-color-slider-track]";

const color = (page: Page) =>
  page.locator("#picker").evaluate((element) => (element as HTMLInputElement).value);

/** The host element of the part that has the focus. */
const focusedPart = (page: Page) =>
  page.evaluate(() => document.activeElement?.closest("[id]")?.id ?? "");

test("hp-color-picker sends one entry, which follows the user", async ({ page }) => {
  await load(page, `<form>${picker()}</form>`, ["color-picker"]);
  expect(await sent(page)).toBe("x=%23ff0000");
  await press(page, TRACK);
  expect(await sent(page)).toBe("x=%2300ffff");
  await press(page, "#green");
  expect(await sent(page)).toBe("x=%2300ff00");
  await page.locator("#text input").fill("rgb(0 0 255)");
  await page.keyboard.press("Enter");
  expect(await sent(page)).toBe("x=%230000ff");
  await set(page, "#picker", { format: "rgb" });
  expect(await sent(page)).toBe("x=rgb%280+0+255%29");
  await set(page, "#picker", { disabled: true });
  expect(await sent(page)).toBe("");
});

test("hp-color-picker goes back to the color of the markup on a reset, with no event", async ({
  page,
}) => {
  const markup = `<form>${picker()}<button type="reset" id="reset">Reset</button></form>`;
  await load(page, markup, ["color-picker"]);
  await set(page, "#picker", { value: "#0000ff" });
  await page.locator("#text input").fill("nope");
  await page.keyboard.press("Enter");
  await expect(page.locator("#text input")).toHaveAttribute("aria-invalid", "true");
  await press(page, "#reset");
  expect(await sent(page)).toBe("x=%23ff0000");
  await expect(page.locator("#text input")).toHaveValue("#ff0000");
  await expect(page.locator("#text input")).not.toHaveAttribute("aria-invalid");
  await expect(page.locator("#hue input")).toHaveValue("0");
  await expect(page.locator("#preview")).toHaveCSS("--hp-color-value", "#ff0000");
  expect(await events(page)).toEqual([]);
});

test("a reset while hp-color-picker is dragged emits nothing until the next move", async ({
  page,
}) => {
  await load(page, `<form>${picker()}</form>`, ["color-picker"]);
  await set(page, "#picker", { value: "#00ff00" });
  const box = (await page.locator(TRACK).boundingBox())!;
  const reset = () => page.evaluate(() => document.querySelector("form")!.reset());

  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  expect(await events(page)).toEqual(["hp-input"]);
  await reset();
  await page.mouse.up();
  expect([await color(page), await events(page)]).toEqual(["#ff0000", ["hp-input"]]);

  await page.mouse.down();
  await reset();
  await page.mouse.move(box.x + box.width / 3, box.y + box.height / 2);
  expect(await color(page)).toBe("#00ff00");
  await page.mouse.up();
  expect(await events(page)).toEqual(["hp-input", "hp-input", "hp-input", "hp-change"]);
  expect(await sent(page)).toBe("x=%2300ff00");
});

test("hp-color-picker sends one entry from a clone, and from outside of the form", async ({
  page,
}) => {
  await load(page, `<form id="form">${picker()}</form>`, ["color-picker"]);
  await page.locator("#picker").evaluate((element) => element.replaceWith(element.cloneNode(true)));
  expect(await sent(page)).toBe("x=%23ff0000");
  await page.locator("#picker").evaluate((element) => {
    element.setAttribute("form", "form");
    document.body.append(element);
  });
  expect(await sent(page)).toBe("x=%23ff0000");
});

for (const [name, markup] of [
  ["around it", `<label><span id="label">Brand</span>${picker()}</label>`],
  ["with for", `<label for="picker" id="label">Brand</label>${picker()}`],
]) {
  test(`a <label> ${name} focuses the first control of hp-color-picker`, async ({ page }) => {
    await load(page, `<form>${markup}</form>`, ["color-picker"]);
    await press(page, "#label");
    expect(await focusedPart(page)).toBe("hue");
    expect(await events(page)).toEqual([]);

    // A part that is pressed keeps the focus, and the background takes none.
    await press(page, "#text input");
    expect(await focusedPart(page)).toBe("text");
    await page.locator("#picker").click({ position: { x: 5, y: 5 } });
    expect(await focusedPart(page)).toBe("");
    expect(await color(page)).toBe("#ff0000");
  });
}

for (const tag of ["fieldset", "hp-fieldset"]) {
  test(`hp-color-picker is disabled in a <${tag}>`, async ({ page }) => {
    const markup = `<form>
      <button type="button" id="before" tabindex="0">Before</button>
      <${tag} id="fieldset" disabled>${picker()}</${tag}>
      <button type="button" id="after" tabindex="0">After</button>
    </form>`;
    await load(page, markup, ["color-picker", "fieldset"]);
    expect(await sent(page)).toBe("");
    for (const part of [TRACK, "#green", "#text input"]) await press(page, part);
    await page.keyboard.type("#00ff00");
    await page.keyboard.press("Enter");
    expect([await color(page), await events(page)]).toEqual(["#ff0000", []]);
    await page.locator("#before").focus();
    await pressTab(page);
    expect(await focusedId(page)).toBe("after");

    await set(page, "#fieldset", { disabled: false });
    expect(await sent(page)).toBe("x=%23ff0000");
    await page.locator("#before").focus();
    await pressTab(page);
    expect(await focusedPart(page)).toBe("hue");
    await page.keyboard.press("End");
    expect(await events(page)).toEqual(["hp-input", "hp-change"]);
    await press(page, "#green");
    expect(await sent(page)).toBe("x=%2300ff00");
    await expect(page.locator("#picker")).toHaveJSProperty("disabled", false);
  });
}
