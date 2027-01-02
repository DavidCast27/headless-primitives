import { expect, test, type Page, type PlaywrightWorkerOptions } from "@playwright/test";
import { failuresByBrowser } from "../known-failures-by-browser.js";
import { partsFailures } from "../known-failures-parts.js";
import { knownFailures } from "../known-failures.js";
import type { LayerSubject } from "../subjects/layers.js";

/** Enough for what closes after a delay (300 ms), and short because all of these wait for it. */
const KNOWN_FAILURE_TIMEOUT = 1000;

/** What the rules of one letter run on, which is in one file of `subjects/`. */
type CellSubject = Pick<LayerSubject, "name" | "only" | "skip">;

type BrowserName = PlaywrightWorkerOptions["browserName"];

interface CellArgs {
  page: Page;
  browserName: BrowserName;
  /**
   * Call it when the case is ready, and use the `expect` that it returns for what the rule says.
   * A cell of `known-failures.ts` has to fail after this call: a fault in the preparation is
   * never taken for the known one.
   */
  judge(): typeof expect;
}

/** What fails today on the component `name` in this browser. */
const failuresOf = (browser: BrowserName, name: string): Record<string, string | null> => ({
  ...knownFailures[name],
  ...partsFailures[name],
  ...(browser !== "chromium" && failuresByBrowser[browser][name]),
});

/**
 * The checks of one group of rules, named with a letter, on `subjects`. Each cell is a rule on a
 * component, and can have several ways. In `known-failures.ts`, "S6" is every way of the rule and
 * "S6 Tab" is one of them.
 */
export function ruleGroup<Subject extends CellSubject>(letter: string, subjects: Subject[]) {
  const rules = new Set<string>();
  const cells = new Set<string>();

  return {
    /** The subjects that `rule` says something about. */
    layersOf(rule: string) {
      rules.add(rule);
      return subjects.filter(({ name, only, skip }) => {
        if (only && !only[letter]) {
          throw new Error(`Say in "only" which rules ${letter} run on "${name}"`);
        }
        return !skip[rule] && (!only || only[letter]!.includes(rule));
      });
    },

    /** The arguments of `test()`, which the spec calls so that a report points to the rule. */
    cell(
      { name }: Subject,
      rule: string,
      way: string,
      title: string,
      body: (args: CellArgs) => Promise<void>,
    ) {
      const id = way ? `${rule} ${way}` : rule;
      cells.add(`${name}: ${rule}`).add(`${name}: ${id}`);

      const run = async ({ page, browserName }: Pick<CellArgs, "page" | "browserName">) => {
        const failures = failuresOf(browserName, name);
        // `null` says that it works in this browser, so it wins over a line for the whole rule.
        const known = failures[id] === undefined ? failures[rule] : failures[id];
        let isJudged = false;
        await body({
          page,
          browserName,
          judge() {
            isJudged = true;
            if (!known) return expect;
            test.fail(true, known);
            return expect.configure({ timeout: KNOWN_FAILURE_TIMEOUT });
          },
        });
        if (!isJudged) throw new Error("The test never called judge()");
      };
      return [`${name}: ${id}: ${title}`, run] as const;
    },

    /** Call it after the last cell: a line of a list that matches nothing would stay forever. */
    checkLists() {
      const unknown = (lists: [name: string, list: object][], known: Set<string>) =>
        lists.flatMap(([name, list]) =>
          Object.keys(list).filter((id) => id.startsWith(letter) && !known.has(name + id)),
        );

      test(`the lists of rules ${letter} name only what exists`, () => {
        const failures = [
          knownFailures,
          partsFailures,
          ...Object.values(failuresByBrowser),
        ].flatMap((lists) =>
          Object.entries(lists).map(([name, list]) => [`${name}: `, list] as [string, object]),
        );
        const skips = subjects.map(({ skip }) => ["", skip] as [string, object]);
        expect(unknown(failures, cells), "known-failures*.ts").toEqual([]);
        expect(unknown(skips, rules), "skip, in the file of the subjects").toEqual([]);
        const only = subjects.flatMap((subject) => subject.only?.[letter] ?? []);
        expect(
          only.filter((rule) => !rules.has(rule)),
          "only, in the same file",
        ).toEqual([]);
      });
    },
  };
}
