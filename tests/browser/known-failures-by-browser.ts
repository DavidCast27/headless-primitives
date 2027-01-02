/**
 * The browsers that no pull request runs. What fails in Chromium fails in them too, so they start
 * from `known-failures.ts`, and only what is different is here: a cell with its issue or a few
 * words fails only there, and a cell with `null` fails in Chromium and works there.
 */
export const failuresByBrowser: Record<
  "firefox" | "webkit",
  Record<string, Record<string, string | null>>
> = {
  firefox: {
    "dropdown-menu": {
      // `focus()` scrolls there only to an item that is out of view, and leaves one that is cut.
      "P7 in the page": "the keyboard leaves an item half in view",
    },
  },

  // On macOS, where it behaves as Safari.
  webkit: {},
};
