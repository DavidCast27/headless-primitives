import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  entries,
  installFakeInternals,
  removeFakeInternals,
  savedState,
} from "../test/fake-internals.js";
import { customElement } from "./custom-element.js";
import { FormAssociatedElement } from "./form-associated-element.js";

@customElement("hp-test-form-control")
class TestControl extends FormAssociatedElement {
  readonly disabledCalls = vi.fn();
  // The name that a subclass is most likely to pick for itself.
  private _internals = "own";
  override formDisabledCallback(...args: unknown[]) {
    this.disabledCalls(...args);
  }
  get shared() {
    return [this.internals, this._internals];
  }
  send(...args: [string | FormData | null, (string | null)?]) {
    this.setFormValue(...args);
  }
  get blocked() {
    return this.isInDisabledFieldset;
  }
  get off() {
    return this.isDisabled;
  }
}

function mount(html: string) {
  document.body.innerHTML = html;
  return {
    form: document.querySelector("form") as HTMLFormElement,
    control: document.querySelector("hp-test-form-control") as TestControl,
  };
}

const CONTROL = `<hp-test-form-control name="plan"></hp-test-form-control>`;

afterEach(() => {
  document.body.innerHTML = "";
});

describe("FormAssociatedElement", () => {
  beforeEach(installFakeInternals);
  afterEach(removeFakeInternals);

  it("is form-associated for the browser", () => {
    expect(TestControl.formAssociated).toBe(true);
  });

  it("sends its value, and nothing for null", () => {
    const { form, control } = mount(`<form>${CONTROL}</form>`);
    control.send("a");
    expect(entries(form)).toEqual([["plan", "a"]]);
    control.send(null);
    expect(entries(form)).toEqual([]);
  });

  it("keeps the value as the state to restore, unless it gets another one", () => {
    const { control } = mount(CONTROL);
    control.send("a");
    expect(savedState(control)).toBe("a");
    control.send(null, "b");
    expect(savedState(control)).toBe("b");
  });

  // The fake throws the second time, as browsers do.
  it("sends every entry of a FormData, with the names that they have", () => {
    const { form, control } = mount(`<form>${CONTROL}</form>`);
    const data = new FormData();
    data.append("x", "1");
    data.append("x", "2");
    control.send(data, "both");
    expect(entries(form)).toEqual([
      ["x", "1"],
      ["x", "2"],
    ]);
    expect(savedState(control)).toBe("both");
  });

  it("attaches its internals once", () => {
    const { form, control } = mount(`<form>${CONTROL}</form>`);
    expect(control.form).toBe(form);
    control.send("a");
    control.send("b");
    form.remove();
    document.body.append(control);
    expect(control.form).toBeNull();
  });

  it("gives a subclass the internals that it uses itself", () => {
    const { form, control } = mount(`<form>${CONTROL}</form>`);
    const [internals, own] = control.shared as [ElementInternals, string];
    expect(own).toBe("own");
    expect(internals.form).toBe(form);
    control.send("a");
    expect(entries(form)).toEqual([["plan", "a"]]);
    expect(control.shared[0]).toBe(internals);
  });

  it("writes the attribute when form is assigned, as React does", () => {
    const { form, control } = mount(`<form id="outside"></form>${CONTROL}`);
    control.form = "outside";
    expect(control.getAttribute("form")).toBe("outside");
    expect(control.form).toBe(form);
    control.form = null;
    expect(control.hasAttribute("form")).toBe(false);
    control.form = 7;
    expect(control.getAttribute("form")).toBe("7");
  });
});

describe("name and disabled of FormAssociatedElement", () => {
  beforeEach(installFakeInternals);
  afterEach(removeFakeInternals);

  it("are in the attributes at once, where the form reads them", () => {
    const { form, control } = mount(`<form>${CONTROL}</form>`);
    control.send("a");
    control.name = "tier";
    expect(entries(form)).toEqual([["tier", "a"]]);
    control.disabled = true;
    expect(entries(form)).toEqual([]);
    control.disabled = false;
    control.name = null as unknown as string;
    expect([control.name, entries(form)]).toEqual(["", []]);
  });

  it("report a change of disabled, and isDisabled also counts the fieldset", () => {
    const { control } = mount(`<hp-fieldset>${CONTROL}</hp-fieldset>`);
    expect(control.off).toBe(false);
    control.disabled = true;
    expect(control.disabledCalls).toHaveBeenCalled();
    expect(control.off).toBe(true);
    control.disabled = false;
    control.parentElement!.setAttribute("disabled", "");
    expect([control.off, control.disabled]).toEqual([true, false]);
  });
});

describe("FormAssociatedElement without the whole API", () => {
  afterEach(removeFakeInternals);

  it.each([
    ["no attachInternals", undefined],
    ["an ElementInternals without the form members", () => ({})],
  ])("does nothing with %s", (_, attachInternals) => {
    if (attachInternals) Object.assign(HTMLElement.prototype, { attachInternals });
    const { control } = mount(`<form>${CONTROL}</form>`);
    expect(() => control.send("a")).not.toThrow();
    expect(control.form).toBeNull();
  });

  it("gives a subclass no internals", () => {
    expect(mount(CONTROL).control.shared[0]).toBeUndefined();
  });

  it("does not count a <fieldset>, which nothing would report as enabled again", () => {
    expect(mount(`<fieldset disabled>${CONTROL}</fieldset>`).control.blocked).toBe(false);
    expect(mount(`<hp-fieldset disabled>${CONTROL}</hp-fieldset>`).control.blocked).toBe(true);
  });
});

describe("FormAssociatedElement in a fieldset", () => {
  beforeEach(installFakeInternals);
  afterEach(removeFakeInternals);

  it.each([
    ["no fieldset", CONTROL, false],
    ["an enabled fieldset", `<fieldset>${CONTROL}</fieldset>`, false],
    ["a disabled fieldset", `<fieldset disabled>${CONTROL}</fieldset>`, true],
    [
      "a fieldset inside a disabled one",
      `<fieldset disabled><fieldset>${CONTROL}</fieldset></fieldset>`,
      true,
    ],
    [
      "the first legend of a disabled fieldset",
      `<fieldset disabled><legend>${CONTROL}</legend></fieldset>`,
      false,
    ],
    [
      "the second legend of a disabled fieldset",
      `<fieldset disabled><legend></legend><legend>${CONTROL}</legend></fieldset>`,
      true,
    ],
    [
      "the first legend of a disabled hp-fieldset",
      `<hp-fieldset disabled><hp-fieldset-legend>${CONTROL}</hp-fieldset-legend></hp-fieldset>`,
      false,
    ],
    [
      "the first legend, a native one, of a disabled hp-fieldset",
      `<hp-fieldset disabled><legend>${CONTROL}</legend></hp-fieldset>`,
      false,
    ],
    [
      "the second legend of a disabled hp-fieldset",
      `<hp-fieldset disabled><legend></legend><hp-fieldset-legend>${CONTROL}</hp-fieldset-legend></hp-fieldset>`,
      true,
    ],
    [
      "an hp-fieldset-legend in a disabled <fieldset>, where it is no legend",
      `<fieldset disabled><hp-fieldset-legend>${CONTROL}</hp-fieldset-legend></fieldset>`,
      true,
    ],
    ["a disabled hp-fieldset", `<hp-fieldset disabled>${CONTROL}</hp-fieldset>`, true],
    ["an enabled hp-fieldset", `<hp-fieldset>${CONTROL}</hp-fieldset>`, false],
  ])("knows whether it is disabled by %s", (_, html, expected) => {
    expect(mount(html).control.blocked).toBe(expected);
  });

  it("reports the changes of every hp-fieldset around it, only while it is connected", () => {
    const { control } = mount(
      `<hp-fieldset id="outer"><hp-fieldset id="inner">${CONTROL}</hp-fieldset></hp-fieldset>`,
    );
    const fire = (id: string, type: string) =>
      document.getElementById(id)!.dispatchEvent(new CustomEvent(type));
    fire("outer", "hp-disable");
    fire("inner", "hp-enable");
    // With no argument: the event does not say whether the control has its own `disabled`.
    expect(control.disabledCalls.mock.calls).toEqual([[], []]);
    control.remove();
    fire("inner", "hp-disable");
    expect(control.disabledCalls).toHaveBeenCalledTimes(2);
  });
});
