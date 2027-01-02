import { afterEach, describe, expect, it, vi } from "vitest";
import "../../checkbox/src/index.js";
import "../../color-picker/src/index.js";
import "../../combobox/src/index.js";
import "../../fieldset/src/index.js";
import "../../label/src/index.js";
import "../../pin-input/src/index.js";
import "../../radio-group/src/index.js";
import "../../select/src/index.js";
import "../../slider/src/index.js";
import "../../switch/src/index.js";
import "../../toggle-group/src/index.js";
import "../../toggle/src/index.js";
import "./index.js";

// What the field observes is delivered in a microtask, and a toggle group syncs in the second frame.
const settle = async () => {
  for (let frame = 0; frame < 3; frame++) await new Promise((r) => requestAnimationFrame(r));
  await new Promise((resolve) => setTimeout(resolve));
};
const get = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;
const all = (selector: string) => Array.from(document.querySelectorAll<HTMLElement>(selector));

const field = (control: string, { label = "Plan", around = "" } = {}) => `<hp-field>
    <hp-field-label>${label}</hp-field-label>
    <hp-field-control>${control}</hp-field-control>
    <hp-field-description>Once a month</hp-field-description>
    <hp-field-error>Choose one</hp-field-error>${around}
  </hp-field>`;

async function mount(html: string) {
  document.body.innerHTML = html;
  await settle();
}

/**
 * Appends to a connected element. While something connects, happy-dom repeats the last answer of
 * querySelectorAll() on the elements around it, unless something is written on them before.
 */
function append(parent: Element, child: Element) {
  parent.toggleAttribute("data-written");
  parent.append(child);
}

const textOf = (element: Element, attribute: string) =>
  (element.getAttribute(attribute) ?? "")
    .split(" ")
    .filter(Boolean)
    .map((id) => document.getElementById(id)?.textContent ?? `no #${id}`);
const nameOf = (element: Element) => textOf(element, "aria-labelledby").join(" ");
const detailsOf = (element: Element) => textOf(element, "aria-describedby").join(" ");
const named = () => all("hp-field-control [aria-labelledby]");

/** Checks that the field names this element, and nothing else. */
function expectControl(element: Element, name = "Plan") {
  expect(named()).toEqual([element]);
  expect(nameOf(element)).toBe(name);
  expect(detailsOf(element)).toBe("Once a month Choose one");
  expect(get("hp-field-label").getAttribute("for")).toBe(element.id);
}

afterEach(() => document.body.replaceChildren());

describe("the control of an hp-field", () => {
  const HIDDEN = `<input type="hidden" name="id">`;
  const RADIOS = `<label><input type="radio" name="p"> A</label><label><input type="radio" name="p"> B</label>`;

  it.each([
    ["a text input after a hidden one", `${HIDDEN}<input type="text">`, "input[type=text]"],
    ["a textarea after a hidden one", `${HIDDEN}<textarea></textarea>`, "textarea"],
    ["a checkbox after a hidden one", `${HIDDEN}<input type="checkbox">`, "input[type=checkbox]"],
    ["hp-checkbox after a hidden one", `${HIDDEN}<hp-checkbox></hp-checkbox>`, "hp-checkbox"],
    ["hp-switch", `<hp-switch></hp-switch>`, "hp-switch"],
    ["the first of two inputs", `<input id="a"><input>`, "#a"],
    [
      "hp-radio-group",
      `<hp-radio-group><hp-radio value="a">A</hp-radio><hp-radio value="b">B</hp-radio></hp-radio-group>`,
      "hp-radio-group",
    ],
    ["hp-slider", `<hp-slider name="s"></hp-slider>`, "[role=slider]"],
    [
      "a single hp-toggle-group",
      `<hp-toggle-group type="single"><hp-toggle value="a">A</hp-toggle></hp-toggle-group>`,
      "hp-toggle-group",
    ],
    [
      "a multiple hp-toggle-group",
      `<hp-toggle-group type="multiple"><hp-toggle value="a">A</hp-toggle></hp-toggle-group>`,
      "hp-toggle-group",
    ],
    ["a radiogroup", `<div role="radiogroup">${RADIOS}</div>`, "[role=radiogroup]"],
    ["a group", `<div role="group">${RADIOS}</div>`, "[role=group]"],
    ["a fieldset", `<fieldset>${RADIOS}</fieldset>`, "fieldset"],
    [
      "a group of one option",
      `<div role="group"><label><input type="checkbox"> A</label></div>`,
      "[role=group]",
    ],
    ["a text field in a frame", `<div role="group"><input><button>x</button></div>`, "input"],
    ["a text field in a disabled fieldset", `<fieldset disabled><input></fieldset>`, "input"],
    ["a component in a frame", `<fieldset><hp-slider></hp-slider></fieldset>`, "[role=slider]"],
    ["hp-pin-input", `<hp-pin-input length="4"></hp-pin-input>`, "hp-pin-input"],
    ["hp-pin-input of one box", `<hp-pin-input length="1"></hp-pin-input>`, "hp-pin-input"],
    [
      "hp-color-picker",
      `<hp-color-picker><hp-color-area></hp-color-area><hp-color-input></hp-color-input></hp-color-picker>`,
      "hp-color-picker",
    ],
    [
      "hp-color-picker with only swatches",
      `<hp-color-picker><hp-color-swatch selectable value="#f00"></hp-color-swatch></hp-color-picker>`,
      "hp-color-picker",
    ],
    [
      "the field of hp-color-picker, if it has only that",
      `<hp-color-picker><hp-color-input></hp-color-input></hp-color-picker>`,
      "hp-color-input input",
    ],
    [
      "hp-select with a group and a field in its list",
      `<hp-select name="s"><hp-select-trigger>A</hp-select-trigger><hp-select-content>
         <div role="group"><input></div><hp-select-item value="a">A</hp-select-item>
       </hp-select-content></hp-select>`,
      "hp-select-trigger",
    ],
    [
      "hp-combobox",
      `<hp-combobox><hp-combobox-input><input></hp-combobox-input><hp-combobox-content>
         <hp-combobox-option value="a">A</hp-combobox-option></hp-combobox-content></hp-combobox>`,
      "input[role=combobox]",
    ],
  ])("is %s", async (_, control, selector) => {
    await mount(field(control));
    expectControl(get(`hp-field-control ${selector}`));
  });

  it("says that a color picker is a group, only while it is the control", async () => {
    await mount(field(`<hp-color-picker><hp-color-area></hp-color-area></hp-color-picker>`));
    const picker = get("hp-color-picker");
    expect(picker.getAttribute("role")).toBe("group");
    get("hp-field-control").replaceChildren(document.createElement("input"));
    await settle();
    expect(picker.hasAttribute("role")).toBe(false);
    expect(picker.hasAttribute("aria-labelledby")).toBe(false);
    expect(picker.hasAttribute("aria-describedby")).toBe(false);
    expect(picker.id).toBe("");
  });

  it("leaves the names of the boxes", async () => {
    await mount(
      field(`<hp-pin-input length="2"></hp-pin-input>`) +
        field(`<hp-color-picker><hp-color-area></hp-color-area></hp-color-picker>`),
    );
    const names = all("hp-field-control input").map((input) => input.getAttribute("aria-label"));
    expect(names).toEqual(["Digit 1", "Digit 2", "Saturation", "Brightness"]);
  });

  it("leaves a fieldset with its legend, and describes it", async () => {
    await mount(field(`<fieldset><legend>Billing</legend>${RADIOS}</fieldset>`));
    const fieldset = get("fieldset");
    expect(named()).toEqual([]);
    expect(detailsOf(fieldset)).toBe("Once a month Choose one");
    expect(get("hp-field-label").getAttribute("for")).toBe(fieldset.id);

    const legend = get("legend");
    legend.remove();
    await settle();
    expectControl(fieldset);
    fieldset.prepend(legend);
    await settle();
    expect(named()).toEqual([]);
  });

  it("is none when there are only hidden inputs", async () => {
    await mount(field(HIDDEN));
    expect(named()).toEqual([]);
    expect(get("input").id).toBe("");
  });
});

describe("a control that changes", () => {
  it("is found when it arrives late, and when another one takes its place", async () => {
    await mount(field(""));
    const holder = get("hp-field-control");
    const first = document.createElement("input");
    holder.append(first);
    await settle();
    expectControl(first);

    const second = document.createElement("textarea");
    first.replaceWith(second);
    await settle();
    expectControl(second);
    expect(first.outerHTML).toBe("<input>");
  });

  it("is found when its role arrives late", async () => {
    await mount(field("<div><span></span></div>"));
    get("span").setAttribute("role", "textbox");
    await settle();
    expectControl(get("span"));
    get("div").setAttribute("role", "radiogroup");
    await settle();
    expectControl(get("div"));
  });

  it("follows a whole new hp-field-control", async () => {
    await mount(field("<input>"));
    const old = get("input");
    const holder = document.createElement("hp-field-control");
    holder.innerHTML = "<textarea></textarea>";
    get("hp-field-control").replaceWith(holder);
    await settle();
    expectControl(get("textarea"));
    expect(old.outerHTML).toBe("<input>");
  });

  it("takes only the links of the field where it is now", async () => {
    await mount(field("<input>", { label: "A" }) + field("", { label: "B" }));
    const input = get("input");
    all("hp-field-control")[1]!.append(input);
    await settle();
    const [first, second] = all("hp-field") as (HTMLElement & { baseId: string })[];
    expect(nameOf(input)).toBe("B");
    expect(input.id).toBe(`${second!.baseId}-control`);

    const other = document.createElement("input");
    all("hp-field-control")[0]!.append(other);
    await settle();
    expect(nameOf(other)).toBe("A");
    expect(other.id).toBe(`${first!.baseId}-control`);
  });

  it("gets its links again when the page writes over them", async () => {
    await mount(field("<input>"));
    get("input").setAttribute("aria-labelledby", "mine");
    get("input").removeAttribute("aria-describedby");
    await settle();
    expect(nameOf(get("input"))).toBe("Plan no #mine");
    expect(detailsOf(get("input"))).toBe("Once a month Choose one");
  });
});

describe("the texts of an hp-field", () => {
  it("links each one while it is there, in the same order", async () => {
    await mount(`<hp-field><hp-field-control><input></hp-field-control></hp-field>`);
    const input = get("input");
    const add = (kind: string, text: string) => {
      const part = document.createElement(`hp-field-${kind}`);
      part.textContent = text;
      append(get("hp-field"), part);
      return part;
    };
    const error = add("error", "Empty");
    expect(detailsOf(input)).toBe("Empty");
    const description = add("description", "Help");
    expect(detailsOf(input)).toBe("Help Empty");
    add("label", "Name");
    expect(nameOf(input)).toBe("Name");

    error.remove();
    expect(detailsOf(input)).toBe("Help");
    description.remove();
    expect(input.hasAttribute("aria-describedby")).toBe(false);
    get("hp-field-label").remove();
    expect(input.hasAttribute("aria-labelledby")).toBe(false);
  });

  it("keeps the ids and the references of the author", async () => {
    await mount(`<p id="title">Title</p><p id="hint">Hint</p><hp-field>
      <hp-field-label id="label" for="other">Name</hp-field-label>
      <hp-field-control><input id="input" aria-labelledby="title" aria-describedby="hint"></hp-field-control>
      <hp-field-error id="error">Empty</hp-field-error>
    </hp-field>`);
    const input = get("#input");
    expect(nameOf(input)).toBe("Name Title");
    expect(detailsOf(input)).toBe("Empty Hint");
    expect(get("#label").getAttribute("for")).toBe("other");
    get("#error").remove();
    get("#label").remove();
    expect(nameOf(input)).toBe("Title");
    expect(detailsOf(input)).toBe("Hint");
  });

  it("does not say twice the hp-label that is in its label", async () => {
    await mount(field(`<input id="a">`, { label: `<hp-label for="a">Plan</hp-label>` }));
    expectControl(get("#a"));
    // The label writes it again when its `for` changes.
    get("#a").setAttribute("aria-labelledby", get("hp-label").id);
    await settle();
    expectControl(get("#a"));
  });

  it("does not say twice its label when a label around the field names the control", async () => {
    await mount(`<label id="around">${field(`<input aria-labelledby="around">`)}</label>`);
    expectControl(get("input"));
  });

  it("works with no label, and keeps the name that the page gives", async () => {
    const control = `<input id="a" aria-labelledby="title">`;
    document.body.innerHTML = `<p id="title">Title</p><hp-field>
      <hp-field-control>${control}</hp-field-control><hp-field-error>Empty</hp-field-error></hp-field>`;
    expect(() =>
      (get("hp-field") as HTMLElement & { notifyControl(): void }).notifyControl(),
    ).not.toThrow();
    await settle();
    expect(nameOf(get("#a"))).toBe("Title");
    expect(detailsOf(get("#a"))).toBe("Empty");
  });

  it("gives the id to the first error only", async () => {
    await mount(field("<input>", { around: "<hp-field-error>Too short</hp-field-error>" }));
    const [first, second] = all("hp-field-error");
    expect(second!.id).toBe("");
    first!.remove();
    expect(detailsOf(get("input"))).toBe("Once a month Too short");
  });

  it("keeps the label of an hp-slider next to its own", async () => {
    await mount(field(`<hp-slider label="Left"></hp-slider>`, { label: "Volume" }));
    const thumb = get("[role=slider]");
    expect(nameOf(thumb)).toBe("Volume Left");
    (get("hp-slider") as HTMLElement & { label: string }).label = "";
    await settle();
    expect(nameOf(thumb)).toBe("Volume");
    (get("hp-slider") as HTMLElement & { label: string }).label = "Right";
    await settle();
    expect(nameOf(thumb)).toBe("Volume Right");
  });

  it("names a fieldset with its legend too", async () => {
    await mount(
      field(`<hp-fieldset><hp-fieldset-legend>Monthly</hp-fieldset-legend>
        <input type="radio"><input type="radio"></hp-fieldset>`),
    );
    expect(nameOf(get("hp-fieldset"))).toBe("Plan Monthly");
    get("hp-fieldset-legend").remove();
    expect(nameOf(get("hp-fieldset"))).toBe("Plan");
  });
});

describe("copies and nested fields", () => {
  it("gives a copy its own ids and links", async () => {
    await mount(field("<input>"));
    const before = get("hp-field").outerHTML;
    const copy = get("hp-field").cloneNode(true) as HTMLElement & { baseId: string };
    document.body.append(copy);
    await settle();
    expect(get("hp-field").outerHTML).toBe(before);
    const input = copy.querySelector("input")!;
    expect(input.id).toBe(`${copy.baseId}-control`);
    expect(copy.querySelector("hp-field-label")!.getAttribute("for")).toBe(input.id);
    expect(input.getAttribute("aria-labelledby")).toBe(`${copy.baseId}-label`);
    expect(input.getAttribute("aria-describedby")).toBe(
      `${copy.baseId}-description ${copy.baseId}-error`,
    );
  });

  it.each(["before", "after"])("does not mix with a field that comes %s its parts", async (at) => {
    const inner = `<hp-field id="inner"><hp-field-label>Inner</hp-field-label>
      <hp-field-control><input id="b"></hp-field-control></hp-field>`;
    await mount(`<hp-field id="outer">${at === "before" ? inner : ""}
      <hp-field-label>Outer</hp-field-label>
      <hp-field-control>${at === "before" ? inner.replaceAll(/"(inner|b)"/g, '"$12"') : ""}<input id="a"></hp-field-control>
      ${at === "after" ? inner : ""}</hp-field>`);
    expect(nameOf(get("#a"))).toBe("Outer");
    expect(nameOf(get("#b"))).toBe("Inner");
    expect(get("#inner").hasAttribute("aria-labelledby")).toBe(false);
  });
});

describe("a click on hp-field-label", () => {
  const click = (selector = "hp-field-label") => get(selector).click();

  it("focuses a text input", async () => {
    await mount(field("<input>"));
    click();
    expect(document.activeElement).toBe(get("input"));
  });

  it("changes a checkbox once", async () => {
    await mount(field("<hp-checkbox></hp-checkbox>"));
    const heard = vi.fn();
    get("hp-checkbox").addEventListener("hp-change", heard);
    click();
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it("focuses an hp-select and an hp-slider, and the select stays closed", async () => {
    await mount(
      field(`<hp-select><hp-select-trigger>A</hp-select-trigger>
        <hp-select-content></hp-select-content></hp-select>`),
    );
    click();
    expect(document.activeElement).toBe(get("hp-select-trigger"));
    expect(get("hp-select-trigger").getAttribute("aria-expanded")).toBe("false");

    await mount(field("<hp-slider></hp-slider>"));
    click();
    expect(document.activeElement).toBe(get("[role=slider]"));
  });

  it("selects nothing in a radio group", async () => {
    await mount(field(`<hp-radio-group><hp-radio value="a">A</hp-radio></hp-radio-group>`));
    click();
    expect(get("hp-radio").getAttribute("aria-checked")).toBe("false");
  });

  it("leaves what is pressed inside of it, and a click that the page cancels", async () => {
    await mount(field("<input>", { label: `Plan <button>?</button><i>!</i>` }));
    click("button");
    expect(document.activeElement).not.toBe(get("input"));
    get("i").addEventListener("click", (event) => event.preventDefault());
    click("i");
    expect(document.activeElement).not.toBe(get("input"));
  });

  it("does not answer twice with a label around it, or with the control inside", async () => {
    const heard = vi.fn();
    await mount(`<hp-field><hp-field-label>Accept
      <hp-field-control><hp-checkbox></hp-checkbox></hp-field-control></hp-field-label></hp-field>`);
    get("hp-checkbox").addEventListener("hp-change", heard);
    click("hp-checkbox");
    expect(heard).toHaveBeenCalledTimes(1);
  });
});
