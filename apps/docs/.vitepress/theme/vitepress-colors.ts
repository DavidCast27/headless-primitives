// The VitePress colours of a theme made of --hp-* tokens: hp-docs-bridge.css, read backwards.

const BRIDGED_COLOR = /(--hp-[\w-]+):\s*var\((--vp-c-[\w-]+)\)/g;

/**
 * Returns a CSS rule with a `--vp-c-*` variable for each colour that `bridgeCss` takes from
 * VitePress. When several tokens take the same one, the first in the file gives its value.
 *
 * `valueOf` returns the value for a token and its VitePress variable. The rule applies to one
 * mode only, because light values would also be used in dark mode under a plain `:root`.
 */
export function vitepressColors(
  bridgeCss: string,
  dark: boolean,
  valueOf: (token: string, variable: string) => string,
): string {
  const colors = new Map<string, string>();
  for (const [, token, variable] of bridgeCss.matchAll(BRIDGED_COLOR)) {
    if (!colors.has(variable)) colors.set(variable, valueOf(token, variable).trim());
  }

  // No token holds these two. VitePress fills buttons that have white text with brand-3, and an
  // accent that can be read on a dark page is too light for that.
  const accent = "var(--vp-c-brand-1)";
  colors.set("--vp-c-brand-3", dark ? `color-mix(in srgb, ${accent} 65%, black)` : accent);
  colors.set("--vp-c-brand-soft", `color-mix(in srgb, ${accent} ${dark ? 16 : 14}%, transparent)`);

  const lines = [...colors]
    .filter(([, value]) => value !== "")
    .map(([variable, value]) => `  ${variable}: ${value};`);
  return `${dark ? ".dark" : ":root:not(.dark)"} {\n${lines.join("\n")}\n}`;
}
