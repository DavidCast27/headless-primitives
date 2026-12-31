import { defineConfig } from "@playwright/test";

const isCI = Boolean(process.env.CI);

export default defineConfig({
  fullyParallel: true,
  forbidOnly: isCI,
  // A test that passes only the second time shows a race in a component: it has to fail.
  retries: 0,
  reporter: isCI ? [["github"], ["list"], ["html", { open: "never" }]] : "list",
  use: { trace: "retain-on-failure" },
  projects: [
    {
      name: "chromium",
      use: {
        browserName: "chromium",
        // The path of an installed Chromium, to run the tests without a download.
        launchOptions: { executablePath: process.env.HP_CHROMIUM || undefined },
      },
    },
  ],
});
