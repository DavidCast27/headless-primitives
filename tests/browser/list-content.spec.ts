/**
 * The focus is on a control inside an item, and the page disables that item: the user goes on with
 * the control. The rules of `navigation.spec.ts` are about the focus on the item itself.
 */
import { expect, test, type Page } from "@playwright/test";
import { pressTab } from "./lib/layer.js";
import { loadPage } from "./lib/page.js";

/** Safari needs it for `Tab` to focus a button. */
const button = (id: string) => `<button id="${id}" tabindex="0">${id}</button>`;
const FRAME = `<iframe id="frame" title="Notes" srcdoc="<textarea></textarea>"></iframe>`;
const CHECKBOX = `<input id="check" type="checkbox" aria-label="Use it" checked tabindex="0">`;

/** Each list has the items a, b and c, and the checkbox in the first one. */
const LISTS = [
  {
    name: "accordion",
    item: (id: string, inner: string) => `
      <hp-accordion-item id="${id}-item">
        <hp-accordion-trigger id="${id}">${id} ${inner}</hp-accordion-trigger>
        <hp-accordion-content>Content</hp-accordion-content>
      </hp-accordion-item>`,
    markup: (items: string) => `<hp-accordion>${items}</hp-accordion>`,
    disabled: "#a-item",
    pressed: "",
  },
  {
    name: "tabs",
    item: (id: string, inner: string) => `<hp-tab id="${id}" value="${id}">${id} ${inner}</hp-tab>`,
    markup: (items: string) =>
      `<hp-tabs value="a"><hp-tab-list aria-label="Files">${items}</hp-tab-list></hp-tabs>`,
    disabled: "#a",
    // A disabled tab keeps its tabindex, and the browser focuses it.
    pressed: "a",
  },
];

/** Waits for what the components and the browser do in the frame after a change. */
const settle = (page: Page) =>
  page.evaluate(async () => {
    for (let frame = 0; frame < 4; frame++) await new Promise(requestAnimationFrame);
  });

const focused = (page: Page) => page.evaluate(() => document.activeElement!.id);

for (const { name, item, markup, disabled, pressed } of LISTS) {
  test.describe(`${name}: a checkbox in an item that enables it`, () => {
    test.beforeEach(async ({ page }) => {
      const items = item("a", CHECKBOX) + item("b", "") + item("c", "");
      await loadPage(page, button("before") + markup(items) + button("after") + FRAME, [name]);
      await page.locator("#check").evaluate((check: HTMLInputElement, selector) => {
        // Its keys and its clicks are not for the item.
        for (const type of ["click", "keydown"]) {
          check.addEventListener(type, (event) => event.stopPropagation());
        }
        check.addEventListener("change", () => {
          document.querySelector(selector)!.toggleAttribute("disabled", !check.checked);
        });
        check.focus();
      }, disabled);
      await settle(page);
      expect(await focused(page)).toBe("check");
    });

    test("keeps the focus, so that the next press undoes the first one", async ({ page }) => {
      const check = page.locator("#check");
      for (const isOn of [false, true, false]) {
        await page.keyboard.press("Space");
        await settle(page);
        expect(await focused(page)).toBe("check");
        await expect(check).toBeChecked({ checked: isOn });
        const ariaDisabled = await page.locator("#a").getAttribute("aria-disabled");
        expect(ariaDisabled === "true").toBe(!isOn);
      }
    });

    test("leaves it to Tab, and the list can be entered again", async ({ page }) => {
      await page.keyboard.press("Space");
      await settle(page);
      await pressTab(page);
      expect(await focused(page)).toBe("b");
      await pressTab(page, "Shift+Tab");
      expect(await focused(page)).toBe("check");
    });

    test("does not give it to the next item when the user presses the text", async ({ page }) => {
      await page.keyboard.press("Space");
      await settle(page);
      const { x, y } = await page.locator("#a").evaluate((header) => {
        const range = document.createRange();
        range.selectNodeContents(document.evaluate("text()", header).iterateNext()!);
        const box = range.getBoundingClientRect();
        return { x: box.x + 2, y: box.y + box.height / 2 };
      });
      await page.mouse.click(x, y);
      await settle(page);
      expect(await focused(page)).toBe(pressed);
    });

    for (const isRemoved of [false, true]) {
      const when = isRemoved ? ", also if the page then removes the item" : "";
      test(`does not take it from a frame that the user presses${when}`, async ({ page }) => {
        await page.keyboard.press("Space");
        await settle(page);
        if (isRemoved) {
          await page.locator(disabled).evaluate((element) => {
            document.querySelector("#check")!.addEventListener("blur", () => element.remove());
          });
        }
        const field = page.frameLocator("#frame").locator("textarea");
        await field.click();
        await settle(page);
        expect(await focused(page)).toBe("frame");
        await page.keyboard.type("hi");
        await expect(field).toHaveValue("hi");
      });
    }

    test("gives it to the next item when its item is removed", async ({ page }) => {
      await page.keyboard.press("Space");
      await settle(page);
      await page.locator(disabled).evaluate((element) => element.remove());
      await settle(page);
      expect(await focused(page)).toBe("b");
    });
  });
}
