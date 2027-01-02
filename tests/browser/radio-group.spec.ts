/**
 * A radio group in a toolbar, which has the tab stop and some of the keys, and a focused radio that
 * leaves. The rules of `navigation.spec.ts` run on the group too.
 */
import { expect, test, type Page } from "@playwright/test";
import { pressTab } from "./lib/layer.js";
import { loadPage } from "./lib/page.js";

const KEYS = ["a", "b", "c", "d"];

/** Safari needs it for a click or `Tab` to focus a button. */
const FOCUSABLE = `tabindex="0"`;

const group = (value = "") => `
  <hp-radio-group id="group" aria-label="Align" value="${value}">
    ${KEYS.map((key) => `<hp-radio id="${key}" value="${key}">${key}</hp-radio>`).join("")}
  </hp-radio-group>`;

/** In a toolbar without a tabindex, which would be the choice of the page. */
const button = (id: string, attributes = "") => `<button id="${id}" ${attributes}>${id}</button>`;
const toolbar = (content: string, attributes = "") =>
  `<hp-toolbar label="Format" ${attributes}>${content}</hp-toolbar>`;

/** Waits for what the components and the browser do in the frame after a change. */
const settle = (page: Page) =>
  page.evaluate(async () => {
    for (let frame = 0; frame < 4; frame++) await new Promise(requestAnimationFrame);
  });

/** Shows `markup` between two buttons. With `late`, after the components are defined. */
async function show(
  page: Page,
  markup: string,
  { packages = ["toolbar", "radio-group"], late = false, dir = "ltr" } = {},
) {
  const stage = `<div id="stage" dir="${dir}">${late ? "" : markup}</div>`;
  await loadPage(
    page,
    `${button("before", FOCUSABLE)}${stage}${button("after", FOCUSABLE)}`,
    packages,
  );
  if (late) {
    await page.locator("#stage").evaluate((element, html) => (element.innerHTML = html), markup);
  }
  await settle(page);
  const changes = await page.evaluateHandle(() => {
    const values: string[] = [];
    document.addEventListener("hp-change", (event) => {
      values.push((event as CustomEvent<{ value: string }>).detail.value);
    });
    return values;
  });
  return { changes: () => changes.evaluate((values) => [...values]) };
}

const focused = (page: Page) => page.evaluate(() => document.activeElement!.id);
const valueOf = (page: Page) =>
  page.locator("#group").evaluate((element) => (element as HTMLElement & { value: string }).value);

/** Presses each key, and gives what has the focus after each one. */
async function walk(page: Page, keys: string[]) {
  const places: string[] = [];
  for (const key of keys) {
    await page.keyboard.press(key);
    places.push(await focused(page));
  }
  return places;
}

/** What the focus goes through with `Tab` from one button to the other. */
async function stops(page: Page, key: "Tab" | "Shift+Tab") {
  const [from, to] = key === "Tab" ? ["before", "after"] : ["after", "before"];
  await page.locator(`#${from}`).focus();
  const places: string[] = [];
  for (let press = 0; press < 10; press++) {
    await pressTab(page, key);
    const at = await focused(page);
    if (at === to) return places;
    places.push(at);
  }
  throw new Error(`${key} does not leave: ${places.join(", ")}`);
}

for (const { orientation, dir, along, across } of [
  { orientation: "horizontal", dir: "ltr", along: "ArrowRight", across: ["ArrowDown", "ArrowUp"] },
  { orientation: "horizontal", dir: "rtl", along: "", across: ["ArrowDown", "ArrowUp"] },
  { orientation: "vertical", dir: "ltr", along: "ArrowDown", across: ["ArrowRight", "ArrowLeft"] },
  { orientation: "vertical", dir: "rtl", along: "ArrowDown", across: ["ArrowLeft", "ArrowRight"] },
]) {
  test(`the arrows of a ${orientation} toolbar, ${dir}, move and select nothing`, async ({
    page,
  }) => {
    const markup = toolbar(
      button("first") + group("b") + button("last"),
      `orientation="${orientation}"`,
    );
    const { changes } = await show(page, markup, { dir });
    await page.locator("#c").focus();
    const [next, previous] = across as [string, string];
    // They stay in the group, and its end leads to its start.
    expect(await walk(page, [next, next, previous])).toEqual(["d", "a", "d"]);
    // The others go past it.
    if (along) expect(await walk(page, [along])).toEqual(["last"]);
    expect(await walk(page, ["Home"])).toEqual(["first"]);
    expect({ value: await valueOf(page), changes: await changes() }).toEqual({
      value: "b",
      changes: [],
    });
  });
}

for (const key of ["Space", "Enter"]) {
  test(`${key} selects the focused radio in a toolbar, once`, async ({ page }) => {
    const { changes } = await show(page, toolbar(group("a")));
    await page.locator("#a").focus();
    expect(await walk(page, ["ArrowRight", key, key])).toEqual(["b", "b", "b"]);
    expect({ value: await valueOf(page), changes: await changes() }).toEqual({
      value: "b",
      changes: ["b"],
    });
  });
}

test("a click selects in a toolbar, and the tab stop goes with it", async ({ page }) => {
  const { changes } = await show(page, toolbar(button("first") + group("a")));
  await page.locator("#c").click();
  expect(await changes()).toEqual(["c"]);
  expect(await stops(page, "Tab")).toEqual(["c"]);
});

for (const [way, options] of [
  ["the toolbar is defined first", {}],
  ["the group is defined first", { packages: ["radio-group", "toolbar"] }],
  ["the page inserts them later", { late: true }],
] satisfies [string, Parameters<typeof show>[2]][]) {
  test(`Tab stops once in a toolbar with a group: ${way}`, async ({ page }) => {
    await show(page, toolbar(group("c") + button("last")), options);
    // Through the checked radio, and not the first one.
    expect(await stops(page, "Tab")).toEqual(["c"]);
    expect(await stops(page, "Shift+Tab")).toEqual(["c"]);
  });
}

/** Ways to hide a toolbar from the start, and what the page does to show it. */
const HIDING = {
  "a hidden element": {
    wrap: (content: string) => `<div id="around" hidden>${content}</div>`,
    show: (page: Page) =>
      page.locator("#around").evaluate((around) => around.removeAttribute("hidden")),
  },
  "a closed <details>": {
    wrap: (content: string) => `<details id="around"><summary>More</summary>${content}</details>`,
    show: (page: Page) =>
      page.locator("#around").evaluate((around) => around.setAttribute("open", "")),
  },
  "a closed popover": {
    wrap: (content: string) => `
      <hp-popover id="around">
        <hp-popover-trigger><button>Open</button></hp-popover-trigger>
        <hp-popover-content>${content}</hp-popover-content>
      </hp-popover>`,
    show: (page: Page) => page.locator("#around").evaluate((around) => (around as any).open()),
  },
};

for (const [place, { wrap, show: reveal }] of Object.entries(HIDING)) {
  test(`Tab enters a toolbar through the checked radio, after it was in ${place}`, async ({
    page,
  }) => {
    await show(page, wrap(toolbar(group("c") + button("last"))), {
      packages: ["toolbar", "radio-group", "popover"],
    });
    await expect(page.locator("#c")).toBeHidden();
    await reveal(page);
    await settle(page);
    await expect(page.locator("#c")).toBeVisible();
    expect(await stops(page, "Shift+Tab")).toContain("c");
    await expect(page.locator("hp-toolbar [tabindex='0']")).toHaveAttribute("id", "c");
  });
}

for (const change of ["disabled", "hidden", "removed"]) {
  test(`Tab enters it through the checked radio when the item before is ${change} while the toolbar is hidden`, async ({
    page,
  }) => {
    const markup = toolbar(button("first") + group("c") + button("last"));
    await show(page, `<div id="around">${markup}</div>`);
    const around = page.locator("#around");
    await around.evaluate((element) => element.setAttribute("hidden", ""));
    await settle(page);
    await page.locator("#first").evaluate((first, change) => {
      if (change === "removed") first.remove();
      else first.setAttribute(change, "");
    }, change);
    await settle(page);
    await around.evaluate((element) => element.removeAttribute("hidden"));
    expect(await stops(page, "Tab")).toEqual(["c"]);
  });
}

test("the tab stop of a toolbar stays where the user is when the page checks a radio", async ({
  page,
}) => {
  await show(page, toolbar(button("first") + group("b")));
  const check = (value: string) =>
    page.locator("#group").evaluate((element, value) => Object.assign(element, { value }), value);

  await page.locator("#first").focus();
  await check("c");
  await settle(page);
  await pressTab(page);
  expect(await focused(page)).toBe("after");

  await page.locator("#d").focus();
  await check("a");
  await settle(page);
  await pressTab(page, "Shift+Tab");
  expect(await focused(page)).toBe("before");
});

test("a group that goes into a toolbar and out of it changes what its arrows do", async ({
  page,
}) => {
  const { changes } = await show(page, `${toolbar(button("first"))}<div id="outside"></div>`);
  const put = async (selector: string) => {
    await page.evaluate((selector) => {
      document.querySelector(selector)!.append(document.getElementById("group")!);
    }, selector);
    await settle(page);
  };
  await page
    .locator("#outside")
    .evaluate((element, html) => (element.innerHTML = html), group("b"));
  await settle(page);

  await put("hp-toolbar");
  expect(await stops(page, "Tab")).toEqual(["first"]);
  await page.locator("#b").focus();
  expect(await walk(page, ["ArrowDown"])).toEqual(["c"]);
  expect(await changes()).toEqual([]);

  await put("#outside");
  expect(await stops(page, "Tab")).toEqual(["first", "b"]);
  await page.locator("#b").focus();
  expect(await walk(page, ["ArrowDown"])).toEqual(["c"]);
  expect(await changes()).toEqual(["c"]);
});

test("a group in a toolbar that is not defined works alone", async ({ page }) => {
  const { changes } = await show(page, toolbar(group("b")), { packages: ["radio-group"] });
  expect(await stops(page, "Tab")).toEqual(["b"]);
  await page.locator("#b").focus();
  expect(await walk(page, ["ArrowRight"])).toEqual(["c"]);
  expect(await changes()).toEqual(["c"]);
});

for (const dir of ["ltr", "rtl"]) {
  test(`a group in a popup of a toolbar keeps its own keys, ${dir}`, async ({ page }) => {
    const popup = `<div role="dialog" aria-label="More">${group("c")}</div>`;
    const { changes } = await show(page, toolbar(button("first") + popup + button("last")), {
      dir,
    });
    await page.locator("#c").focus();
    const next = dir === "ltr" ? "ArrowRight" : "ArrowLeft";
    expect(await walk(page, [next, next, "End"])).toEqual(["d", "a", "d"]);
    expect(await changes()).toEqual(["d", "a", "d"]);
  });
}

for (const [place, wrap] of [
  ["the page", (markup: string) => markup],
  ["a toolbar", (markup: string) => toolbar(markup)],
] as const) {
  for (const change of ["removed", "hidden", "disabled", "inert"]) {
    const title = `a focused radio that is ${change} in ${place} leaves the focus to the next one, which is not selected`;
    test(title, async ({ page }) => {
      const { changes } = await show(page, wrap(group("b")));
      await page.locator("#b").focus();
      await page.locator("#b").evaluate((radio, change) => {
        if (change === "removed") radio.remove();
        else radio.setAttribute(change, "");
      }, change);
      await settle(page);
      expect(await focused(page)).toBe("c");
      await expect(page.locator("#c")).toHaveAttribute("aria-checked", "false");
      expect({ value: await valueOf(page), changes: await changes() }).toEqual({
        value: "b",
        changes: [],
      });
    });
  }
}
