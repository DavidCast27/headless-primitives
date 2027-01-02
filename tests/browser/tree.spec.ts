/**
 * A tree whose items hold other items and controls. The rules of `navigation.spec.ts` run on the
 * tree too, with items of one level.
 */
import { expect, test, type Page } from "@playwright/test";
import { pressTab } from "./lib/layer.js";
import { loadPage } from "./lib/page.js";

/** Safari needs it for a click or `Tab` to focus a button. */
const FOCUSABLE = `tabindex="0"`;

const item = (id: string, attributes = "", children = "", content = id) =>
  `<hp-tree-item id="${id}" value="${id}" ${attributes}>${content}${
    children && `<hp-tree-group>${children}</hp-tree-group>`
  }</hp-tree-item>`;

/** Shows a tree between two buttons. */
async function show(page: Page, items: string, attributes = "") {
  await loadPage(
    page,
    `<button id="before" ${FOCUSABLE}>Before</button>
    <hp-tree id="tree" aria-label="Files" ${attributes}>${items}</hp-tree>
    <button id="after" ${FOCUSABLE}>After</button>`,
    ["tree"],
  );
  await settle(page);
}

/** Waits for what the tree and the browser do in the frame after a change. */
const settle = (page: Page) =>
  page.evaluate(async () => {
    for (let frame = 0; frame < 4; frame++) await new Promise(requestAnimationFrame);
  });

const focused = (page: Page) => page.evaluate(() => document.activeElement!.id);

async function walk(page: Page, keys: string[]) {
  const places: string[] = [];
  for (const key of keys) {
    if (key.endsWith("Tab")) await pressTab(page, key as "Tab" | "Shift+Tab");
    else await page.keyboard.press(key);
    places.push(await focused(page));
  }
  return places;
}

/** `p` is open and holds `p1`, `q`, which is open and holds `q1` and `q2`, and `p2`. */
const NESTED =
  item("a") +
  item("p", "expanded", item("p1") + item("q", "expanded", item("q1") + item("q2")) + item("p2")) +
  item("z");

const close = (page: Page, id: string) =>
  page.locator(`#${id}`).evaluate((element) => {
    (element as HTMLElement & { expanded: boolean }).expanded = false;
  });

for (const selected of ["a", "q1", "z"]) {
  test(`Tab enters through the selected item, ${selected}, and leaves from any`, async ({
    page,
  }) => {
    await show(page, NESTED, `selected="${selected}"`);
    for (const [first, last, tab] of [
      ["before", "after", "Tab"],
      ["after", "before", "Shift+Tab"],
    ] as const) {
      await page.locator(`#${first}`).focus();
      expect(await walk(page, [tab])).toEqual([selected]);
      await page.keyboard.press("Home");
      expect(await walk(page, ["ArrowDown", "ArrowDown", tab])).toEqual(["p", "p1", last]);
    }
  });
}

test("the focus goes to the item that closes over it", async ({ page }) => {
  await show(page, NESTED);
  await page.locator("#q1").focus();
  await close(page, "q");
  await settle(page);
  expect(await focused(page)).toBe("q");
  await close(page, "p");
  await settle(page);
  expect(await walk(page, ["ArrowDown", "ArrowUp", "ArrowRight", "ArrowRight"])).toEqual([
    "z",
    "p",
    "p",
    "p1",
  ]);
});

test("also if the styles hide the group later", async ({ page }) => {
  await show(page, NESTED);
  await page.addStyleTag({
    content: `hp-tree-group { display: block !important; }
      hp-tree-group.gone { display: none !important; }`,
  });
  await page.locator("#p1").focus();
  await close(page, "p");
  await settle(page);
  expect(await focused(page)).toBe("p");
  await page.locator("#p > hp-tree-group").evaluate((group) => group.classList.add("gone"));
  await settle(page);
  expect(await walk(page, ["ArrowDown"])).toEqual(["z"]);
});

test("when an item leaves with the ones that it holds, the next one has the focus", async ({
  page,
}) => {
  await show(page, NESTED);
  await page.locator("#q1").focus();
  await page.locator("#q").evaluate((element) => element.remove());
  await settle(page);
  expect(await focused(page)).toBe("p2");
  expect(await walk(page, ["ArrowUp", "ArrowUp"])).toEqual(["p1", "p"]);
});

test("a button in an item can be pressed with the keyboard", async ({ page }) => {
  const button = `<button id="button" ${FOCUSABLE}>Delete</button>`;
  await show(page, item("a", "", "", button) + item("b"));
  const pressed = await page.evaluateHandle(() => {
    const events: string[] = [];
    for (const type of ["click", "hp-select"]) {
      const target = document.getElementById(type === "click" ? "button" : "tree")!;
      target.addEventListener(type, () => events.push(type));
    }
    return events;
  });
  await page.locator("#button").focus();
  for (const key of ["Enter", "Space"]) await page.keyboard.press(key);
  // The click gets to the item too, as the one of the mouse.
  expect(await pressed.evaluate((events) => events)).toEqual([
    "click",
    "hp-select",
    "click",
    "hp-select",
  ]);
  expect(await focused(page)).toBe("button");
  expect(await walk(page, ["ArrowDown"])).toEqual(["b"]);
});
