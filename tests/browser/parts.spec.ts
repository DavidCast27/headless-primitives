/** The rules that a component keeps when its parts come late, move, are copied or are nested. */
import { expect, test } from "@playwright/test";
import { ruleGroup } from "./lib/cells.js";
import { EMPTY } from "./lib/layer.js";
import {
  controlOf,
  copy,
  forgetEvents,
  insertLate,
  move,
  nextFrames,
  PartsOnPage,
  removeAndAdd,
  repeatedIds,
  replacePart,
  showParts,
  type Picture,
} from "./lib/parts.js";
import { notLayers } from "./subjects/layers.js";
import { parts } from "./subjects/parts.js";

const { layersOf: subjectsOf, cell, checkLists } = ruleGroup("M", parts);

/** A component does most of it at once. */
const intervals = [20, 50, 100, 250];

/** Checks that it looks as the control after `step`, or as at first with 0. */
async function checkLooks(
  check: typeof expect,
  component: PartsOnPage,
  control: Picture[],
  step: number,
  message: string,
) {
  const looks = async () => (await component.picture()).parts;
  await check.poll(looks, { message, intervals }).toEqual(control[step]!.parts);
}

/**
 * Checks that nothing was sent since the last `forgetEvents()`. Only `hp-item-open` can be: it is
 * how an item tells its accordion that it is open, also when it arrives.
 */
async function checkNoEvents(check: typeof expect, component: PartsOnPage) {
  const { events } = await component.finalPicture();
  const others = events.filter((event) => !event.startsWith("hp-item-open "));
  check(others, "events that no user caused").toEqual([]);
}

/** Uses it as its user does, and checks that each step does the same as in the control. */
async function use(
  check: typeof expect,
  component: PartsOnPage,
  control: Picture[],
  { from = 1, to = control.length - 1, name = "it" } = {},
) {
  for (let step = from; step <= to; step++) {
    await forgetEvents(component.page);
    await component.act(step);
    await check
      .poll(() => component.picture(), { message: `${name}, after step ${step}`, intervals })
      .toEqual(control[step]);
  }
  // An event that comes twice can come a moment later. Here it is seen only if it comes within two
  // frames of the last step, and not after a timer.
  await nextFrames(component.page);
  check(await component.picture(), `${name}, a moment after step ${to}`).toEqual(control[to]);
}

// M1: the root connects empty and gets its parts later.
for (const subject of subjectsOf("M1")) {
  for (const way of ["together", "one by one"] as const) {
    test(
      ...cell(subject, "M1", way, "it works with late parts", async ({ page, judge }) => {
        const control = await controlOf(page, subject);
        const component = await showParts(page, subject, { isEmpty: true });
        await insertLate(page, subject, way);
        const check = judge();
        await checkLooks(check, component, control, 0, "before it is used");
        await use(check, component, control);
      }),
    );
  }
}

// M2: a part that replaces another works.
for (const subject of subjectsOf("M2")) {
  for (const name of ["trigger", "content"]) {
    if (!subject.markup.includes(` @${name}`)) continue;
    test(
      ...cell(subject, "M2", name, `a new ${name} works`, async ({ page, judge }) => {
        const control = await controlOf(page, subject);
        const component = await showParts(page, subject);
        await replacePart(page, subject, name);
        const check = judge();
        await checkLooks(check, component, control, 0, "before it is used");
        await use(check, component, control);
      }),
    );
  }
}

// M3: moved to another place of the page, it keeps its state and answers.
for (const subject of subjectsOf("M3")) {
  test(
    ...cell(subject, "M3", "at rest", "it works after a move", async ({ page, judge }) => {
      const control = await controlOf(page, subject);
      const component = await showParts(page, subject);
      await forgetEvents(page);
      await move(page, "#stage", "#destination");
      const check = judge();
      await checkLooks(check, component, control, 0, "after the move");
      await checkNoEvents(check, component);
      await use(check, component, control);
    }),
  );

  test(
    ...cell(subject, "M3", "in use", "it is the same after a move", async ({ page, judge }) => {
      const control = await controlOf(page, subject);
      const component = await showParts(page, subject);
      await use(expect, component, control, { to: 1 });
      await forgetEvents(page);
      await move(page, "#stage", "#destination");
      if (subject.isClosedByMove) {
        // Chromium sends the events of the pointer again by itself, and that opens it.
        await page.mouse.move(...EMPTY);
        await component.act(1);
      }
      const check = judge();
      const step = subject.isResetByMove ? 0 : 1;
      await checkLooks(check, component, control, step, "after the move");
      // Firefox can say that a still pointer left and came back, and then the events are of its user.
      if (!subject.isOpenedByPointer) await checkNoEvents(check, component);
      await use(check, component, control, { from: 2 });
      await use(check, component, control, { to: 1 });
    }),
  );
}

// M4: a copy works and has ids of its own. The original does not notice.
for (const subject of subjectsOf("M4")) {
  test(
    ...cell(subject, "M4", "at rest", "a copy works", async ({ page, judge }) => {
      const control = await controlOf(page, subject);
      const original = await showParts(page, subject);
      const other = await copy(original);
      const check = judge();
      await checkLooks(check, other, control, 0, "the copy");
      await check.poll(() => repeatedIds(page), { intervals }).toEqual([]);
      await use(check, other, control, { name: "the copy" });
      await use(check, original, control, { name: "the original" });
    }),
  );

  test(
    ...cell(subject, "M4", "in use", "a copy works", async ({ page, judge }) => {
      const control = await controlOf(page, subject);
      const original = await showParts(page, subject);
      await use(expect, original, control, { to: 1 });
      const other = await copy(original);
      const check = judge();
      // One that does not say it in its attributes starts as after the last step.
      const from = subject.isCopiedInUse ? 2 : 1;
      await checkLooks(check, other, control, from - 1 || control.length - 1, "the copy");
      await check.poll(() => repeatedIds(page), { intervals }).toEqual([]);
      // Only one layer is open at a time: to use the copy closes the original.
      const closesOriginal = subject.isCopiedInUse && !(subject.package in notLayers);
      if (!closesOriginal) {
        await checkLooks(check, original, control, 1, "the original");
        await use(check, original, control, { from: 2, name: "the original" });
      }
      await use(check, other, control, { from, name: "the copy" });
      if (closesOriginal) await use(check, original, control, { name: "the original" });
    }),
  );

  test(
    ...cell(subject, "M4", "with ids", "a copy keeps the author's", async ({ page, judge }) => {
      const original = await showParts(page, subject, { hasIds: true });
      const other = await copy(original);
      await nextFrames(page);
      const check = judge();
      check(await original.changedIds(), "the original").toEqual([]);
      check(await other.changedIds(), "the copy").toEqual([]);
    }),
  );
}

// M5: what a component makes inside of it is there once. A move keeps its value, and a copy has
// the one that its attributes say.
for (const subject of subjectsOf("M5")) {
  const namesOf = ({ parts }: Picture) => parts.map((line) => line.split(": ")[0]);

  test(
    ...cell(subject, "M5", "moved", "it makes nothing twice", async ({ page, judge }) => {
      const control = await controlOf(page, subject);
      const component = await showParts(page, subject);
      await use(expect, component, control, { to: 1 });
      const value = await component.value();
      await move(page, "#stage", "#destination");
      await nextFrames(page);
      await move(page, "#destination", "#stage");
      const check = judge();
      check(namesOf(await component.finalPicture())).toEqual(namesOf(control[1]!));
      check(await component.value(), "its value").toEqual(value);
    }),
  );

  test(
    ...cell(subject, "M5", "copied", "it makes nothing twice", async ({ page, judge }) => {
      const control = await controlOf(page, subject);
      const original = await showParts(page, subject);
      const first = await original.value();
      await use(expect, original, control, { to: 1 });
      const other = await copy(original);
      const check = judge();
      check(namesOf(await other.finalPicture())).toEqual(namesOf(control[1]!));
      const value = subject.isCopiedInUse ? await original.value() : first;
      check(await other.value(), "its value").toEqual(value);
    }),
  );
}

// M6: with one of the same kind inside, each one has its own parts.
for (const subject of subjectsOf("M6")) {
  for (const way of ["after the trigger", "before the trigger"]) {
    const isSlotFirst = way === "before the trigger";
    if (subject.isTriggerLast && !isSlotFirst) continue;
    test(
      ...cell(subject, "M6", way, "two nested ones work", async ({ page, judge }) => {
        const control = await controlOf(page, subject);
        const outer = await showParts(page, subject, { nested: true, isSlotFirst });
        const inner = new PartsOnPage(page, subject, "#stage", "inner");
        const check = judge();
        await checkLooks(check, outer, control, 0, "the outer one, before it is used");
        await use(check, outer, control, { to: 1, name: "the outer one" });
        await checkLooks(check, inner, control, 0, "the inner one, before it is used");
        await use(check, inner, control, { name: "the inner one" });
        // Where it was after the first step
        if (subject.isInnerInItem) await outer.part("trigger").focus();
        await checkLooks(check, outer, control, 1, "the outer one, after the inner one is used");
        await use(check, outer, control, { from: 2, name: "the outer one" });
      }),
    );
  }
}

// M7: removed and added again, each action has one effect.
for (const subject of subjectsOf("M7")) {
  test(
    ...cell(subject, "M7", "", "it works as before it was removed", async ({ page, judge }) => {
      const control = await controlOf(page, subject);
      const component = await showParts(page, subject);
      await use(expect, component, control);
      await forgetEvents(page);
      await removeAndAdd(component);
      await removeAndAdd(component);
      const check = judge();
      await checkLooks(check, component, control, control.length - 1, "after it is added again");
      await checkNoEvents(check, component);
      await use(check, component, control);
    }),
  );
}

checkLists();
