/**
 * A property set before the package loads: a script of the page does it, and so does the `.prop`
 * modifier of Vue. The value stays on the element and hides the accessor of the class until Lit
 * takes it. `reactive-properties.test.ts` of utils checks every property, without a browser.
 */
import { expect, test, type Page } from "@playwright/test";
import { loadPage } from "./lib/page.js";

/** Runs `early` with `element` after the markup is in the page, and then loads the package. */
async function load(page: Page, name: string, markup: string, early: string) {
  const script = `<script>{ const element = document.querySelector("hp-${name}"); ${early} }</script>`;
  await loadPage(page, `<form id="form">${markup}</form><form id="other"></form>${script}`, [name]);
  await page.evaluate(() => {
    const changes: unknown[] = [];
    document.addEventListener("hp-change", (event) => changes.push((event as CustomEvent).detail));
    Object.assign(window, { changes });
  });
  return page.locator(`hp-${name}`);
}

const changes = (page: Page) =>
  page.evaluate(() => (window as unknown as { changes: unknown[] }).changes);

const sent = (page: Page, form = "form") =>
  page.evaluate((id) => {
    const data = new FormData(document.getElementById(id) as HTMLFormElement);
    return new URLSearchParams(data as unknown as Record<string, string>).toString();
  }, form);

const CHECKBOX = `<hp-checkbox name="n">Accept</hp-checkbox>`;

for (const { value, shown, data, next } of [
  { value: true, shown: "true", data: "n=on", next: false },
  { value: false, shown: "false", data: "", next: true },
  { value: "mixed", shown: "mixed", data: "", next: true },
]) {
  test(`hp-checkbox works after checked = ${value} set early`, async ({ page }) => {
    const checkbox = await load(
      page,
      "checkbox",
      CHECKBOX,
      `element.checked = ${JSON.stringify(value)}`,
    );
    await expect(checkbox).toHaveAttribute("aria-checked", shown);
    await expect(checkbox).toHaveJSProperty("checked", value);
    expect(await sent(page)).toBe(data);
    expect(await changes(page)).toEqual([]);

    await checkbox.click();
    await expect(checkbox).toHaveAttribute("aria-checked", String(next));
    expect(await sent(page)).toBe(next ? "n=on" : "");
    await checkbox.press("Space");
    await expect(checkbox).toHaveAttribute("aria-checked", String(!next));
    expect(await changes(page)).toEqual([{ checked: next }, { checked: !next }]);

    await checkbox.evaluate((element) => Object.assign(element, { checked: "mixed" }));
    await expect(checkbox).toHaveAttribute("aria-checked", "mixed");
    // As in a native checkbox, the default is what the markup says.
    await page.evaluate(() => (document.getElementById("form") as HTMLFormElement).reset());
    await expect(checkbox).toHaveAttribute("aria-checked", "false");
    expect(await changes(page)).toHaveLength(2);
  });
}

test("a value set early wins over the attribute, which is still the default", async ({ page }) => {
  const markup = `<hp-checkbox name="n" checked>Accept</hp-checkbox>`;
  const checkbox = await load(page, "checkbox", markup, "element.checked = false");
  await expect(checkbox).toHaveAttribute("aria-checked", "false");
  await expect(checkbox).not.toHaveAttribute("checked");
  await page.evaluate(() => (document.getElementById("form") as HTMLFormElement).reset());
  await expect(checkbox).toHaveAttribute("aria-checked", "true");
});

test("hp-color-picker takes a value and a name set early", async ({ page }) => {
  const markup = `<hp-color-picker value="#ff0000"><hp-color-input></hp-color-input></hp-color-picker>`;
  const early = `element.value = "#00ff00"; element.name = "n"`;
  const picker = await load(page, "color-picker", markup, early);
  await expect(picker.locator("input")).toHaveValue("#00ff00");
  expect(await sent(page)).toBe("n=%2300ff00");
  // As in a native control, the default is what the markup says.
  await page.evaluate(() => (document.getElementById("form") as HTMLFormElement).reset());
  expect(await sent(page)).toBe("n=%23ff0000");
  expect(await changes(page)).toEqual([]);
});

test("hp-combobox shows a value and sends a name set early", async ({ page }) => {
  const markup = `<hp-combobox value="a">
    <hp-combobox-input><input /></hp-combobox-input>
    <hp-combobox-content>
      <hp-combobox-option value="a">Apple</hp-combobox-option>
      <hp-combobox-option value="b">Banana</hp-combobox-option>
    </hp-combobox-content>
  </hp-combobox>`;
  const combobox = await load(page, "combobox", markup, `element.value = "b"; element.name = "n"`);
  await expect(combobox.locator("input")).toHaveValue("Banana");
  expect(await sent(page)).toBe("n=b");
  // As in a native control, the default is what the markup says.
  await page.evaluate(() => (document.getElementById("form") as HTMLFormElement).reset());
  await expect(combobox.locator("input")).toHaveValue("Apple");
  expect(await sent(page)).toBe("n=a");
  expect(await changes(page)).toEqual([]);
});

test("a value set early does not hide what is written in hp-pin-input", async ({ page }) => {
  const markup = `<hp-pin-input name="n"></hp-pin-input>`;
  const pin = await load(page, "pin-input", markup, `element.value = "99"`);
  await pin.locator("input").first().click();
  await page.keyboard.type("12");
  await expect(pin).toHaveJSProperty("value", "12");
  expect(await sent(page)).toBe("n=12");
  expect(await changes(page)).toEqual([{ value: "1" }, { value: "12" }]);
});

const CONTROLS = [
  ["checkbox", `<hp-checkbox name="n" checked>Accept</hp-checkbox>`, "n=on"],
  ["switch", `<hp-switch name="n" checked>Sound</hp-switch>`, "n=on"],
  [
    "radio-group",
    `<hp-radio-group name="n" value="a"><hp-radio value="a">A</hp-radio></hp-radio-group>`,
    "n=a",
  ],
  [
    "select",
    `<hp-select name="n" value="a"><hp-select-trigger></hp-select-trigger></hp-select>`,
    "n=a",
  ],
  [
    "combobox",
    `<hp-combobox name="n" value="a"><hp-combobox-input></hp-combobox-input></hp-combobox>`,
    "n=a",
  ],
  ["slider", `<hp-slider name="n" value="30"></hp-slider>`, "n=30"],
  ["color-picker", `<hp-color-picker name="n" value="#ff0000"></hp-color-picker>`, "n=%23ff0000"],
  ["pin-input", `<hp-pin-input name="n"></hp-pin-input>`, "n="],
] as const;

for (const [name, markup, data] of CONTROLS) {
  test(`hp-${name} goes to the form that is set early`, async ({ page }) => {
    const control = await load(page, name, markup, `element.form = "other"`);
    await expect.poll(() => sent(page, "other")).toBe(data);
    expect(await sent(page)).toBe("");
    await control.evaluate((element) => Object.assign(element, { form: null }));
    expect(await sent(page)).toBe(data);
    expect(await sent(page, "other")).toBe("");
  });
}

for (const type of ["single", "multiple"]) {
  test(`hp-toggle-group type=${type} works after a value set early`, async ({ page }) => {
    const markup = `<hp-toggle-group type="${type}">
      <hp-toggle value="a">A</hp-toggle><hp-toggle value="b">B</hp-toggle>
    </hp-toggle-group>`;
    const group = await load(page, "toggle-group", markup, `element.value = ["a"]`);
    const on = group.locator('hp-toggle[data-state="on"]');
    await expect(on).toHaveText(["A"]);
    expect(await changes(page)).toEqual([]);

    await group.locator("hp-toggle").last().click();
    const both = type === "multiple";
    await expect(on).toHaveText(both ? ["A", "B"] : ["B"]);
    await expect(group).toHaveJSProperty("value", both ? ["a", "b"] : ["b"]);
    expect(await changes(page)).toEqual([{ value: both ? ["a", "b"] : ["b"] }]);

    await group.evaluate((element) => Object.assign(element, { value: ["a"] }));
    await expect(on).toHaveText(["A"]);
  });
}
