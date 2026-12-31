import { join, resolve } from "node:path";
import type { Page } from "@playwright/test";

export const PACKAGES = resolve(import.meta.dirname, "../../../packages/vanilla");

/**
 * Shows `markup` in a page that loads the built `packages` as a site does with `<script>`
 * tags. Each UMD bundle contains its own copy of `utils`, so a page with two packages also
 * has two copies.
 */
export async function loadPage(page: Page, markup: string, packages: string[]) {
  await page.setContent(`<!doctype html><html lang="en"><body>${markup}</body></html>`);
  await page.addStyleTag({ path: join(PACKAGES, "utils/src/base.css") });
  for (const name of packages) {
    await page.addScriptTag({ path: join(PACKAGES, name, "dist/index.umd.cjs") });
  }
}
