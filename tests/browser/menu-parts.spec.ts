/** What the menus do with parts that change while they are used. The rules M are for all. */
import { expect, test, type Page } from "@playwright/test";
import { loadPage } from "./lib/page.js";

const menu = (name: string) => `
  <hp-${name}>
    <hp-${name}-trigger tabindex="0">Menu</hp-${name}-trigger>
    <hp-${name}-content><hp-${name}-item value="a">A</hp-${name}-item></hp-${name}-content>
  </hp-${name}>`;

const TRIGGER = "<hp-menubar-trigger>Trigger</hp-menubar-trigger>";
const menubarMenu = (value: string, trigger = TRIGGER) => `
  <hp-menubar-menu value="${value}">
    ${trigger}
    <hp-menubar-content id="${value}-panel">
      <hp-menubar-item value="a">${value} A</hp-menubar-item>
      <hp-menubar-item value="b">${value} B</hp-menubar-item>
    </hp-menubar-content>
  </hp-menubar-menu>`;

/** Puts a new trigger in the place of the one that is there, now or in each `hp-select`. */
const replaceTrigger = (page: Page, selector: string, when: "now" | "on select") =>
  page.evaluate(
    ({ selector, when }) => {
      const replace = () => {
        const trigger = document.createElement(selector);
        trigger.tabIndex = 0;
        trigger.textContent = "New";
        document.querySelector(selector)!.replaceWith(trigger);
      };
      if (when === "now") replace();
      else document.addEventListener("hp-select", replace);
    },
    { selector, when },
  );

for (const [name, openKey] of [
  ["dropdown-menu", "Enter"],
  ["context-menu", "Shift+F10"],
] as const) {
  for (const [when, closeKey] of [
    ["now", "Escape"],
    ["on select", "Enter"],
  ] as const) {
    test(`${name}: a new trigger gets the focus back (replaced ${when})`, async ({ page }) => {
      await loadPage(page, menu(name), [name]);
      const trigger = page.locator(`hp-${name}-trigger`);
      await trigger.press(openKey);
      await expect(page.locator(`hp-${name}-item`)).toBeFocused();
      await replaceTrigger(page, `hp-${name}-trigger`, when);
      await page.keyboard.press(closeKey);
      await expect(page.locator(`hp-${name}-content`)).toHaveAttribute("data-state", "closed");
      await expect(trigger).toHaveText("New");
      await expect(trigger).toBeFocused();
    });
  }
}

test("menubar: a trigger that moves to an earlier menu is the one of that menu", async ({
  page,
}) => {
  const menus = menubarMenu("one", "") + menubarMenu("two");
  await loadPage(page, `<hp-menubar>${menus}</hp-menubar>`, ["menubar"]);
  const trigger = page.locator("hp-menubar-trigger");
  await expect(trigger).toHaveAttribute("aria-controls", "two-panel");
  // In one call, so that it leaves and arrives at the same time.
  await trigger.evaluate((trigger) => document.querySelector("hp-menubar-menu")!.prepend(trigger));
  await expect(trigger).toHaveAttribute("aria-controls", "one-panel");
  await expect(page.locator("#two-panel")).not.toHaveAttribute("aria-labelledby");
  await trigger.press("ArrowDown");
  await expect(page.getByText("one A")).toBeFocused();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
});

test("menubar: the item in use stays highlighted when the trigger is replaced", async ({
  page,
}) => {
  await loadPage(page, `<hp-menubar>${menubarMenu("one")}</hp-menubar>`, ["menubar"]);
  await page.locator("hp-menubar-trigger").press("ArrowDown");
  await expect(page.getByText("one A")).toBeFocused();
  await replaceTrigger(page, "hp-menubar-trigger", "now");
  await expect(page.getByText("one A")).toHaveAttribute("data-highlighted");
  await page.keyboard.press("ArrowDown");
  await expect(page.getByText("one B")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.locator("hp-menubar-trigger")).toBeFocused();
});

test("menubar: it works in the same task in which the page inserts it", async ({ page }) => {
  await loadPage(page, "<main></main>", ["menubar"]);
  const state = await page.evaluate(
    (markup) => {
      const template = document.createElement("template");
      template.innerHTML = markup;
      document.querySelector("main")!.append(template.content);
      document.querySelector<HTMLElement>("hp-menubar-trigger")!.click();
      return document.getElementById("one-panel")!.dataset.state;
    },
    `<hp-menubar>${menubarMenu("one")}</hp-menubar>`,
  );
  expect(state).toBe("open");
});
