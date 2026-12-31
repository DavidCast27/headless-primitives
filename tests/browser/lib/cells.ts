import { expect, test, type Page } from "@playwright/test";
import { knownFailures } from "../known-failures.js";
import { layers, layerVariants, type LayerSubject } from "../subjects/layers.js";

/** Enough for what closes after a delay (300 ms), and short because all of these wait for it. */
const KNOWN_FAILURE_TIMEOUT = 1000;

const allLayers = [...layers, ...layerVariants];

interface CellArgs {
  page: Page;
  /**
   * Call it when the case is ready, and use the `expect` that it returns for what the rule says.
   * A cell of `known-failures.ts` has to fail after this call: a fault in the preparation is
   * never taken for the known one.
   */
  judge(): typeof expect;
}

/**
 * The checks of one group of rules, named with a letter. Each cell is a rule on a component, and
 * can have several ways. In `known-failures.ts`, "S6" is every way of the rule and "S6 Tab" is
 * one of them.
 */
export function ruleGroup(letter: string) {
  const rules = new Set<string>();
  const cells = new Set<string>();

  return {
    /** The layers that `rule` says something about. */
    layersOf(rule: string) {
      rules.add(rule);
      return allLayers.filter(({ name, only, skip }) => {
        if (only && !only[letter]) {
          throw new Error(`Say in "only" which rules ${letter} run on "${name}"`);
        }
        return !skip[rule] && (!only || only[letter]!.includes(rule));
      });
    },

    /** The arguments of `test()`, which the spec calls so that a report points to the rule. */
    cell(
      { name }: LayerSubject,
      rule: string,
      way: string,
      title: string,
      body: (args: CellArgs) => Promise<void>,
    ) {
      const id = way ? `${rule} ${way}` : rule;
      cells.add(`${name}: ${rule}`).add(`${name}: ${id}`);
      const known = knownFailures[name]?.[id] ?? knownFailures[name]?.[rule];

      const run = async ({ page }: { page: Page }) => {
        let isJudged = false;
        await body({
          page,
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
        const failures = Object.entries(knownFailures).map(
          ([name, list]) => [`${name}: `, list] as [string, object],
        );
        const skips = allLayers.map(({ skip }) => ["", skip] as [string, object]);
        expect(unknown(failures, cells), "known-failures.ts").toEqual([]);
        expect(unknown(skips, rules), "skip, in subjects/layers.ts").toEqual([]);
        const only = allLayers.flatMap((subject) => subject.only?.[letter] ?? []);
        expect(
          only.filter((rule) => !rules.has(rule)),
          "only, in the same file",
        ).toEqual([]);
      });
    },
  };
}
