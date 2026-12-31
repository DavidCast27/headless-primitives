import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import {
  entries,
  installFakeInternals,
  removeFakeInternals,
} from "../../utils/test/fake-internals.js";
import "../../checkbox/src/index.js";
import "../../radio-group/src/index.js";
import "../../switch/src/index.js";
import { HeadlessFieldset } from "./index.js";

type Child = Element | string;

function create<T extends Element = HTMLElement>(
  tag: string,
  attributes: Record<string, string> = {},
  ...children: Child[]
): T {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  element.append(...children);
  return element as unknown as T;
}

const fieldset = (attributes: Record<string, string>, ...children: Child[]) =>
  create<HeadlessFieldset>("hp-fieldset", attributes, ...children);
const input = (name: string, attributes: Record<string, string> = {}) =>
  create<HTMLInputElement>("input", { name, value: "x", ...attributes });
const ariaCheckbox = (attributes: Record<string, string> = {}) =>
  create("div", { role: "checkbox", ...attributes });

const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));

// With innerHTML, happy-dom connects the fieldset before its children exist, and a fieldset
// that starts disabled finds no control. So the tree is complete before it is connected.
async function mount(...children: Element[]) {
  const form = create<HTMLFormElement>("form", {}, ...children);
  document.body.append(form);
  await frame();
  return form;
}

const isAriaDisabled = (element: Element) => element.getAttribute("aria-disabled") === "true";
const sent = (form: HTMLFormElement) => Array.from(new FormData(form).keys());

afterEach(() => (document.body.innerHTML = ""));

describe("a fieldset that starts disabled", () => {
  it.each([
    ["the property", (el: HeadlessFieldset) => (el.disabled = false)],
    ["the attribute", (el: HeadlessFieldset) => el.removeAttribute("disabled")],
    // What React assigns when the prop is no longer there.
    ["an undefined property", (el: HeadlessFieldset) => Object.assign(el, { disabled: undefined })],
  ])("enables its controls again from %s", async (_, enable) => {
    const [native, aria] = [input("a"), ariaCheckbox()];
    const group = fieldset({ disabled: "" }, native, aria);
    const form = await mount(group);
    expect([native.disabled, isAriaDisabled(aria)]).toEqual([true, true]);
    expect(sent(form)).toEqual([]);

    enable(group);
    expect([native.disabled, aria.hasAttribute("aria-disabled")]).toEqual([false, false]);
    expect(sent(form)).toEqual(["a"]);
  });

  it("keeps the controls that the author disabled", async () => {
    const [native, aria] = [
      input("a", { disabled: "" }),
      ariaCheckbox({ "aria-disabled": "true" }),
    ];
    const group = fieldset({ disabled: "" }, native, aria);
    await mount(group);
    group.disabled = false;
    expect([native.disabled, isAriaDisabled(aria)]).toEqual([true, true]);
  });
});

it("enables its controls after disabled = true was assigned twice", async () => {
  const [native, aria] = [input("a"), ariaCheckbox()];
  const group = fieldset({}, native, aria);
  await mount(group);
  group.disabled = true;
  group.disabled = true;
  group.disabled = false;
  expect([native.disabled, isAriaDisabled(aria)]).toEqual([false, false]);
});

describe("a fieldset that changes place while it is disabled", () => {
  it("enables its controls after it was moved", async () => {
    const [native, aria] = [input("a"), ariaCheckbox()];
    const group = fieldset({}, native, aria);
    const form = await mount(group);
    group.disabled = true;
    form.append(create("div", {}, group));
    await frame();
    expect([native.disabled, isAriaDisabled(aria)]).toEqual([true, true]);
    group.disabled = false;
    expect([native.disabled, isAriaDisabled(aria)]).toEqual([false, false]);
  });

  it("is enabled when it leaves a disabled one, unless it is disabled itself", async () => {
    const [a, b] = [input("a"), input("b")];
    const [plain, disabled] = [fieldset({}, a), fieldset({ disabled: "" }, b)];
    const form = await mount(fieldset({ disabled: "" }, plain, disabled));
    form.append(plain, disabled);
    await frame();
    expect([a.disabled, b.disabled]).toEqual([false, true]);
  });

  it("keeps working while it is out of the document", async () => {
    const [kept, taken] = [input("a"), input("b")];
    const group = fieldset({ disabled: "" }, kept, taken);
    const form = await mount(group);
    group.remove();
    form.append(taken);
    await frame();
    expect([kept.disabled, taken.disabled]).toEqual([true, false]);
    group.disabled = false;
    expect(kept.disabled).toBe(false);
  });

  it("can be cloned", async () => {
    const group = fieldset(
      { disabled: "" },
      input("a"),
      input("b", { disabled: "" }),
      ariaCheckbox(),
    );
    const form = await mount(group);
    const copy = group.cloneNode(true) as HeadlessFieldset;
    group.remove();
    form.append(copy);
    await frame();
    expect(sent(form)).toEqual([]);
    copy.disabled = false;
    expect(sent(form)).toEqual(["a"]);
    expect(copy.querySelector("[role=checkbox]")!.hasAttribute("aria-disabled")).toBe(false);
  });
});

describe("nested fieldsets", () => {
  const orders = [
    ["outer", "inner"],
    ["inner", "outer"],
  ] as const;

  it.each(orders.flatMap((first) => orders.map((second) => [first, second] as const)))(
    "disabled in the order %j and enabled in the order %j",
    async (disableOrder, enableOrder) => {
      const [own, plain, ownAria, plainAria] = [
        input("own", { disabled: "" }),
        input("plain"),
        ariaCheckbox({ "aria-disabled": "true" }),
        ariaCheckbox(),
      ];
      const inner = fieldset({}, own, plain, ownAria, plainAria);
      const outer = fieldset({}, inner);
      const form = await mount(outer);
      const groups = { outer, inner };
      const state = () => [
        own.disabled,
        plain.disabled,
        ...[ownAria, plainAria].map(isAriaDisabled),
      ];

      for (const name of disableOrder) groups[name].disabled = true;
      expect(state()).toEqual([true, true, true, true]);
      groups[enableOrder[0]].disabled = false;
      expect(state()).toEqual([true, true, true, true]);
      groups[enableOrder[1]].disabled = false;
      expect(state()).toEqual([true, false, true, false]);
      expect(sent(form)).toEqual(["plain"]);
    },
  );
});

describe("a change of the author while the fieldset is disabled", () => {
  it("enables the control only when the fieldset is enabled", async () => {
    const native = input("a", { disabled: "" });
    const aria = ariaCheckbox({ "aria-disabled": "true" });
    const group = fieldset({ disabled: "" }, native, aria);
    const form = await mount(group);
    native.disabled = false;
    aria.setAttribute("aria-disabled", "false");
    await frame();
    expect([native.disabled, isAriaDisabled(aria)]).toEqual([true, true]);
    expect(sent(form)).toEqual([]);
    group.disabled = false;
    expect([native.disabled, isAriaDisabled(aria)]).toEqual([false, false]);
  });

  it("keeps the control disabled when the fieldset is enabled", async () => {
    const [native, aria] = [input("a"), ariaCheckbox()];
    const group = fieldset({}, native, aria);
    await mount(group);
    group.disabled = true;
    // The attributes already have these values.
    native.disabled = true;
    aria.setAttribute("aria-disabled", "true");
    await frame();
    group.disabled = false;
    expect([native.disabled, isAriaDisabled(aria)]).toEqual([true, true]);
  });

  it("counts when the fieldset is enabled in the same task", async () => {
    const [off, on] = [input("off"), input("on", { disabled: "" })];
    const group = fieldset({}, off, on);
    await mount(group);
    group.disabled = true;
    off.disabled = true;
    on.disabled = false;
    group.disabled = false;
    expect([off.disabled, on.disabled]).toEqual([true, false]);
  });

  it("counts for each control when two nested fieldsets are disabled", async () => {
    const [a, b] = [input("a"), input("b")];
    const inner = fieldset({ disabled: "" }, a);
    const outer = fieldset({ disabled: "" }, inner, b);
    await mount(outer);
    a.disabled = true;
    b.disabled = true;
    await frame();
    inner.disabled = false;
    outer.disabled = false;
    expect([a.disabled, b.disabled]).toEqual([true, true]);
  });
});

describe("a control that is added while the fieldset is disabled", () => {
  it("is disabled, also deep inside, and enabled with the fieldset", async () => {
    const group = fieldset({ disabled: "" });
    const form = await mount(group);
    const [a, b, own, aria] = [
      input("a"),
      input("b"),
      input("own", { disabled: "" }),
      ariaCheckbox(),
    ];
    group.append(a, create("div", {}, create("p", {}, b, own, aria)));
    await frame();
    expect([a.disabled, b.disabled, isAriaDisabled(aria)]).toEqual([true, true, true]);
    expect(sent(form)).toEqual([]);
    group.disabled = false;
    expect([a.disabled, b.disabled, own.disabled, isAriaDisabled(aria)]).toEqual([
      false,
      false,
      true,
      false,
    ]);
  });

  it("is disabled in an enabled fieldset inside a disabled one", async () => {
    const inner = fieldset({});
    await mount(fieldset({ disabled: "" }, inner));
    const native = input("a");
    inner.append(native);
    await frame();
    expect(native.disabled).toBe(true);
  });

  it("is disabled when it gets its role later", async () => {
    const late = create("div");
    const group = fieldset({ disabled: "" }, late);
    await mount(group);
    late.setAttribute("role", "slider");
    await frame();
    expect(isAriaDisabled(late)).toBe(true);
    group.disabled = false;
    expect(late.hasAttribute("aria-disabled")).toBe(false);
  });
});

describe("a control that is moved out while the fieldset is disabled", () => {
  it("is enabled, unless the author disabled it", async () => {
    const [a, own, aria] = [input("a"), input("own", { disabled: "" }), ariaCheckbox()];
    const wrapper = create("div", {}, own, aria);
    const form = await mount(fieldset({ disabled: "" }, a, wrapper));
    form.append(a, wrapper);
    await frame();
    expect([a.disabled, own.disabled, isAriaDisabled(aria)]).toEqual([false, true, false]);
    expect(sent(form)).toEqual(["a"]);
  });

  it("stays disabled in another disabled fieldset", async () => {
    const a = input("a");
    const [from, to] = [fieldset({ disabled: "" }, a), fieldset({ disabled: "" })];
    await mount(from, to);
    to.append(a);
    await frame();
    from.disabled = false;
    expect(a.disabled).toBe(true);
    to.disabled = false;
    expect(a.disabled).toBe(false);
  });
});

// As in HTML. The rule is in isInDisabledFieldset() of utils.
describe("the first legend of a disabled fieldset", () => {
  it.each(["legend", "hp-fieldset-legend"])(
    "leaves the controls of a <%s> enabled",
    async (tag) => {
      const [first, aria, second, body] = [input("1"), ariaCheckbox(), input("2"), input("3")];
      const group = fieldset({}, create(tag, {}, first, aria), create(tag, {}, second), body);
      const form = await mount(group);
      group.disabled = true;
      expect([first, second, body].map((control) => control.disabled)).toEqual([false, true, true]);
      expect(isAriaDisabled(aria)).toBe(false);
      expect(sent(form)).toEqual(["1"]);
    },
  );

  // Browsers give the aria-disabled of the fieldset to everything in it.
  it("is not disabled for assistive technology", async () => {
    const legend = create("hp-fieldset-legend", {}, input("a"));
    await mount(fieldset({ disabled: "" }, legend));
    expect(legend.getAttribute("aria-disabled")).toBe("false");
  });

  it("does not count when it is not a child of the fieldset", async () => {
    const native = input("a");
    const legend = create("hp-fieldset-legend", {}, native);
    await mount(fieldset({ disabled: "" }, create("div", {}, legend)));
    expect(native.disabled).toBe(true);
  });

  it("does not protect its controls from a fieldset further out", async () => {
    const native = input("a");
    const inner = fieldset({}, create("hp-fieldset-legend", {}, native));
    const outer = fieldset({}, inner);
    await mount(outer);
    outer.disabled = true;
    expect(native.disabled).toBe(true);
    inner.disabled = true;
    outer.disabled = false;
    expect(native.disabled).toBe(false);
  });

  it("enables a control that is moved into it, and disables one that leaves it", async () => {
    const [enters, leaves] = [input("a"), input("b")];
    const legend = create("hp-fieldset-legend", {}, leaves);
    const group = fieldset({ disabled: "" }, legend, enters);
    await mount(group);
    legend.append(enters);
    group.append(leaves);
    await frame();
    expect([enters.disabled, leaves.disabled]).toEqual([false, true]);
  });

  it("can be replaced by another one", async () => {
    const [old, next] = [input("a"), input("b")];
    const group = fieldset({ disabled: "" }, create("legend", {}, old));
    await mount(group);
    group.prepend(create("legend", {}, next));
    await frame();
    expect([old.disabled, next.disabled]).toEqual([true, false]);
  });
});

describe("components that read the state of the fieldset themselves", () => {
  it("are enabled when they are moved out", async () => {
    const checkbox = create("hp-checkbox");
    const radios = create("hp-radio-group", {}, create("hp-radio", { value: "a" }));
    const form = await mount(fieldset({ disabled: "" }, checkbox, radios));
    const radio = radios.firstElementChild!;
    expect([checkbox, radio].map(isAriaDisabled)).toEqual([true, true]);
    form.append(checkbox, radios);
    await frame();
    expect([checkbox, radio].map(isAriaDisabled)).toEqual([false, false]);
  });

  it("keep their own disabled", async () => {
    const checkbox = create("hp-checkbox", { disabled: "" });
    const [own, plain] = [
      create("hp-radio", { value: "a", disabled: "" }),
      create("hp-radio", { value: "b" }),
    ];
    const group = fieldset({ disabled: "" }, checkbox, create("hp-radio-group", {}, own, plain));
    await mount(group);
    group.disabled = false;
    await frame();
    expect([checkbox, own, plain].map(isAriaDisabled)).toEqual([true, true, false]);
  });

  it("are enabled in the first legend", async () => {
    const checkbox = create("hp-checkbox");
    const group = fieldset({}, create("hp-fieldset-legend", {}, checkbox));
    await mount(group);
    group.disabled = true;
    await frame();
    expect(isAriaDisabled(checkbox)).toBe(false);
  });
});

describe("the first legend changes while the fieldset is disabled", () => {
  beforeAll(installFakeInternals);
  afterAll(removeFakeInternals);

  const build = () => {
    const [checkbox, toggle, radio] = [
      create("hp-checkbox", { name: "checkbox", checked: "" }),
      create("hp-switch", { name: "switch", checked: "" }),
      create("hp-radio", { value: "a" }),
    ];
    const radios = create("hp-radio-group", { name: "radio", value: "a" }, radio);
    const read = () => ({
      disabled: [checkbox, toggle, radio].map(isAriaDisabled),
      sent: entries(checkbox.closest("form")).map(([name]) => name),
    });
    return { controls: [checkbox, toggle, radios], read };
  };
  const enabled = { disabled: [false, false, false], sent: ["checkbox", "switch", "radio"] };
  const disabled = { disabled: [true, true, true], sent: [] };

  it("disables the components of the old one", async () => {
    const { controls, read } = build();
    const group = fieldset({ disabled: "" }, create("legend", {}, ...controls));
    await mount(group);
    expect(read()).toEqual(enabled);
    const added = create("legend");
    group.prepend(added);
    await frame();
    expect(read()).toEqual(disabled);
    added.remove();
    await frame();
    expect(read()).toEqual(enabled);
  });

  it("enables the ones of the next one, except those that the author disabled", async () => {
    const { controls, read } = build();
    const [own, first] = [create("hp-checkbox", { disabled: "" }), create("legend")];
    const group = fieldset({ disabled: "" }, first, create("legend", {}, ...controls, own));
    await mount(group);
    expect(read()).toEqual(disabled);
    first.remove();
    await frame();
    expect(read()).toEqual(enabled);
    expect(isAriaDisabled(own)).toBe(true);
  });

  // Its argument says whether it is disabled, and the browser does not count hp-fieldset.
  it("does not call the callback of other form-associated elements", async () => {
    const other = Object.assign(create("x-other"), { formDisabledCallback: vi.fn() });
    const group = fieldset({ disabled: "" }, create("legend", {}, other));
    await mount(group);
    group.prepend(create("legend"));
    await frame();
    expect(other.formDisabledCallback).not.toHaveBeenCalled();
  });
});

describe("a subclass with another tag", () => {
  customElements.define("my-fieldset", class extends HeadlessFieldset {});
  const custom = (attributes: Record<string, string>, ...children: Child[]) =>
    create<HeadlessFieldset>("my-fieldset", attributes, ...children);

  it("disables and enables its controls, except in its first legend", async () => {
    const [a, own, inLegend] = [input("a"), input("own", { disabled: "" }), input("legend")];
    const checkbox = create("hp-checkbox");
    const legend = create("hp-fieldset-legend", {}, inLegend);
    const group = custom({ disabled: "" }, legend, a, own, checkbox);
    const form = await mount(group);
    expect([a.disabled, own.disabled, inLegend.disabled]).toEqual([true, true, false]);
    expect(isAriaDisabled(checkbox)).toBe(true);
    group.disabled = false;
    expect(sent(form)).toEqual(["legend", "a"]);
    expect(isAriaDisabled(checkbox)).toBe(false);
    group.disabled = true;
    expect(sent(form)).toEqual(["legend"]);
    expect(isAriaDisabled(checkbox)).toBe(true);
  });

  it.each([
    ["inside an hp-fieldset", fieldset, custom],
    ["around an hp-fieldset", custom, fieldset],
  ])("counts %s", async (_, makeOuter, makeInner) => {
    const [a, b] = [input("a"), input("b")];
    const inner = makeInner({}, a);
    const outer = makeOuter({}, inner, b);
    await mount(outer);
    const state = () => [a.disabled, b.disabled];
    outer.disabled = true;
    inner.disabled = true;
    expect(state()).toEqual([true, true]);
    outer.disabled = false;
    expect(state()).toEqual([true, false]);
    inner.disabled = false;
    expect(state()).toEqual([false, false]);
  });
});

describe("the work for each control", () => {
  /** How many times the selectors of each control are checked while `action` runs. */
  async function count(controls: Element[], action: () => void) {
    const spies = controls.map((control) => vi.spyOn(control, "matches"));
    action();
    await frame();
    const calls = spies.map((spy) => spy.mock.calls.length);
    spies.forEach((spy) => spy.mockRestore());
    return Math.max(...calls);
  }

  it("does not grow with the number of controls", async () => {
    const calls: number[] = [];
    for (const size of [5, 100]) {
      const controls = Array.from({ length: size }, (_, i) => input(`c${i}`));
      const group = fieldset({}, ...controls);
      await mount(group);
      calls.push(await count(controls, () => (group.disabled = true)));
    }
    expect(calls[1]).toBe(calls[0]);
  });

  it("is none for the others when a control is added or removed", async () => {
    const controls = [input("a"), input("b"), input("c")];
    const [added, removed] = [input("added"), input("removed")];
    const group = fieldset({ disabled: "" }, ...controls, removed);
    await mount(group);
    const calls = await count(controls, () => {
      group.append(added);
      removed.remove();
    });
    expect([added.disabled, removed.disabled, calls]).toEqual([true, false, 0]);
  });
});

it("reports only real transitions", async () => {
  const events: string[] = [];
  const group = fieldset({}, input("a"));
  for (const type of ["hp-disable", "hp-enable"]) {
    group.addEventListener(type, () => events.push(type));
  }
  const form = await mount(group);
  group.disabled = true;
  group.disabled = true;
  group.append(input("b"));
  form.append(create("div", {}, group));
  await frame();
  group.disabled = false;
  expect(events).toEqual(["hp-disable", "hp-enable"]);
});
