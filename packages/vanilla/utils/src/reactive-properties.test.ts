/// <reference types="vite/client" />
import type { PropertyDeclaration } from "lit";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { connect, withEarlyProperties } from "../test/browser-lifecycle.js";
import { entries, installFakeInternals, removeFakeInternals } from "../test/fake-internals.js";
import { knownFailures } from "../test/known-property-failures.js";
import { declarations, fixtures, KEPT, type Declaration } from "../test/property-fixtures.js";
import { HeadlessElement } from "./index.js";

// Every package of the monorepo is loaded here, so a new component is covered as
// soon as its folder exists.
const defineSpy = vi.spyOn(customElements, "define");
const loaders = import.meta.glob<unknown>("../../*/src/index.ts");
const packages = Object.keys(loaders).filter((path) => !path.includes("/utils/"));
for (const path of packages) await loaders[path]();

type ReactiveElementClass = CustomElementConstructor & {
  elementProperties?: Map<PropertyKey, PropertyDeclaration & { wrapped?: boolean }>;
};
const elements = defineSpy.mock.calls.map(
  ([tag, ctor]) => [tag, ctor as ReactiveElementClass] as const,
);

function declaredProperties(ctor: ReactiveElementClass) {
  return [...(ctor.elementProperties?.keys() ?? [])];
}

/** The public accessors with a setter that Lit does not know about, inherited ones included. */
function plainAccessors(ctor: ReactiveElementClass) {
  const declared = new Set(declaredProperties(ctor));
  const names = new Set<string>();
  for (
    let proto = ctor.prototype;
    proto && proto !== HTMLElement.prototype;
    proto = Object.getPrototypeOf(proto)
  ) {
    for (const [name, { set }] of Object.entries(Object.getOwnPropertyDescriptors(proto))) {
      if (set && !name.startsWith("_") && !declared.has(name)) names.add(name);
    }
  }
  return [...names];
}

describe("reactive properties of every registered element", () => {
  it("loads all the packages", () => {
    const registered = elements.map(([tag]) => tag);
    // One element per kind of declaration, so that an empty list cannot pass.
    expect(registered).toEqual(expect.arrayContaining(["hp-tab", "hp-switch", "hp-select"]));
    expect(packages.length).toBeGreaterThan(30);
    expect(elements.length).toBeGreaterThan(packages.length);
  });

  // A package that another one imports would come from its last build, which can be old. Its
  // elements would then extend the class of the build of utils, and not this one.
  it("loads them from their source", () => {
    const built = elements.filter(([, ctor]) => !(ctor.prototype instanceof HeadlessElement));
    expect(built.map(([tag]) => tag)).toEqual([]);
  });

  it.each(elements)("%s does not shadow its Lit accessors", (tag, ctor) => {
    const element = document.createElement(tag);
    const shadowed = declaredProperties(ctor).filter((name) => Object.hasOwn(element, name));
    expect(shadowed).toEqual([]);
  });

  // Browsers make document.createElement() throw in this case.
  it.each(elements)("%s does not write attributes while it is constructed", (tag) => {
    expect(document.createElement(tag).getAttributeNames()).toEqual([]);
  });

  // Otherwise Lit writes the default value into markup that never set it. Lit marks the
  // accessors written by hand as wrapped; some of them reflect their default on purpose.
  it.each(elements)("%s declares useDefault where it is needed", (tag, ctor) => {
    const element = document.createElement(tag) as unknown as Record<PropertyKey, unknown>;
    const missing = declaredProperties(ctor).filter((name) => {
      const { reflect, useDefault, wrapped } = ctor.elementProperties!.get(name)!;
      return reflect && !useDefault && !wrapped && (element[name] ?? false) !== false;
    });
    expect(missing).toEqual([]);
  });

  // React assigns null or undefined to clear a property.
  it.each(elements)("%s does not write null or undefined as text", async (tag, ctor) => {
    for (const empty of [null, undefined]) {
      for (const name of declaredProperties(ctor)) {
        const before = document.createElement(tag);
        Object.assign(before, { [name]: empty });
        const after = document.createElement(tag);
        document.body.append(before, after);
        await new Promise(requestAnimationFrame);
        Object.assign(after, { [name]: empty });
        await new Promise(requestAnimationFrame);
        expect(before.outerHTML + after.outerHTML).not.toMatch(/null|undefined|NaN/);
        before.remove();
        after.remove();
      }
    }
  });

  it("finds the accessors that are not Lit properties", () => {
    const found = elements.flatMap(([tag, ctor]) =>
      plainAccessors(ctor).map((name) => `${tag}.${name}`),
    );
    // One declared by the element and one that it inherits.
    expect(found).toEqual(expect.arrayContaining(["hp-toggle-group.value", "hp-switch.form"]));
  });

  // An error while React assigns a property unmounts the whole app.
  it.each(elements)("%s accepts null and undefined in its other accessors", async (tag, ctor) => {
    const failures: string[] = [];
    for (const name of plainAccessors(ctor)) {
      for (const empty of [null, undefined]) {
        for (const moment of ["before", "after"]) {
          const element = document.createElement(tag) as HTMLElement & Record<string, unknown>;
          try {
            if (moment === "after") document.body.append(element);
            element[name] = empty;
            void element[name];
            if (moment === "before") document.body.append(element);
            await new Promise(requestAnimationFrame);
            void element[name];
          } catch (error) {
            failures.push(`${name} = ${empty} ${moment} connecting: ${error}`);
          }
          element.remove();
        }
      }
    }
    expect(failures).toEqual([]);
  });
});

type Target = HTMLElement & Record<string, unknown>;

interface Case {
  /** Follows the name of the property in the name of the case. */
  label: string;
  assign: (element: Target) => void;
  /** What the property has to be, or `KEPT`. */
  expected: unknown;
  /** Another right value: it has to look the same whenever it is assigned. */
  isRight?: boolean;
}

const properties = elements.flatMap(([tag, ctor]) =>
  [...declaredProperties(ctor).map(String), ...plainAccessors(ctor)].map((name) => {
    const { attribute } = ctor.elementProperties?.get(name) ?? {};
    return {
      property: `${tag}.${name}`,
      tag,
      name,
      attribute: typeof attribute === "string" ? attribute : name.toLowerCase(),
    };
  }),
);

const MOMENTS = ["on the first render", "after another value"];

const frames = async (count: number) => {
  while (count--) await new Promise(requestAnimationFrame);
};
// Each element has its own generated ids.
const withoutUuids = (text: string) =>
  text.replace(/[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}/g, "uuid");

const withoutPosition = (style: string) =>
  style.replace(/(left|top|min-width|transform):[^;]*; ?/g, "");

/**
 * What the page shows of the elements in `form`, and what the form sends. It leaves out:
 * - the attributes that hold an id, because each element has its own;
 * - what follows the focus and the position, which happy-dom does not compute;
 * - the attribute of each property, because a value can be written there and be the default.
 */
function stateOf(form: HTMLFormElement): string[] {
  const ignored = /^(id|aria-(controls|labelledby|describedby|activedescendant)|data-highlighted)$/;
  const state = Array.from(form.querySelectorAll("*")).flatMap((element, position) => {
    const { elementProperties } = element.constructor as ReactiveElementClass;
    const own = new Set<string>();
    for (const [name, { attribute }] of elementProperties ?? []) {
      own.add(typeof attribute === "string" ? attribute : String(name).toLowerCase());
    }
    const shown = element
      .getAttributeNames()
      .filter((name) => !ignored.test(name) && (/^(aria|data)-/.test(name) || !own.has(name)))
      .map((name) => `${name}="${element.getAttribute(name)}"`)
      .map((line) => (line.startsWith("style=") ? withoutPosition(line) : line))
      .filter((line) => line !== 'style=""')
      .sort();
    if (element instanceof HTMLInputElement) shown.push(`value: ${element.value}`);
    if (!element.children.length) shown.push(`text: ${element.textContent}`);
    return shown.map((line) => withoutUuids(`${position} ${element.localName} ${line}`));
  });
  // The browser sends every value as text.
  // happy-dom creates a form behind a proxy. This is the object that its controls return.
  const owner = form.firstElementChild!.closest("form");
  return [...state, `form: ${JSON.stringify(entries(owner).map((entry) => entry.map(String)))}`];
}

/** The lines that are only in one of the two states. */
const difference = (actual: string[], expected: string[]) => [
  ...actual.filter((line) => !expected.includes(line)).map((line) => `+ ${line}`),
  ...expected.filter((line) => !actual.includes(line)).map((line) => `- ${line}`),
];

/**
 * Whether a property that returns `actual` has the value `expected`. A boolean that returns
 * `null` and a text that returns a number are not faults if the page shows the right state,
 * which is checked apart.
 */
function hasValue(actual: unknown, expected: unknown): boolean {
  if (typeof expected === "boolean") return Boolean(actual) === expected;
  if (expected === null || expected === undefined) return (actual ?? "") === "";
  if (actual === null || actual === undefined) return false;
  return withoutUuids(String(actual)) === withoutUuids(String(expected));
}

function declarationOf(property: string, byDefault: unknown): Declaration {
  if (declarations[property]) return declarations[property];
  if (typeof byDefault === "boolean") return { value: !byDefault };
  if (typeof byDefault === "number") return { value: byDefault + 1 };
  if (byDefault === "") return { value: "x" };
  throw new Error(`Declare ${property} in test/property-fixtures.ts: its default says too little.`);
}

function casesOf(
  { name, attribute }: (typeof properties)[number],
  byDefault: unknown,
  declaration: Declaration,
) {
  const { value, oneOf, ignores, real = [], clearsWithAttribute, more = [] } = declaration;
  const isClearedByVue = (empty: unknown) => !real.includes(empty) || clearsWithAttribute;
  const wrong = ignores ? KEPT : byDefault;
  const cleared = ignores === "wrong and empty" ? KEPT : byDefault;
  const assigning = (assigned: unknown, expected: unknown): Case => ({
    label: `= ${Number.isNaN(assigned) ? "NaN" : (JSON.stringify(assigned) ?? "undefined")}`,
    assign: (element) => (element[name] = assigned),
    expected: real.includes(assigned) ? assigned : expected,
  });
  // Vue assigns the empty value of the type, and then removes the attribute.
  const clearedByVue = (empty: unknown): Case => ({
    label: "cleared by Vue",
    assign: (element) => {
      element[name] = empty;
      element.removeAttribute(name);
    },
    expected: cleared,
  });

  // React clears a property with one of the first two.
  const cases = [assigning(null, cleared), assigning(undefined, cleared), assigning("", cleared)];
  if (typeof value === "boolean") {
    cases.push(assigning(1, true));
    // HTML has no boolean with a dash in its name, and there Vue writes the text "false".
    if (attribute.includes("-")) {
      cases.push({
        label: `with ${attribute}="false"`,
        assign: (element) => element.setAttribute(attribute, "false"),
        expected: false,
      });
    }
  } else if (typeof value === "number") {
    cases.push(assigning(NaN, cleared), assigning("wrong", wrong), assigning(String(value), value));
    if (real.includes(0)) cases.push(assigning(0, 0));
    if (isClearedByVue(0)) cases.push(clearedByVue(0));
  } else if (typeof value === "string") {
    if (isClearedByVue("")) cases.push(clearedByVue(""));
    cases.push(oneOf ? assigning("wrong", wrong) : assigning(7, "7"));
    for (const other of oneOf ?? []) cases.push({ ...assigning(other, other), isRight: true });
  }
  return [...cases, ...more.map(([assigned, expected]) => assigning(assigned, expected))];
}

// The right value after a clear is a decision of each component. Without one, it is the default.
describe("every property with cleared, wrong and early values", () => {
  beforeAll(installFakeInternals);
  afterAll(removeFakeInternals);

  /** Creates the markup of an element, and assigns before and after it connects. */
  async function mount(
    { tag, attribute }: (typeof properties)[number],
    {
      early,
      before,
      after,
    }: {
      early?: Record<string, unknown>;
      before?: (element: Target) => void;
      after?: ((element: Target) => void)[];
    } = {},
  ) {
    const opening = new RegExp(`<${tag}(?=[ >])[^>]*>`);
    const markup = fixtures.find((fixture) => opening.test(fixture)) ?? `<${tag}></${tag}>`;
    const form = document.createElement("form");
    const create = () => {
      form.innerHTML = markup.replace(opening, (start) =>
        start.replace(new RegExp(` ${attribute}="[^"]*"`), ""),
      );
    };
    if (early) withEarlyProperties(tag, early, create);
    else create();
    const element = form.querySelector(tag) as Target;
    try {
      before?.(element);
      connect(form);
      // hp-toggle-group waits two frames for its toggles, and one more to correct them.
      await frames(3);
      for (const assign of after ?? []) {
        assign(element);
        await frames(2);
      }
      return { element, state: stateOf(form) };
    } finally {
      form.remove();
    }
  }

  async function failuresOf(target: (typeof properties)[number]) {
    const { property, name, attribute } = target;
    const neverSet = await mount(target);
    const read = declarations[property]?.read ?? ((element) => (element as Target)[name]);
    const byDefault = read(neverSet.element);
    const declaration = declarationOf(property, byDefault);
    const { value, atStart, leavesTrace } = declaration;
    const assign = (assigned: unknown) => (element: Target) => void (element[name] = assigned);

    const set = await mount(target, { after: [assign(value)] });
    // If not, the rest would prove nothing.
    expect(read(set.element), `the value that is declared for ${property}`).toEqual(value);
    expect(value).not.toEqual(byDefault);

    const failures = new Map<string, Map<string, string[]>>();
    const check = async (
      label: string,
      moment: string,
      expected: unknown,
      reference: string[],
      run: () => ReturnType<typeof mount>,
    ) => {
      const problems: string[] = [];
      try {
        const { element, state } = await run();
        const actual = read(element);
        if (!hasValue(actual, expected)) {
          problems.push(`it is ${String(actual)}, not ${String(expected)}`);
        }
        problems.push(...difference(state, reference));
        const written = [
          ...state,
          ...element.getAttributeNames().map((a) => element.getAttribute(a)!),
        ];
        if (/null|undefined|NaN/.test(written.join())) {
          problems.push("an empty value is written as text");
        }
        // Lit writes "false" for the booleans that are true by default.
        if (label.startsWith("with ") && element.hasAttribute(attribute)) {
          problems.push(`the attribute ${attribute} stays`);
        }
        if (Object.hasOwn(element, name)) problems.push("an own property hides the accessor");
      } catch (error) {
        problems.push(String(error));
      }
      if (!problems.length) return;
      if (!failures.has(label)) failures.set(label, new Map());
      failures.get(label)!.set(moment, problems);
    };

    // The state of an element that has the right value, by moment and value.
    const references = new Map<string, string[]>();
    for (const { label, assign: assignCase, expected, isRight } of casesOf(
      target,
      byDefault,
      declaration,
    )) {
      for (const moment of MOMENTS) {
        const first = moment === MOMENTS[0];
        const run = (last: (element: Target) => void) =>
          mount(target, first ? { before: last } : { after: [assign(value), last] });
        const right = expected !== KEPT ? expected : first ? byDefault : value;
        const key = `${isRight ? "" : moment} ${typeof right} ${String(right)}`;
        if (!references.has(key)) {
          let { state } = neverSet;
          if (isRight) ({ state } = await mount(target, { after: [assign(right)] }));
          else if (right !== byDefault || leavesTrace) ({ state } = await run(assign(right)));
          references.set(key, state);
        }
        await check(label, moment, right, references.get(key)!, () => run(assignCase));
      }
    }

    const connected = await mount(target, { before: assign(value) });
    if (atStart) expect(connected.state).not.toEqual(neverSet.state);
    const reference = atStart ? connected.state : set.state;
    await check("before it is connected", "", value, reference, async () => connected);
    await check("before it is defined", "", value, reference, () =>
      mount(target, { early: { [name]: value } }),
    );
    // A case that is wrong in only one of the two moments says which, so that the other is kept.
    return Array.from(failures, ([label, moments]) => {
      const [moment] = moments.keys();
      const isPartial = moment !== "" && moments.size < MOMENTS.length;
      return [isPartial ? `${label} ${moment}` : label, Object.fromEntries(moments)] as const;
    });
  }

  // The cases compare elements of one class, so they do not see a value that is never sent.
  it("has a fixture that sends a value for every form element", async () => {
    const silent: string[] = [];
    for (const [tag, ctor] of elements) {
      if (!(ctor as { formAssociated?: boolean }).formAssociated) continue;
      const { state } = await mount({ property: "", tag, name: "", attribute: "-" });
      if (state.at(-1) === "form: []") silent.push(tag);
    }
    expect(silent).toEqual([]);
  });

  it("lists only properties that exist", () => {
    const names = Object.values(knownFailures).flatMap((block) => Object.keys(block));
    const exists = (line: string) =>
      properties.some(({ property }) => line.startsWith(`${property} `));
    expect(names.filter((line) => !exists(line))).toEqual([]);
    const declared = Object.keys(declarations);
    expect(declared.filter((line) => !exists(`${line} `))).toEqual([]);
  });

  it.each(properties)("$property", { timeout: 30_000 }, async (target) => {
    const failures = await failuresOf(target);
    const listed = Object.values(knownFailures)
      .flatMap((block) => Object.keys(block))
      .filter((line) => line.startsWith(`${target.property} `));
    const failing = failures.map(([label]) => `${target.property} ${label}`);
    expect({
      failsAndIsNotListed: failures.filter(
        ([label]) => !listed.includes(`${target.property} ${label}`),
      ),
      isListedAndDoesNotFail: listed.filter((line) => !failing.includes(line)),
    }).toEqual({ failsAndIsNotListed: [], isListedAndDoesNotFail: [] });
  });
});
