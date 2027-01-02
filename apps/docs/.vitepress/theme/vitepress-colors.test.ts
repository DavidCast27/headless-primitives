// Run with `pnpm --filter @headless-primitives/docs test`. It needs no build.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { vitepressColors } from "./vitepress-colors.ts";

const bridge = readFileSync(join(import.meta.dirname, "hp-docs-bridge.css"), "utf8");

/** Gives each variable the name of the token that it takes its value from. */
const tokenName = (token: string) => `<${token}>`;

/** The declarations of the only rule in `css`, by name. */
function declarations(css: string): Record<string, string> {
  return Object.fromEntries(
    [...css.matchAll(/^ {2}(--[\w-]+): (.+);$/gm)].map(([, name, value]) => [name, value]),
  );
}

test("takes every colour from the token that the bridge fills with it", () => {
  const {
    "--vp-c-brand-3": _solid,
    "--vp-c-brand-soft": _soft,
    ...mapped
  } = declarations(vitepressColors(bridge, false, tokenName));
  assert.deepEqual(mapped, {
    "--vp-c-brand-1": "<--hp-accent>",
    "--vp-c-brand-2": "<--hp-accent-hover>",
    "--vp-c-bg": "<--hp-bg>",
    "--vp-c-bg-elv": "<--hp-surface>",
    "--vp-c-bg-soft": "<--hp-bg-subtle>",
    "--vp-c-divider": "<--hp-border>",
    "--vp-c-border": "<--hp-border-strong>",
    "--vp-c-text-1": "<--hp-text>",
    "--vp-c-text-2": "<--hp-text-secondary>",
    "--vp-c-text-3": "<--hp-text-disabled>",
  });
});

test("follows a change in the bridge", () => {
  const css = vitepressColors(":root { --hp-new: var(--vp-c-new); }", false, tokenName);
  assert.equal(declarations(css)["--vp-c-new"], "<--hp-new>");
});

test("passes the variable too, for a token that was not edited", () => {
  const css = vitepressColors(bridge, false, (_token, variable) => `page ${variable}`);
  assert.equal(declarations(css)["--vp-c-bg-soft"], "page --vp-c-bg-soft");
});

test("applies to the mode of the page only", () => {
  assert.match(vitepressColors(bridge, false, tokenName), /^:root:not\(\.dark\) \{\n[^{}]+\n\}$/);
  assert.match(vitepressColors(bridge, true, tokenName), /^\.dark \{\n[^{}]+\n\}$/);
});

test("derives the two brand colours that have no token from the accent", () => {
  const light = declarations(vitepressColors(bridge, false, tokenName));
  assert.equal(light["--vp-c-brand-3"], "var(--vp-c-brand-1)");
  assert.equal(
    light["--vp-c-brand-soft"],
    "color-mix(in srgb, var(--vp-c-brand-1) 14%, transparent)",
  );

  const dark = declarations(vitepressColors(bridge, true, tokenName));
  assert.equal(dark["--vp-c-brand-3"], "color-mix(in srgb, var(--vp-c-brand-1) 65%, black)");
  assert.equal(
    dark["--vp-c-brand-soft"],
    "color-mix(in srgb, var(--vp-c-brand-1) 16%, transparent)",
  );
});

test("leaves out a colour that has no value", () => {
  const css = vitepressColors(bridge, false, (token) => (token === "--hp-bg" ? " " : "red"));
  assert.ok(!("--vp-c-bg" in declarations(css)));
  assert.equal(declarations(css)["--vp-c-bg-elv"], "red");
});
