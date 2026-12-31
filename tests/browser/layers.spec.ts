import { expect, test } from "@playwright/test";
import { loadPage } from "./lib/page.js";

const DIALOG = `
  <hp-dialog>
    <hp-dialog-trigger><button>Open</button></hp-dialog-trigger>
    <hp-dialog-backdrop></hp-dialog-backdrop>
    <hp-dialog-content>
      <h2>Title</h2>
      <button>Accept</button>
    </hp-dialog-content>
  </hp-dialog>`;

test("dialog: Escape closes it", async ({ page }) => {
  await loadPage(page, DIALOG, ["dialog"]);
  const content = page.locator("hp-dialog-content");
  await expect(content).toBeHidden();

  await page.locator("hp-dialog-trigger button").click();
  await expect(content).toBeVisible();
  // The dialog moves the focus. The key goes where the focus is, not to a chosen element.
  await expect(page.getByRole("button", { name: "Accept" })).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(content).toHaveAttribute("data-state", "closed");
  await expect(content).toBeHidden();
});
