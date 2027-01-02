/**
 * What `hp-field` names in each kind of control, and where a click on its label goes. happy-dom has
 * no accessible names, focuses elements that cannot take the focus, and has no `ElementInternals`.
 */
import { expect, test, type Page } from "@playwright/test";
import { loadPage } from "./lib/page.js";

const HIDDEN = `<input type="hidden" name="id" value="0">`;
const options = (type: string) =>
  ["A", "B"].map((name) => `<label><input type="${type}" name="o">${name}</label>`).join("");
const toggles = (type: string) => `
  <hp-toggle-group type="${type}">
    <hp-toggle value="a">A</hp-toggle><hp-toggle value="b">B</hp-toggle>
  </hp-toggle-group>`;

interface Control {
  name: string;
  markup: string;
  packages?: string[];
  /** What the label names. */
  selector: string;
  /** The names of what is inside. */
  inside?: string[];
  /** What takes the focus with a click on the label, if it is not the control itself. */
  focused?: string;
  /** The component decides, and a native group does nothing. Here, only that nothing is chosen. */
  isGroup?: true;
}

const CONTROLS: Control[] = [
  { name: "a text input", markup: `${HIDDEN}<input type="text">`, selector: "input[type=text]" },
  { name: "a textarea", markup: `${HIDDEN}<textarea></textarea>`, selector: "textarea" },
  { name: "a native select", markup: `<select><option>A</option></select>`, selector: "select" },
  {
    name: "a native checkbox",
    markup: `${HIDDEN}<input type="checkbox">`,
    selector: "input[type=checkbox]",
  },
  {
    name: "a native radio group",
    markup: `<div role="radiogroup">${options("radio")}</div>`,
    selector: "[role=radiogroup]",
    inside: ["A", "B"],
    isGroup: true,
  },
  {
    name: "a native group",
    markup: `<div role="group">${options("checkbox")}</div>`,
    selector: "[role=group]",
    inside: ["A", "B"],
    isGroup: true,
  },
  {
    name: "hp-checkbox",
    markup: `${HIDDEN}<hp-checkbox></hp-checkbox>`,
    packages: ["checkbox"],
    selector: "hp-checkbox",
  },
  {
    name: "hp-switch",
    markup: `<hp-switch name="x"></hp-switch>`,
    packages: ["switch"],
    selector: "hp-switch",
  },
  {
    name: "hp-radio-group",
    markup: `<hp-radio-group name="x">
      <hp-radio value="a">A</hp-radio><hp-radio value="b">B</hp-radio></hp-radio-group>`,
    packages: ["radio-group"],
    selector: "hp-radio-group",
    inside: ["A", "B"],
    isGroup: true,
  },
  {
    name: "hp-slider",
    markup: `<hp-slider name="x"></hp-slider>`,
    packages: ["slider"],
    selector: "[role=slider]",
  },
  {
    name: "a single hp-toggle-group",
    markup: toggles("single"),
    packages: ["toggle", "toggle-group"],
    selector: "hp-toggle-group",
    inside: ["A", "B"],
    isGroup: true,
  },
  {
    name: "a multiple hp-toggle-group",
    markup: toggles("multiple"),
    packages: ["toggle", "toggle-group"],
    selector: "hp-toggle-group",
    inside: ["A", "B"],
    isGroup: true,
  },
  {
    name: "hp-pin-input",
    markup: `<hp-pin-input length="2"></hp-pin-input>`,
    packages: ["pin-input"],
    selector: "hp-pin-input",
    inside: ["Digit 1", "Digit 2"],
    isGroup: true,
  },
  {
    name: "hp-color-picker",
    markup: `<hp-color-picker name="x">
      <hp-color-area></hp-color-area><hp-color-slider channel="hue"></hp-color-slider>
      <hp-color-input><input type="text"></hp-color-input></hp-color-picker>`,
    packages: ["color-picker"],
    selector: "hp-color-picker",
    inside: ["Saturation", "Brightness", "Hue", "Color"],
    focused: "[data-channel=saturation]",
  },
  {
    name: "hp-select",
    markup: `<hp-select name="x"><hp-select-trigger>Choose</hp-select-trigger>
      <hp-select-content><hp-select-item value="a">A</hp-select-item></hp-select-content>
    </hp-select>`,
    packages: ["select"],
    selector: "hp-select-trigger",
  },
  {
    name: "hp-combobox",
    markup: `<hp-combobox><hp-combobox-input><input type="text"></hp-combobox-input>
      <hp-combobox-content><hp-combobox-option value="a">A</hp-combobox-option></hp-combobox-content>
    </hp-combobox>`,
    packages: ["combobox"],
    selector: "input[role=combobox]",
  },
];

const fieldWith = (control: string) => `<hp-field>
  <hp-field-label>Plan</hp-field-label>
  <hp-field-control>${control}</hp-field-control>
  <hp-field-description>Once a month</hp-field-description>
  <hp-field-error>Choose one</hp-field-error>
</hp-field>`;

/** What is inside and the user can use, in the order of the page. */
const INSIDE =
  "input:not([type=hidden]), [role=radio], [role=checkbox], hp-toggle[role], [role=slider]";

const isFocused = (page: Page, selector: string) =>
  page.locator(selector).evaluate((element) => element === document.activeElement);

for (const control of CONTROLS) {
  const { name, markup, packages = [], selector, inside, focused, isGroup } = control;
  for (const order of ["first", "last"]) {
    test(`names ${name}, with hp-field defined ${order}`, async ({ page }) => {
      const all = order === "first" ? ["field", ...packages] : [...packages, "field"];
      await loadPage(page, fieldWith(markup), all);
      const named = page.locator(`hp-field-control ${selector}`);
      await expect(named).toHaveAccessibleName("Plan");
      await expect(named).toHaveAccessibleDescription("Once a month Choose one");
      await expect(page.locator("hp-field-control [aria-labelledby]")).toHaveCount(1);
      if (!inside) return;
      const parts = named.locator(INSIDE);
      await expect(parts).toHaveCount(inside.length);
      for (const [index, text] of inside.entries()) {
        await expect(parts.nth(index)).toHaveAccessibleName(text);
      }
    });
  }

  test(`a click on the label goes to ${name}`, async ({ page }) => {
    await loadPage(page, fieldWith(markup), ["field", ...packages]);
    await expect(page.locator(`hp-field-control ${selector}`)).toHaveAccessibleName("Plan");
    await page.evaluate(() => {
      const heard: string[] = [];
      for (const type of ["change", "hp-change", "hp-open"]) {
        document.addEventListener(type, (event) => heard.push(event.type));
      }
      Object.assign(window, { heard });
    });
    await page.locator("hp-field-label").click();
    if (!isGroup) {
      expect(await isFocused(page, `hp-field-control ${focused ?? selector}`)).toBe(true);
    }
    const changes = { "a native checkbox": ["change"], "hp-checkbox": ["hp-change"] };
    const expected = { ...changes, "hp-switch": ["hp-change"] } as Record<string, string[]>;
    const heard = await page.evaluate(() => (window as unknown as { heard: string[] }).heard);
    // The list of a combobox opens when its input takes the focus, as with a native label.
    expect(heard.filter((type) => name !== "hp-combobox" || type !== "hp-open")).toEqual(
      expected[name] ?? [],
    );
  });
}

test("a disabled control does not answer to its label", async ({ page }) => {
  await loadPage(
    page,
    `${fieldWith(`<input type="checkbox" disabled>`)}
     <hp-fieldset disabled>${fieldWith(`<hp-slider></hp-slider>`)}</hp-fieldset>`,
    ["field", "fieldset", "slider"],
  );
  await expect(page.getByRole("slider")).toHaveAccessibleName("Plan");
  for (const label of await page.locator("hp-field-label").all()) await label.click();
  expect(await isFocused(page, "body")).toBe(true);
  await expect(page.getByRole("checkbox")).not.toBeChecked();
});

test("a label inside or around the hp-field-label acts once", async ({ page }) => {
  await loadPage(
    page,
    `<hp-field><hp-field-label><label for="a">First</label></hp-field-label>
       <hp-field-control><input id="a" type="checkbox"></hp-field-control></hp-field>
     <label><hp-field><hp-field-label>Second</hp-field-label>
       <hp-field-control><input id="b" type="checkbox"></hp-field-control></hp-field></label>
     <hp-field><hp-field-label><hp-label for="c">Third</hp-label></hp-field-label>
       <hp-field-control><input id="c" type="checkbox"></hp-field-control></hp-field>`,
    ["field", "label"],
  );
  for (const name of ["First", "Second", "Third"]) {
    await page.getByText(name).click();
    await expect(page.getByRole("checkbox", { name, exact: true })).toBeChecked();
  }
});

test("a native fieldset keeps the name of its legend", async ({ page }) => {
  const fieldset = `<fieldset><legend>Billing</legend>${options("radio")}</fieldset>`;
  await loadPage(page, fieldWith(fieldset), ["field"]);
  const group = page.getByRole("group", { name: "Billing", exact: true });
  await expect(group).toHaveAccessibleDescription("Once a month Choose one");
  await expect(group.getByRole("radio", { name: "A", exact: true })).toHaveCount(1);
});

test("a fieldset is named by the legend that it has now", async ({ page }) => {
  await loadPage(
    page,
    `<hp-fieldset><hp-fieldset-legend id="old">Old</hp-fieldset-legend><input></hp-fieldset>`,
    ["fieldset"],
  );
  const fieldset = page.locator("hp-fieldset");
  await expect(fieldset).toHaveAccessibleName("Old");
  await page.evaluate(() => {
    const legend = document.createElement("hp-fieldset-legend");
    legend.id = "new";
    legend.textContent = "New";
    document.querySelector("#old")!.replaceWith(legend);
  });
  await expect(fieldset).toHaveAccessibleName("New");
  await page.locator("#new").evaluate((legend) => legend.remove());
  await expect(fieldset).toHaveAccessibleName("");
});
