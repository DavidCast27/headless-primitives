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

/** A press `x` and `y` pixels from the corner of the element. Firefox and WebKit round others. */
async function pointAt(page: Page, selector: string, x: number, y: number) {
  const box = (await page.locator(selector).boundingBox())!;
  const from = (start: number, size: number, offset: number) =>
    Math.round(offset < 0 ? start + size + offset : start + offset);
  return [from(box.x, box.width, x), from(box.y, box.height, y)] as const;
}

/** A field with room around its input, and controls of the page beside it. */
const PADDED = `
  <style>#field { padding: 20px; gap: 20px; width: 400px; height: 80px }</style>
  ${combobox(`
    <span id="icon">Fruit</span>
    <input id="input" aria-label="Fruit">
    <button type="button" id="clear" tabindex="0">Clear</button>
    <a href="#there" id="link">Help</a>
    <label for="other" id="label">Other</label>`)}
  <input id="other">`;

for (const [side, x, y] of [
  ["left", 6, 40],
  ["right", -6, 40],
  ["top", 200, 4],
  ["bottom", 200, -4],
] as const) {
  test(`a press on the ${side} padding is one on the input`, async ({ page }) => {
    await loadPage(page, PADDED, ["combobox"]);
    const point = await pointAt(page, "#field", x, y);
    await page.mouse.click(...point);
    await expect(page.locator("#input")).toBeFocused();
    expect(await isOpen(page)).toBe(true);

    // With the list open, it stays so. A press that ends outside of the field is the same.
    await page.mouse.move(...point);
    await page.mouse.down();
    await page.mouse.move(700, 500);
    await page.mouse.up();
    await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 50)));
    await expect(page.locator("#input")).toBeFocused();
    expect(await isOpen(page)).toBe(true);

    await page.keyboard.type("ban");
    await page.keyboard.press("Escape");
    expect(await isOpen(page)).toBe(false);
    await page.mouse.click(...point);
    expect(await isOpen(page)).toBe(true);
    await expect(page.locator("#input")).toHaveValue("ban");
  });
}

test("a press on the padding with another button does not take the focus", async ({ page }) => {
  await loadPage(page, PADDED, ["combobox"]);
  await page.locator("#input").click();
  await page.keyboard.press("Escape");
  await page.mouse.click(...(await pointAt(page, "#field", 6, 40)), { button: "right" });
  await expect(page.locator("#input")).toBeFocused();
  expect(await isOpen(page)).toBe(false);
});

test("the controls of the page in the field keep their press", async ({ page }) => {
  await loadPage(page, PADDED, ["combobox"]);
  await page.locator("#clear").evaluate((button) => {
    button.addEventListener("click", () => button.setAttribute("data-clicked", ""));
  });
  await page.locator("#clear").click();
  await expect(page.locator("#clear")).toHaveAttribute("data-clicked");
  await expect(page.locator("#clear")).toBeFocused();
  expect(await isOpen(page)).toBe(false);

  await page.locator("#label").click();
  await expect(page.locator("#other")).toBeFocused();
  await page.locator("#link").click();
  expect(page.url()).toContain("#there");
  await expect(page.locator("#input")).not.toBeFocused();
  expect(await isOpen(page)).toBe(false);

  await page.locator("#icon").click();
  await expect(page.locator("#input")).toBeFocused();
  expect(await isOpen(page)).toBe(true);
});

test("a selection that starts in the input and ends on the padding stays", async ({ page }) => {
  await loadPage(page, PADDED, ["combobox"]);
  await page.locator("#input").click();
  await page.keyboard.type("a banana");
  const box = (await page.locator("#input").boundingBox())!;
  await page.mouse.move(Math.round(box.x + 1), Math.round(box.y + box.height / 2));
  await page.mouse.down();
  await page.mouse.move(...(await pointAt(page, "#field", -6, -6)), { steps: 3 });
  await page.mouse.up();
  const selected = () =>
    page.locator("#input").evaluate((input: HTMLInputElement) => {
      return input.value.slice(input.selectionStart!, input.selectionEnd!);
    });
  expect(await selected()).toBe("a banana");
  await expect(page.locator("#input")).toBeFocused();
  // And a press on the padding leaves the caret where it is.
  await page.keyboard.press("ArrowLeft");
  await page.mouse.click(...(await pointAt(page, "#field", -6, 40)));
  await page.keyboard.type("x");
  await expect(page.locator("#input")).toHaveValue("xa banana");
});

for (const [name, markup] of [
  ["hp-combobox", PADDED.replace(`id="combobox"`, `id="combobox" disabled`)],
  ["hp-combobox-input", PADDED.replace(`id="field"`, `id="field" disabled`)],
  ["a fieldset", `<fieldset disabled>${PADDED}</fieldset>`],
]) {
  test(`a press on the padding does nothing in a disabled ${name}`, async ({ page }) => {
    await loadPage(page, markup!, ["combobox"]);
    await page.mouse.click(...(await pointAt(page, "#field", 6, 40)));
    await expect(page.locator("#input")).not.toBeFocused();
    expect(await isOpen(page)).toBe(false);
  });
}

// The user who goes to the field of a form that is filled, and sends it with Enter.
for (const [how, go] of [
  ["a click", (page: Page) => page.locator("#input").click()],
  ["Tab", (page: Page) => pressTab(page)],
] as const) {
  test(`Enter after ${how} keeps the value that the page set`, async ({ page }) => {
    const options = Array.from({ length: 40 }, (_, index) => `option-${index}`)
      .map((value) => `<hp-combobox-option value="${value}">${value}</hp-combobox-option>`)
      .join("");
    const markup = `<form><button type="button" id="before" tabindex="0">Before</button>
      <hp-combobox id="combobox" name="x" style="display: block; width: 320px">
        <hp-combobox-input id="field"><input id="input"></hp-combobox-input>
        <hp-combobox-content style="max-height: 120px; overflow: auto">${options}</hp-combobox-content>
      </hp-combobox></form>`;
    await loadPage(page, markup, ["combobox"]);
    await page.locator("#combobox").evaluate((element) => {
      (element as unknown as { value: string }).value = "option-30";
    });
    await page.locator("#before").focus();
    await go(page);
    const highlighted = page.locator("[data-highlighted]");
    await expect(highlighted).toHaveText("option-30");
    await expect(highlighted).toBeInViewport({ ratio: 1 });
    expect(await visibleOptions(page)).toHaveLength(40);
    await page.keyboard.press("Enter");
    await expect(page.locator("#combobox")).toHaveJSProperty("value", "option-30");
    await expect(page.locator("#input")).toHaveValue("option-30");
    expect(await isOpen(page)).toBe(false);
  });
}

// v1 is the first match, and v5 was the sixth option.
test("Enter after typing chooses the first match, and not the place of the value", async ({
  page,
}) => {
  const options = Array.from({ length: 40 }, (_, index) => `v${index}`)
    .map((value) => `<hp-combobox-option value="${value}">${value}</hp-combobox-option>`)
    .join("");
  const markup = `<hp-combobox id="combobox" value="v5" style="display: block; width: 320px">
      <hp-combobox-input id="field"><input id="input"></hp-combobox-input>
      <hp-combobox-content style="max-height: 120px; overflow: auto">${options}</hp-combobox-content>
    </hp-combobox>`;
  await loadPage(page, markup, ["combobox"]);
  await page.locator("#input").click();
  await expect(page.locator("[data-highlighted]")).toHaveText("v5");
  await page.locator("#input").selectText();
  await page.keyboard.type("v1");
  await expect(page.locator("[data-highlighted]")).toHaveText("v1");
  await expect(page.locator("[data-highlighted]")).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("Enter");
  await expect(page.locator("#combobox")).toHaveJSProperty("value", "v1");
});

test("Enter keeps the value when an option is added before it", async ({ page }) => {
  await loadPage(page, combobox(`<input id="input">`, `value="banana"`), ["combobox"]);
  await page.locator("#input").click();
  // As Vue renders: the options, and the value again.
  await page.locator("#combobox").evaluate((element) => {
    element
      .querySelector("hp-combobox-content")!
      .insertAdjacentHTML("afterbegin", `<hp-combobox-option value="new">New</hp-combobox-option>`);
    (element as unknown as { value: string }).value = "banana";
  });
  await expect(page.locator("[data-highlighted]")).toHaveText("Banana");
  await page.keyboard.press("Enter");
  await expect(page.locator("#combobox")).toHaveJSProperty("value", "banana");
});

// Vue adds its listener to the input first, and renders in a microtask, before the one of the component.
test("the user types in an input that renders the page on each key", async ({ page, context }) => {
  await loadPage(page, "", ["combobox"]);
  await page.evaluate(
    (html) => {
      const root = document.createElement("div");
      root.innerHTML = html;
      const element = root.querySelector("hp-combobox") as unknown as { value: string };
      root.querySelector("input")!.addEventListener("input", () => {
        queueMicrotask(() => (element.value = "banana"));
      });
      document.body.append(root);
    },
    combobox(`<input id="input">`, `value="banana"`),
  );
  const input = page.locator("#input");
  await expect(input).toHaveValue("Banana");
  await input.click();
  await input.selectText();
  await page.keyboard.type("app");
  await expect(input).toHaveValue("app");
  expect(await visibleOptions(page)).toEqual(["Apple"]);

  await input.selectText();
  // Only Chromium can write with an input method from a test.
  if (context.browser()?.browserType().name() === "chromium") {
    const session = await context.newCDPSession(page);
    for (const text of ["b", "ba", "ban"]) {
      await session.send("Input.imeSetComposition", { text, selectionStart: 3, selectionEnd: 3 });
      await expect(input).toHaveValue(text);
    }
    await session.send("Input.insertText", { text: "ban" });
  } else {
    await page.keyboard.type("ban");
  }
  await expect(input).toHaveValue("ban");
  expect(await visibleOptions(page)).toEqual(["Banana"]);
});

test("the highlighted option stays in view when others arrive before it", async ({ page }) => {
  const markup = combobox(`<input id="input">`, `value="banana"`).replace(
    "<hp-combobox-content>",
    `<hp-combobox-content style="max-height: 120px; overflow: auto">`,
  );
  await loadPage(page, markup, ["combobox"]);
  await page.locator("#input").click();
  await page.locator("#combobox").evaluate((element) => {
    const options = Array.from({ length: 30 }, (_, index) => {
      return `<hp-combobox-option value="new-${index}">New ${index}</hp-combobox-option>`;
    });
    const content = element.querySelector("hp-combobox-content")!;
    content.insertAdjacentHTML("afterbegin", options.join(""));
    (element as unknown as { value: string }).value = "banana";
  });
  await expect(page.locator("[data-highlighted]")).toHaveText("Banana");
  await expect(page.locator("[data-highlighted]")).toBeInViewport({ ratio: 1 });
  expect(await isOpen(page)).toBe(true);
});

test("a click on the combobox around its field does not open the list", async ({ page }) => {
  const markup = combobox(`<input id="input">`).replace("width: 320px", "padding: 40px");
  await loadPage(page, markup, ["combobox"]);
  await page.mouse.click(...(await pointAt(page, "#combobox", 10, 10)));
  await expect(page.locator("#input")).not.toBeFocused();
  expect(await isOpen(page)).toBe(false);
});

test("a label that arrives later names the input when it has the focus", async ({ page }) => {
  await loadPage(page, combobox(`<input id="input">`), ["combobox"]);
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
  await page.evaluate(() =>
    document.body.insertAdjacentHTML("afterbegin", `<label for="combobox">Fruit</label>`),
  );
  await page.locator("#input").focus();
  await expect(page.getByRole("combobox", { name: "Fruit" })).toBeFocused();
});

test.describe("on a touch screen", () => {
  test.use({ hasTouch: true });

  test("a tap on the padding focuses the input", async ({ page }) => {
    await loadPage(page, PADDED, ["combobox"]);
    await page.touchscreen.tap(...(await pointAt(page, "#field", 6, 40)));
    await expect(page.locator("#input")).toBeFocused();
    expect(await isOpen(page)).toBe(true);
    await page.touchscreen.tap(...(await pointAt(page, "#field", -6, 4)));
    await expect(page.locator("#input")).toBeFocused();
    expect(await isOpen(page)).toBe(true);
  });
});
