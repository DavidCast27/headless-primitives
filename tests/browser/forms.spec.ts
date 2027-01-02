/**
 * The components that send a value with a form, in a real one: happy-dom has no `ElementInternals`,
 * sends no click from a label and has no Tab order.
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { pressTab } from "./lib/layer.js";
import { PACKAGES, loadPage } from "./lib/page.js";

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

const slider = (attributes = `name="x" value="40"`) =>
  `<hp-slider id="slider" ${attributes} style="width: 200px; padding: 10px"></hp-slider>`;

const THUMB = "#slider [role=slider]";

/** Moves the mouse over the track of hp-slider. In whole pixels: Firefox and WebKit round them. */
async function moveOnSlider(page: Page, ratio: number) {
  const box = (await page.locator("#slider [data-hp-slider-track]").boundingBox())!;
  await page.mouse.move(Math.round(box.x + box.width * ratio), Math.round(box.y + box.height / 2));
}

async function dragSlider(page: Page, from: number, to: number) {
  await moveOnSlider(page, from);
  await page.mouse.down();
  await moveOnSlider(page, to);
}

test("hp-slider always sends its value, except while it is disabled", async ({ page }) => {
  await load(page, `<form>${slider(`name="x" min="10" max="110"`)}</form>`, ["slider"]);
  expect(await sent(page)).toBe("x=10");
  await dragSlider(page, 0.2, 0.5);
  expect(await sent(page)).toBe("x=60");
  await page.mouse.up();
  await page.keyboard.press("ArrowRight");
  expect(await sent(page)).toBe("x=61");
  await set(page, "#slider", { max: 50 });
  expect(await sent(page)).toBe("x=50");
  await set(page, "#slider", { value: 0.5, min: 0, step: 0.1 });
  expect(await sent(page)).toBe("x=0.5");
  await set(page, "#slider", { disabled: true });
  expect(await sent(page)).toBe("");
});

test("hp-slider goes back to the value of the markup on a reset, with no event", async ({
  page,
}) => {
  const markup = `<form>${slider()}<button type="reset" id="undo">Reset</button></form>`;
  await load(page, markup, ["slider"]);
  await set(page, "#slider", { value: 70 });
  await press(page, "#undo");
  expect(await sent(page)).toBe("x=40");
  await expect(page.locator(THUMB)).toHaveAttribute("aria-valuenow", "40");
  expect(await events(page)).toEqual([]);
});

test("a reset while hp-slider is dragged emits nothing until the next move", async ({ page }) => {
  await load(page, `<form>${slider()}</form>`, ["slider"]);
  const reset = () => page.evaluate(() => document.querySelector("form")!.reset());

  await dragSlider(page, 0.7, 0.7);
  await reset();
  expect(await sent(page)).toBe("x=40");
  await page.mouse.up();
  expect(await sent(page)).toBe("x=40");
  expect(await events(page)).toEqual(["hp-input"]);

  await dragSlider(page, 0.7, 0.7);
  await reset();
  await moveOnSlider(page, 0.8);
  expect(await sent(page)).toBe("x=80");
  await page.mouse.up();
  expect(await sent(page)).toBe("x=80");
  expect(await events(page)).toEqual(["hp-input", "hp-input", "hp-input", "hp-change"]);
});

test("a press on the background of hp-slider in a shadow root takes no focus", async ({ page }) => {
  await load(page, `<div id="host"></div>`, ["slider"]);
  await page.locator("#host").evaluate((host, markup) => {
    host.attachShadow({ mode: "open" }).innerHTML = markup;
  }, slider());
  await page.locator("#slider").click({ position: { x: 3, y: 3 } });
  await expect(page.locator(THUMB)).not.toBeFocused();
});

test("hp-slider sends one entry from a clone, and from outside of the form", async ({ page }) => {
  await load(page, `<form id="form">${slider()}</form>`, ["slider"]);
  await page.locator("#slider").evaluate((element) => element.replaceWith(element.cloneNode(true)));
  expect(await sent(page)).toBe("x=40");
  await page.locator("#slider").evaluate((element) => {
    element.setAttribute("form", "form");
    document.body.append(element);
  });
  expect(await sent(page)).toBe("x=40");
});

for (const [name, markup] of [
  ["<label> around it", `<label><span id="text">Volume</span>${slider()}</label>`],
  ["<label> with for", `<label for="slider" id="text">Volume</label>${slider()}`],
  ["<hp-label> with for", `<hp-label for="slider" id="text">Volume</hp-label>${slider()}`],
]) {
  test(`a ${name} focuses the thumb of hp-slider, as in a native range`, async ({ page }) => {
    await load(page, `<form>${markup}<input id="next" /></form>`, ["slider", "label"]);
    await press(page, "#text");
    await expect(page.locator(THUMB)).toBeFocused();
    expect(await sent(page)).toBe("x=40");
    expect(await events(page)).toEqual([]);

    // The click that ends a drag does not take the focus back.
    await page.locator("#slider").evaluate((element) => {
      const next = document.getElementById("next")!;
      element.addEventListener("hp-change", () => next.focus(), { once: true });
    });
    await dragSlider(page, 0.2, 0.7);
    await page.mouse.up();
    await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(await focusedId(page)).toBe("next");
    expect(await sent(page)).toBe("x=70");
    expect(await events(page)).toEqual(["hp-input", "hp-input", "hp-change"]);

    // Nor does a press on its background.
    await page.locator("#slider").click({ position: { x: 3, y: 3 } });
    await expect(page.locator(THUMB)).not.toBeFocused();
  });
}

for (const [tag, packages] of [
  ["fieldset", ["slider"]],
  ["hp-fieldset", ["slider", "fieldset"]],
  ["hp-fieldset", ["fieldset", "slider"]],
] as const) {
  test(`hp-slider is disabled in a <${tag}>, loaded as ${packages.join(", ")}`, async ({
    page,
  }) => {
    const markup = `<form>
      <button type="button" id="before" tabindex="0">Before</button>
      <${tag} id="fieldset" disabled>${slider()}</${tag}>
      <button type="button" id="after" tabindex="0">After</button>
    </form>`;
    await load(page, markup, [...packages]);
    const host = page.locator("#slider");
    const thumb = page.locator(THUMB);

    await expect(host).toHaveAttribute("aria-disabled", "true");
    expect(await sent(page)).toBe("");
    await dragSlider(page, 0.2, 0.7);
    await page.mouse.up();
    await thumb.focus();
    await page.keyboard.press("End");
    await expect(host).toHaveJSProperty("value", 40);
    expect(await events(page)).toEqual([]);
    await page.locator("#before").focus();
    await pressTab(page);
    expect(await focusedId(page)).toBe("after");

    await set(page, "#fieldset", { disabled: false });
    await expect(host).not.toHaveAttribute("aria-disabled");
    await expect(thumb).not.toHaveAttribute("aria-disabled");
    expect(await sent(page)).toBe("x=40");
    await page.locator("#before").focus();
    await pressTab(page);
    await expect(thumb).toBeFocused();
    await page.keyboard.press("ArrowRight");
    expect(await sent(page)).toBe("x=41");
    expect(await events(page)).toEqual(["hp-input", "hp-change"]);

    // In the middle of a drag, it ends there.
    await dragSlider(page, 0.2, 0.7);
    await set(page, "#fieldset", { disabled: true });
    await expect(host).toHaveAttribute("aria-disabled", "true");
    await set(page, "#fieldset", { disabled: false });
    await page.mouse.move(0, 0);
    await page.mouse.up();
    expect(await sent(page)).toBe("x=70");
    expect((await events(page)).slice(2)).toEqual(["hp-input", "hp-input", "hp-change"]);
    await expect(host).toHaveJSProperty("disabled", false);
  });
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

const toggles = (attributes = `name="x" type="multiple" value="a"`) => `
  <hp-toggle-group id="group" ${attributes} style="display: flex">
    <hp-toggle id="a" value="a">A</hp-toggle>
    <hp-toggle id="b" value="b">B</hp-toggle>
    <hp-toggle id="c" value="c">C</hp-toggle>
  </hp-toggle-group>
  <style>hp-toggle { box-sizing: border-box; width: 60px; height: 30px; }</style>`;

/** In whole pixels: Firefox and WebKit round them. */
async function pressToggle(page: Page, id: string) {
  const box = (await page.locator(`#${id}`).boundingBox())!;
  await page.mouse.click(Math.round(box.x + box.width / 2), Math.round(box.y + box.height / 2));
}

test("hp-toggle-group sends one entry for each pressed toggle, in their order", async ({
  page,
}) => {
  await load(page, `<form>${toggles()}</form>`, ["toggle-group"]);
  expect(await sent(page)).toBe("x=a");
  await pressToggle(page, "c");
  await pressToggle(page, "b");
  expect(await sent(page)).toBe("x=a&x=b&x=c");
  await page.locator("#b").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Space");
  expect(await sent(page)).toBe("x=b&x=c");
  expect(await events(page)).toEqual(["hp-change", "hp-change", "hp-change"]);
  await set(page, "#group", { type: "single" });
  expect(await sent(page)).toBe("x=b");
  await set(page, "#group", { value: [] });
  expect(await sent(page)).toBe("");
});

test("the entries of hp-toggle-group follow its toggles at once", async ({ page }) => {
  await load(page, `<form>${toggles(`name="x" type="multiple" value="a,d"`)}</form>`, [
    "toggle-group",
  ]);
  const steps = await page.evaluate(() => {
    const group = document.getElementById("group")!;
    const a = document.getElementById("a") as HTMLElement & { value: string; disabled: boolean };
    const late = Object.assign(document.createElement("hp-toggle"), { value: "d" });
    const steps = [
      () => group.prepend(late),
      () => a.remove(),
      () => group.append(a),
      () => (a.value = "other"),
      () => (a.value = "a"),
      () => (a.disabled = true),
      () => (a.disabled = false),
      () => (group.innerHTML = `<hp-toggle value="a">A</hp-toggle>`),
    ];
    return steps.map((step) => {
      step();
      return new FormData(document.querySelector("form")!).getAll("x").join();
    });
  });
  expect(steps).toEqual(["d,a", "d", "d,a", "d", "d,a", "d", "d,a", "a"]);
  await expect(page.locator("#group hp-toggle")).toHaveAttribute("data-state", "on");
});

// The toggles are upgraded first here, and the group only presses them two frames later.
test("a toggle that leaves hp-toggle-group as soon as it is defined is not sent", async ({
  page,
}) => {
  const markup = `<form>${toggles(`name="x" type="multiple" value="a,b"`)}</form>`;
  await load(page, markup, ["toggle"]);
  const path = join(PACKAGES, "toggle-group/dist/index.umd.cjs");
  const script = `${await readFile(path, "utf8")}
    ;document.getElementById("a").remove();
    window.names = new FormData(document.forms[0]).getAll("x");`;
  await page.addScriptTag({ content: script });
  expect(await page.evaluate(() => (window as unknown as { names: string[] }).names)).toEqual([
    "b",
  ]);
});

test("hp-toggle-group goes back to the value of the markup on a reset, with no event", async ({
  page,
}) => {
  const markup = `<form>${toggles()}<button type="reset" id="reset">Reset</button></form>`;
  await load(page, markup, ["toggle-group"]);
  await set(page, "#group", { value: ["b", "c"] });
  expect(await sent(page)).toBe("x=b&x=c");
  await press(page, "#reset");
  expect(await sent(page)).toBe("x=a");
  await expect(page.locator('hp-toggle[data-state="on"]')).toHaveText(["A"]);
  expect(await events(page)).toEqual([]);
});

test("hp-toggle-group sends its entries from a clone, and from outside of the form", async ({
  page,
}) => {
  await load(page, `<form id="form">${toggles()}</form>`, ["toggle-group"]);
  await set(page, "#group", { value: ["b", "c"] });
  await page.locator("#group").evaluate((element) => element.replaceWith(element.cloneNode(true)));
  expect(await sent(page)).toBe("x=b&x=c");
  await page.locator("#group").evaluate((element) => {
    element.setAttribute("form", "form");
    document.body.append(element);
  });
  expect(await sent(page)).toBe("x=b&x=c");
  await expect(page.locator('hp-toggle[data-state="on"]')).toHaveText(["B", "C"]);
});

for (const [name, markup] of [
  ["around it", `<label><span id="text">Style</span>${toggles()}</label>`],
  ["with for", `<label for="group" id="text">Style</label>${toggles()}`],
]) {
  test(`a <label> ${name} names hp-toggle-group and presses nothing`, async ({ page }) => {
    await load(page, `<form>${markup}</form>`, ["toggle-group"]);
    await expect(page.locator("#group")).toHaveAccessibleName(/^Style/);
    await press(page, "#text");
    expect(await events(page)).toEqual([]);
    await pressToggle(page, "b");
    expect(await sent(page)).toBe("x=a&x=b");
    expect(await events(page)).toEqual(["hp-change"]);
  });
}

for (const [how, packages] of [
  ["disabled", ["toggle-group"]],
  ["fieldset", ["toggle-group"]],
  ["hp-fieldset", ["toggle-group", "fieldset"]],
  ["hp-fieldset", ["fieldset", "toggle-group"]],
] as const) {
  const isOwn = how === "disabled";
  const title = isOwn ? "by itself" : `in a <${how}>`;
  test(`hp-toggle-group is disabled ${title}, loaded as ${packages.join(", ")}`, async ({
    page,
  }) => {
    const group = toggles(`name="x" type="multiple" value="a" ${isOwn ? "disabled" : ""}`);
    const markup = `<form>
      <button type="button" id="before" tabindex="0">Before</button>
      ${isOwn ? group : `<${how} id="fieldset" disabled>${group}</${how}>`}
      <button type="button" id="after" tabindex="0">After</button>
    </form>`;
    await load(page, markup, [...packages]);
    const host = page.locator("#group");
    const disable = (disabled: boolean) => set(page, isOwn ? "#group" : "#fieldset", { disabled });

    await expect(host).toHaveAttribute("aria-disabled", "true");
    expect(await sent(page)).toBe("");
    await pressToggle(page, "b");
    await page.locator("#before").focus();
    await pressTab(page);
    expect(await focusedId(page)).toBe("after");
    expect(await events(page)).toEqual([]);

    await disable(false);
    await expect(host).not.toHaveAttribute("aria-disabled");
    await expect(page.locator("#a")).toHaveAttribute("tabindex", "0");
    expect(await sent(page)).toBe("x=a");
    await page.locator("#before").focus();
    await pressTab(page);
    expect(await focusedId(page)).toBe("a");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Space");
    expect(await sent(page)).toBe("x=a&x=b");

    // With the focus in a toggle: it is lost, as in a native control, and no key arrives.
    await disable(true);
    await expect(page.locator("#b")).not.toBeFocused();
    await page.keyboard.press("Space");
    expect(await sent(page)).toBe("");
    await disable(false);
    await expect(host).not.toHaveAttribute("aria-disabled");
    expect(await sent(page)).toBe("x=a&x=b");
    expect(await events(page)).toEqual(["hp-change"]);
    await expect(page.locator("#b")).not.toBeFocused();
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
