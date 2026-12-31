import { defineConfig } from "@playwright/test";

const isCI = Boolean(process.env.CI);

export default defineConfig({
  fullyParallel: true,
  forbidOnly: isCI,
  // Most of the time of a test is a wait, so one for each core does not overload the machine.
  // The default is half of them.
  workers: isCI ? "100%" : undefined,
  // A test that passes only the second time shows a race in a component: it has to fail.
  retries: 0,
  reporter: isCI ? [["github"], ["list"], ["html", { open: "never" }]] : "list",
  use: { trace: "retain-on-failure" },
  projects: [
    {
      name: "chromium",
      use: {
        browserName: "chromium",
        // The whole browser, and not the reduced one that Playwright uses without a window: there
        // a page never loses the focus of its window.
        channel: "chromium",
        // The path of an installed Chromium, to run the tests without a download.
        launchOptions: { executablePath: process.env.HP_CHROMIUM || undefined },
      },
    },
    // `pnpm test:browser` leaves these two out. They run in a workflow of their own.
    { name: "firefox", use: { browserName: "firefox" } },
    { name: "webkit", use: { browserName: "webkit" } },
  ],
});
