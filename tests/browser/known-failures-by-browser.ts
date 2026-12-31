/**
 * The browsers that no pull request runs. What fails in Chromium fails in them too, so they start
 * from `known-failures.ts`, and only what is different is here: a cell with its issue or a few
 * words fails only there, and a cell with `null` fails in Chromium and works there.
 */
export const failuresByBrowser: Record<
  "firefox" | "webkit",
  Record<string, Record<string, string | null>>
> = {
  firefox: {},

  // On macOS, where it behaves as Safari.
  webkit: {
    "dropdown-menu": {
      "S6 Shift+Tab": "it ignores Tab with Option, which Safari needs to stop at everything",
    },
    menubar: {
      "S6 Shift+Tab": "it ignores Tab with Option, which Safari needs to stop at everything",
    },
    "hover-card": {
      S2: "#272",
    },
    tooltip: {
      S2: "#272",
    },
  },
};
