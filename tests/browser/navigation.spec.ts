/** The rules that the keyboard of every list keeps, whatever its items are. */
import { expect, test } from "@playwright/test";
import { ruleGroup } from "./lib/cells.js";
import { compose, pressInComposition } from "./lib/composition.js";
import { pressTab } from "./lib/layer.js";
import { ListOnPage, showList, showLists, tabStops } from "./lib/list.js";
import { KEYS, lists, type ItemKey, type ListScene, type ListSubject } from "./subjects/lists.js";

const { layersOf: listsOf, cell, checkLists } = ruleGroup("K", lists);

const ARROWS = {
  horizontal: { next: "ArrowRight", previous: "ArrowLeft" },
  vertical: { next: "ArrowDown", previous: "ArrowUp" },
};
const arrowsOf = ({ expects }: ListSubject) => ARROWS[expects.direction];
const otherArrowsOf = ({ expects }: ListSubject) =>
  ARROWS[expects.direction === "horizontal" ? "vertical" : "horizontal"];

const times = (count: number, key: string) => Array.from({ length: count }, () => key);

interface Reach {
  /** The items that the keys can reach. */
  usable?: readonly ItemKey[];
  wraps: boolean;
}

const nextOf = (from: string, { usable = KEYS, wraps }: Reach) =>
  usable.find((key) => key > from) ?? (wraps ? usable[0]! : usable.at(-1)!);

const previousOf = (from: string, { usable = KEYS, wraps }: Reach) =>
  usable.findLast((key) => key < from) ?? (wraps ? usable.at(-1)! : usable[0]!);

/** What makes an item one that no key reaches, in a list that may stop at a disabled one. */
const unusable = ({ expects, skip }: ListSubject) =>
  expects.reachesDisabled || skip.K1 ? "hidden" : "disabled";

// K1: a disabled item does not stop the keys.
for (const subject of listsOf("K1")) {
  const { reachesDisabled } = subject.expects;
  const title = reachesDisabled
    ? "the arrows stop at a disabled item, and go on from it"
    : "the arrows skip a disabled item";
  const { next, previous } = arrowsOf(subject);

  test(
    ...cell(subject, "K1", "disabled", title, async ({ page, judge }) => {
      const list = await showList(page, subject, { attributes: { b: "disabled" } });
      await list.enter();
      const places = reachesDisabled ? ["b", "c", "b"] : ["c", "d", "c"];
      judge()(await list.walk([next, next, previous])).toEqual(places);
    }),
  );

  if (!subject.canLock) continue;
  const lockedTitle = "they stop at the one whose panel the user cannot close";
  test(
    ...cell(subject, "K1", "locked", lockedTitle, async ({ page, judge }) => {
      const list = await showList(page, subject, { locked: "b" });
      await expect(list.item("b")).toHaveAttribute("aria-disabled", "true");
      await list.enter();
      judge()(await list.walk([next, next])).toEqual(["b", "c"]);
    }),
  );
}

// K2: the same for an item that cannot take the focus for another reason.
for (const subject of listsOf("K2")) {
  const { next, previous } = arrowsOf(subject);
  const invisible = `style="visibility: hidden"`;
  const inert: ListScene = subject.holdsOnlyItems
    ? { attributes: { b: "inert", d: "inert" } }
    : { attributes: { b: "inert" }, inInert: ["d"] };
  for (const [way, scene] of [
    ["not rendered", { attributes: { b: "hidden", d: `style="display: none"` } }],
    ["invisible", { attributes: { b: invisible, d: invisible } }],
    ["inert", inert],
  ] satisfies [string, ListScene][]) {
    const title = "the arrows skip what the user cannot use";
    test(
      ...cell(subject, "K2", way, title, async ({ page, judge }) => {
        const list = await showList(page, subject, scene);
        await list.enter();
        const reach: Reach = { usable: ["a", "c"], wraps: subject.expects.wraps };
        const end = nextOf("c", reach);
        const places = ["c", end, previousOf(end, reach)];
        judge()(await list.walk([next, next, previous])).toEqual(places);
      }),
    );
  }
}

// K3: from right to left, the next item is on the left.
for (const subject of listsOf("K3")) {
  const isHorizontal = subject.expects.direction === "horizontal";
  if (isHorizontal) {
    test(
      ...cell(subject, "K3", "", "the arrows go where they point", async ({ page, judge }) => {
        const list = await showList(page, subject, {}, { dir: "rtl" });
        await list.enter();
        const keys = ["ArrowLeft", "ArrowLeft", "ArrowRight"];
        const places = ["b", "c", "b"];
        // Up and down do not depend on the direction of the text.
        if (subject.expects.otherArrows === "same") {
          keys.push("ArrowDown", "ArrowUp");
          places.push("c", "b");
        }
        judge()(await list.walk(keys)).toEqual(places);
      }),
    );
  }

  if (!subject.opensInside) continue;
  for (const [dir, forward, back] of [
    ["ltr", "ArrowRight", "ArrowLeft"],
    ["rtl", "ArrowLeft", "ArrowRight"],
  ] as const) {
    const way = dir === "ltr" ? "inside, left to right" : "inside, right to left";
    const title = "the arrow of the end opens an item, and the other one comes back";
    test(
      ...cell(subject, "K3", way, title, async ({ page, judge }) => {
        const list = await showList(page, subject, { inside: true }, { dir });
        await list.enter();
        const places = await list.walk([forward]);
        // A tree opens with one press and goes in with the next one.
        if (places.at(-1) === "a") places.push(...(await list.walk([forward])));
        const check = judge();
        check(places.at(-1)).toBe("inside");
        check(await list.walk([back])).toEqual(["a"]);
      }),
    );
  }
}

// K4: what the arrows of the other direction do.
for (const subject of listsOf("K4")) {
  const { otherArrows } = subject.expects;
  const { selects } = subject.expects;
  const title = {
    page: "the arrows of the other direction are for the page",
    same: "the four arrows move",
    used: "the arrows of the other direction do nothing, and the page does not get them",
  }[otherArrows];
  for (const orientation of subject.orientations
    ? (["horizontal", "vertical"] as const)
    : [undefined]) {
    test(
      ...cell(subject, "K4", orientation ?? "", title, async ({ page, judge }) => {
        const turned = orientation === "vertical";
        const own = turned ? otherArrowsOf(subject) : arrowsOf(subject);
        const other = turned ? arrowsOf(subject) : otherArrowsOf(subject);
        const list = await showList(page, subject, { orientation });
        await list.enter();
        const before = await list.chosen();
        const moved = await list.walk([own.next]);
        const used = await list.keysThatItUses([other.next]);
        const afterNext = await list.at();
        used.push(...(await list.keysThatItUses([other.previous])));
        const end = await list.at();
        judge()({ moved, used, afterNext, end, chosen: await list.chosen() }).toEqual({
          moved: ["b"],
          used: otherArrows === "page" ? [] : [other.next, other.previous],
          afterNext: otherArrows === "same" ? "c" : "b",
          end: "b",
          chosen: selects ? ["b"] : before,
        });
      }),
    );
  }
}

// K5: the browser has its own use for an arrow with one of these keys, such as to go back.
for (const subject of listsOf("K5")) {
  const title = "an arrow with Alt, Ctrl or Meta is for the browser";
  test(
    ...cell(subject, "K5", "", title, async ({ page, judge }) => {
      const list = await showList(page, subject);
      await list.enter();
      const { next, previous } = arrowsOf(subject);
      const keys = ["Alt", "Control", "Meta"].flatMap((modifier) => [
        `${modifier}+${next}`,
        `${modifier}+${previous}`,
      ]);
      const used = await list.keysThatItUses(keys);
      judge()({ used, at: await list.at() }).toEqual({ used: [], at: "a" });
    }),
  );
}

// K6: Home and End.
for (const subject of listsOf("K6")) {
  const title = "Home and End go to the first and last item that can be used";
  for (const [way, first, last] of [
    ["every item", "a", "d"],
    ["without the ends", "b", "c"],
  ] as const) {
    test(
      ...cell(subject, "K6", way, title, async ({ page, judge }) => {
        const list = await showList(page, subject);
        await list.enter();
        await list.goTo("b");
        if (first === "b") {
          // Not from the start: some lists cannot be entered then, and that is K8.
          for (const end of ["a", "d"] as const) await list.change(end, unusable(subject));
          expect(await list.at()).toBe("b");
        }
        judge()(await list.walk(["End", "Home"])).toEqual([last, first]);
      }),
    );
  }
}

// K7: a whole turn in each direction, with what it selects on the way.
for (const subject of listsOf("K7")) {
  const { selects } = subject.expects;
  for (const [way, wraps] of [
    ["", subject.expects.wraps],
    ...(subject.canStopAtTheEnds ? ([["with the option off", false]] as const) : []),
  ] as const) {
    const title = `${wraps ? "the end leads to the start" : "it stops at the ends"}, and the arrows ${
      selects ? "select" : "only move"
    }`;
    test(
      ...cell(subject, "K7", way, title, async ({ page, judge }) => {
        const list = await showList(page, subject, { stopsAtTheEnds: !wraps });
        await list.enter();
        const { next, previous } = arrowsOf(subject);
        const before = await list.chosen();
        const visited: { at: string; chosen: string[] }[] = [];
        for (const key of [...times(4, next), ...times(4, previous)]) {
          const [at] = await list.walk([key]);
          visited.push({ at: at!, chosen: await list.chosen() });
        }
        const route = wraps
          ? ["b", "c", "d", "a", "d", "c", "b", "a"]
          : ["b", "c", "d", "d", "c", "b", "a", "a"];
        judge()(visited).toEqual(route.map((at) => ({ at, chosen: selects ? [at] : before })));
      }),
    );
  }
}

/** Checks the stops of each list, where only `usable` can take the focus. */
function checkStops(
  check: typeof expect,
  subject: ListSubject,
  stops: string[],
  usable: Record<string, readonly ItemKey[]>,
) {
  const { tabStops: where } = subject.expects;
  const expected: Record<string, unknown> = {};
  const actual: Record<string, unknown> = {};
  for (const [name, keys] of Object.entries(usable)) {
    const all = stops.filter((id) => id.startsWith(`${name}-`) && id !== `${name}-before`);
    const items = all.map((id) => id.slice(name.length + 1));
    actual[name] = items;
    const isOne = items.length === 1 && keys.includes(items[0] as ItemKey);
    if (where === "one") expected[name] = isOne ? items : `one of ${keys.join(", ")}`;
    else expected[name] = where === "host" ? ["host"] : keys;
  }
  check(actual).toEqual(expected);
}

// K8: `Tab` can always enter the list, and leaves it with the next press.
for (const subject of listsOf("K8")) {
  const title = {
    one: "there is one tab stop, on an item that can be used",
    each: "each item that can be used is a tab stop",
    host: "its only tab stop is the element that keeps the focus",
  }[subject.expects.tabStops];
  const off = unusable(subject);

  test(
    ...cell(subject, "K8", "at the start", title, async ({ page, judge }) => {
      const scenes: Record<string, ListScene> = { plain: {}, first: { attributes: { a: off } } };
      const usable: Record<string, ItemKey[]> = { plain: [...KEYS], first: ["b", "c", "d"] };
      if (subject.canSelect) {
        Object.assign(scenes, {
          selected: { selected: "c" },
          unusable: { selected: "c", attributes: { c: off } },
          missing: { selected: "none" },
        });
        Object.assign(usable, {
          selected: [...KEYS],
          unusable: ["a", "b", "d"],
          missing: [...KEYS],
        });
      }
      await showLists(page, subject, scenes);
      const stops = await tabStops(page);
      checkStops(judge(), subject, stops, usable);
    }),
  );

  if (subject.expects.tabStops === "host") continue;
  test(
    ...cell(subject, "K8", "after a change", title, async ({ page, judge }) => {
      const changes = ["removed", "hidden", "inert", ...(subject.skip.K1 ? [] : ["disabled"])];
      const all = await showLists(
        page,
        subject,
        Object.fromEntries(changes.map((change) => [change, {}])),
      );
      const usable: Record<string, ItemKey[]> = {};
      for (const change of changes) {
        const list = all[change]!;
        await list.enter();
        await list.goTo("c");
        await list.change("c", change as "removed");
        const isReached = change === "disabled" && subject.expects.reachesDisabled;
        usable[change] = isReached ? [...KEYS] : ["a", "b", "d"];
      }
      const stops = await tabStops(page);
      checkStops(judge(), subject, stops, usable);
    }),
  );
}

// K9: the current item stops being one while the user is on it.
for (const subject of listsOf("K9")) {
  const { afterRemoval, wraps, reachesDisabled } = subject.expects;
  /** Where the user goes: to the next item, or to the one before if it was the last one. */
  const placeAfter = (item: ItemKey, usable: readonly ItemKey[]) =>
    ({
      neighbour: usable.find((key) => key > item) ?? usable.at(-1)!,
      start: usable[0]!,
      panel: "on the panel",
    })[afterRemoval];

  for (const [way, item, change] of [
    ["removed", "c", "removed"],
    ["the last one", "d", "removed"],
    ["hidden", "c", "hidden"],
    ["disabled", "c", "disabled"],
  ] as const) {
    const isDisabled = change === "disabled";
    if (isDisabled && subject.skip.K1) continue;
    const title = isDisabled
      ? "the keys go on from the item that is disabled"
      : "the user stays in the list, and the keys go on from there";
    test(
      ...cell(subject, "K9", way, title, async ({ page, judge }) => {
        const list = await showList(page, subject);
        await list.enter();
        await list.goTo(item);
        await list.change(item, change);

        const left = KEYS.filter((key) => key !== item);
        const at = await list.at();
        const check = judge();
        // The user can stay on a disabled item, as on a native control in some browsers.
        const places = isDisabled ? [item, placeAfter(item, left)] : [placeAfter(item, left)];
        check(places, `where the user is: ${at}`).toContain(at);

        const usable = isDisabled && reachesDisabled ? KEYS : left;
        const following = at === "on the panel" ? "a" : nextOf(at, { usable, wraps });
        check(await list.walk([arrowsOf(subject).next]), `after ${at}`).toEqual([following]);
      }),
    );
  }
}

// K10: the user can be on an item that is not the selected one.
for (const subject of listsOf("K10")) {
  const title = "the next item is the one after the current, and not after the selected one";
  test(
    ...cell(subject, "K10", "", title, async ({ page, judge }) => {
      const { selectFromCode } = subject;
      const list = await showList(page, subject, selectFromCode ? {} : { selected: "d" });
      await list.enter();
      await list.goTo("b");
      if (selectFromCode) {
        // The page can select another one meanwhile, for example with the answer of a request.
        const source = String(selectFromCode);
        await list.root.evaluate(
          (root, { source, item }) => {
            new Function(`return ${source}`)()(root, document.getElementById(item));
          },
          { source, item: "list-d" },
        );
      }
      expect(await list.at()).toBe("b");
      expect(await list.chosen()).toEqual(["d"]);
      judge()(await list.walk([arrowsOf(subject).next])).toEqual(["c"]);
    }),
  );
}

// K11: what is inside the list has its own keys.
for (const subject of listsOf("K11")) {
  const { holds, openWith, expects } = subject;
  if (holds.field) {
    test(
      ...cell(subject, "K11", "a field", "a text field in it keeps its keys", async (args) => {
        const { page, judge } = args;
        const inner = `<input id="field" aria-label="Name" value="text">`;
        const list = await showList(page, subject, { inner });
        // The others show it from the start.
        if (openWith) await list.enter();
        const field = page.locator("#field");
        await field.evaluate((input: HTMLInputElement) => {
          input.focus();
          input.setSelectionRange(4, 4);
        });
        await expect(field).toBeFocused();

        // "g" is the first letter of an item.
        const used = await list.keysThatItUses(["g", "ArrowLeft"]);
        const caret = await field.evaluate((input: HTMLInputElement) => input.selectionStart);
        // In a menu, Up and Down go from a field of one line to the items.
        const rest = openWith ? ["Home", "End"] : ["ArrowUp", "ArrowDown", "Home", "End"];
        used.push(...(await list.keysThatItUses(rest)));
        const check = judge();
        check({ used, caret }).toEqual({ used: [], caret: 4 });
        await check(field).toBeFocused();
        await check(field).toHaveValue("textg");
      }),
    );
  }

  if (holds.list) {
    const title = "another list in it moves alone";
    test(
      ...cell(subject, "K11", "a list", title, async ({ page, judge }) => {
        const inner = subject.markup("inner", {});
        const list = await showList(page, subject, { inner });
        const nested = new ListOnPage(page, subject, "inner");
        // Tab can stop at the items around it first.
        await nested.item("a").focus();
        expect(await nested.at()).toBe("a");
        const before = await list.chosen();

        const { next, previous } = arrowsOf(subject);
        const places = await nested.walk([next, previous, previous, "End", "Home"]);
        const beforeFirst = previousOf("a", { wraps: expects.wraps });
        judge()({ places, chosen: await list.chosen() }).toEqual({
          places: ["b", "a", beforeFirst, "d", "a"],
          chosen: before,
        });
      }),
    );
  }
}

// K12: the user types the start of an item.
for (const subject of listsOf("K12")) {
  test(
    ...cell(subject, "K12", "", "typing goes to the item that starts so", async (args) => {
      const { page, judge } = args;
      const list = await showList(page, subject);
      await list.enter();
      // Gamma also starts with the first letter, and comes before.
      await page.keyboard.type("go");
      judge()(await list.at()).toBe("d");
    }),
  );
}

// K13: while the user composes a word, the arrows choose one of the input method.
for (const subject of listsOf("K13")) {
  const title = "the arrows of an input method do not move";
  test(
    ...cell(subject, "K13", "", title, async ({ page, browserName, judge }) => {
      const list = await showList(page, subject);
      await list.enter();
      await compose(list.host, browserName, "a");
      await expect(list.host).toHaveValue("a");
      const before = await list.at();
      expect(KEYS, "an item is still highlighted").toContain(before);

      await pressInComposition(list.host, browserName, "ArrowDown");
      const afterDown = await list.at();
      await pressInComposition(list.host, browserName, "ArrowUp");
      await pressInComposition(list.host, browserName, "ArrowUp");
      judge()([afterDown, await list.at()]).toEqual([before, before]);
    }),
  );
}

// K14: a screen reader reads the item that aria-activedescendant names. K9 has the one that is
// removed or hidden while it is the current one.
for (const subject of listsOf("K14")) {
  const title = "it names an item that the user sees";
  test(
    ...cell(subject, "K14", "the first is hidden", title, async ({ page, judge }) => {
      const list = await showList(page, subject, { attributes: { a: "hidden" } });
      // Not with enter(), which needs a good start.
      await page.locator("#list-before").focus();
      await pressTab(page);
      await expect(list.host).toBeFocused();
      if (subject.openWith) await list.press(subject.openWith);
      await expect(list.item("b")).toBeVisible();
      judge()(await list.at()).toBe("b");
    }),
  );

  if (subject.typingFilters) {
    const typingTitle = "it names one of the items that match the text";
    test(
      ...cell(subject, "K14", "typing", typingTitle, async ({ page, judge }) => {
        const list = await showList(page, subject);
        await list.enter();
        await list.goTo("b");
        await list.press("g");
        await expect(list.item("b")).toBeHidden();
        const at = await list.at();
        judge()(["c", "d"]).toContain(at);
      }),
    );
  }

  if (subject.isAlwaysOpen) continue;
  test(
    ...cell(subject, "K14", "closed", "a closed list names none", async ({ page, judge }) => {
      const list = await showList(page, subject);
      await list.enter();
      await list.goTo("b");
      await list.press("Escape");
      await expect(list.host).toHaveAttribute("aria-expanded", "false");
      await judge()(list.host).not.toHaveAttribute("aria-activedescendant");
    }),
  );
}

checkLists();
