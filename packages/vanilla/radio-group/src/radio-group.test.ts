import { expect, test, beforeEach, describe, it } from "vitest";
import "./index.js";
import type { HeadlessRadioGroup, HeadlessRadio } from "./radio-group.js";

describe("hp-radio-group", () => {
  let group: HeadlessRadioGroup;

  beforeEach(async () => {
    document.body.innerHTML = `
      <hp-radio-group value="r1">
        <hp-radio value="r1" id="r1"></hp-radio>
        <hp-radio value="r2" id="r2"></hp-radio>
        <hp-radio value="r3" id="r3"></hp-radio>
      </hp-radio-group>
    `;
    group = document.querySelector("hp-radio-group") as HeadlessRadioGroup;
    // Wait for double requestAnimationFrame sync
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });

  test("should initialize with correct role", () => {
    expect(group.getAttribute("role")).toBe("radiogroup");
  });

  test("should sync initial value with radios", () => {
    const r1 = document.getElementById("r1") as HeadlessRadio;
    const r2 = document.getElementById("r2") as HeadlessRadio;
    expect(r1.checked).toBe(true);
    expect(r2.checked).toBe(false);
  });

  test("should change value on radio click", () => {
    const r2 = document.getElementById("r2") as HeadlessRadio;
    r2.click();
    expect(group.value).toBe("r2");
    expect(r2.checked).toBe(true);
  });

  test("should handle keyboard navigation (ArrowDown)", () => {
    const r1 = document.getElementById("r1") as HeadlessRadio;
    const r2 = document.getElementById("r2") as HeadlessRadio;

    r1.focus();
    const event = new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true });
    r1.dispatchEvent(event);

    expect(group.value).toBe("r2");
    expect(r2.checked).toBe(true);
    expect(document.activeElement).toBe(r2);
  });

  test("should wrap keyboard navigation (End to Home)", () => {
    const r1 = document.getElementById("r1") as HeadlessRadio;
    const r3 = document.getElementById("r3") as HeadlessRadio;

    r3.focus();
    const event = new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true });
    r3.dispatchEvent(event);

    expect(group.value).toBe("r1");
    expect(r1.checked).toBe(true);
    expect(document.activeElement).toBe(r1);
  });
});

describe("Space on a radio", () => {
  const frames = () =>
    new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

  async function mount(groupAttrs = "", firstRadioAttrs = "") {
    document.body.innerHTML = `
      <hp-radio-group ${groupAttrs}>
        <hp-radio value="a" ${firstRadioAttrs}></hp-radio>
        <hp-radio value="b"></hp-radio>
      </hp-radio-group>`;
    await frames();
    const group = document.querySelector("hp-radio-group") as HeadlessRadioGroup;
    const [a, b] = document.querySelectorAll<HeadlessRadio>("hp-radio");
    const changes: string[] = [];
    group.addEventListener("hp-change", (e) => changes.push((e as CustomEvent).detail.value));
    return { group, a, b, changes };
  }

  function pressSpace(radio: HeadlessRadio) {
    const event = new KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true });
    radio.dispatchEvent(event);
    return event;
  }

  it("checks the focused radio, emits one hp-change and is cancelled", async () => {
    const { group, a, b, changes } = await mount();
    a.focus();
    const event = pressSpace(a);
    expect(group.value).toBe("a");
    expect([a.checked, b.checked]).toEqual([true, false]);
    expect([a.getAttribute("aria-checked"), a.getAttribute("tabindex")]).toEqual(["true", "0"]);
    expect(changes).toEqual(["a"]);
    expect(event.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(a);
  });

  it("checks a focused radio that is not the checked one", async () => {
    const { group, a, b, changes } = await mount(`value="a"`);
    b.focus();
    pressSpace(b);
    expect(group.value).toBe("b");
    expect([a.checked, b.checked]).toEqual([false, true]);
    expect(changes).toEqual(["b"]);
  });

  it("on the checked radio is cancelled and emits nothing", async () => {
    const { group, a, changes } = await mount(`value="a"`);
    a.focus();
    const event = pressSpace(a);
    expect(group.value).toBe("a");
    expect(changes).toEqual([]);
    expect(event.defaultPrevented).toBe(true);
  });

  it("changes nothing on a disabled radio", async () => {
    const { group, a, changes } = await mount("", "disabled");
    pressSpace(a);
    expect(group.value).toBe("");
    expect(a.checked).toBe(false);
    expect(changes).toEqual([]);
  });

  it("changes nothing in a disabled group", async () => {
    const { group, a, changes } = await mount("disabled");
    pressSpace(a);
    expect(group.value).toBe("");
    expect(a.checked).toBe(false);
    expect(changes).toEqual([]);
  });
});

describe("radios added or removed after the group is connected", () => {
  const frames = () =>
    new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  const html = (...values: string[]) =>
    values.map((value) => `<hp-radio value="${value}"></hp-radio>`).join("");
  const radios = () => [...document.querySelectorAll<HeadlessRadio>("hp-radio")];
  const valuesOf = (list: HeadlessRadio[]) => list.map((radio) => radio.value);
  const checked = () => valuesOf(radios().filter((radio) => radio.checked));
  const ariaChecked = () =>
    valuesOf(radios().filter((radio) => radio.getAttribute("aria-checked") === "true"));
  const tabStops = () =>
    valuesOf(radios().filter((radio) => radio.getAttribute("tabindex") === "0"));

  async function mount(groupAttrs: string, ...values: string[]) {
    document.body.innerHTML = `<hp-radio-group ${groupAttrs}>${html(...values)}</hp-radio-group>`;
    await frames();
    const group = document.querySelector("hp-radio-group") as HeadlessRadioGroup;
    const changes: string[] = [];
    group.addEventListener("hp-change", (e) => changes.push((e as CustomEvent).detail.value));
    return { group, changes };
  }

  it("checks a radio added from markup with the value of the group", async () => {
    const { group, changes } = await mount(`value="c"`, "a", "b");
    expect(tabStops()).toEqual(["a"]);
    group.insertAdjacentHTML("beforeend", html("c"));
    expect(checked()).toEqual(["c"]);
    expect(ariaChecked()).toEqual(["c"]);
    expect(tabStops()).toEqual(["c"]);
    expect(group.value).toBe("c");
    expect(changes).toEqual([]);
  });

  it.each([
    ["an attribute", (radio: HeadlessRadio) => radio.setAttribute("value", "c")],
    ["a property", (radio: HeadlessRadio) => (radio.value = "c")],
  ])("checks a created radio whose value is set as %s before it is added", async (_, setValue) => {
    const { group } = await mount(`value="c"`, "a", "b");
    const radio = document.createElement("hp-radio") as HeadlessRadio;
    setValue(radio);
    group.append(radio);
    expect(radio.checked).toBe(true);
    expect([radio.getAttribute("aria-checked"), radio.getAttribute("tabindex")]).toEqual([
      "true",
      "0",
    ]);
    expect(radios().map((r) => r.getAttribute("tabindex"))).toEqual(["-1", "-1", "0"]);
  });

  // The order of a framework that inserts the element and then binds its properties
  it("checks a created radio whose value is set right after it is added", async () => {
    const { group } = await mount(`value="c"`, "a", "b");
    const radio = document.createElement("hp-radio") as HeadlessRadio;
    group.append(radio);
    radio.value = "c";
    expect(radio.checked).toBe(true);
    expect(radios().map((r) => r.getAttribute("tabindex"))).toEqual(["-1", "-1", "0"]);
  });

  it("unchecks a radio that gets another value right after it is added", async () => {
    const { group } = await mount("", "a", "b");
    const radio = document.createElement("hp-radio") as HeadlessRadio;
    group.append(radio);
    radio.value = "c";
    expect(radio.checked).toBe(false);
    expect(radio.getAttribute("aria-checked")).toBe("false");
    expect(radios().map((r) => r.getAttribute("tabindex"))).toEqual(["0", "-1", "-1"]);
  });

  it("leaves a radio added with another value unchecked and out of the tab order", async () => {
    const { group, changes } = await mount(`value="b"`, "a", "b");
    group.insertAdjacentHTML("afterbegin", html("c"));
    expect(checked()).toEqual(["b"]);
    expect(radios().map((r) => r.getAttribute("tabindex"))).toEqual(["-1", "-1", "0"]);
    expect(changes).toEqual([]);
  });

  // Two radios at once: inside the connectedCallback of the first child of a group that
  // had no radios, happy-dom still answers querySelectorAll() from its cache.
  it("gives the tab stop to the first radio of a group that connected empty", async () => {
    const { group } = await mount("");
    group.insertAdjacentHTML("beforeend", html("a", "b"));
    expect(tabStops()).toEqual(["a"]);
    group.insertAdjacentHTML("afterbegin", html("c"));
    expect(radios().map((r) => r.getAttribute("tabindex"))).toEqual(["0", "-1", "-1"]);
    expect(checked()).toEqual([]);
  });

  it("checks the radios appended to a group that connected empty", async () => {
    const group = document.createElement("hp-radio-group") as HeadlessRadioGroup;
    group.value = "b";
    document.body.replaceChildren(group);
    await frames();
    for (const value of ["a", "b", "c"]) {
      const radio = document.createElement("hp-radio") as HeadlessRadio;
      radio.value = value;
      group.append(radio);
    }
    expect(checked()).toEqual(["b"]);
    expect(radios().map((r) => r.getAttribute("tabindex"))).toEqual(["-1", "0", "-1"]);
  });

  it("checks a radio added inside a wrapper", async () => {
    document.body.innerHTML = `<hp-radio-group value="b"><div></div></hp-radio-group>`;
    await frames();
    (document.querySelector("div") as HTMLElement).innerHTML = html("a", "b");
    expect(checked()).toEqual(["b"]);
    expect(tabStops()).toEqual(["b"]);
  });

  it("keeps the checked radio and one tab stop when the radios are replaced", async () => {
    const { group, changes } = await mount(`value="b"`, "a", "b");
    const old = radios();
    group.innerHTML = html("a", "b");
    expect(radios()).not.toContain(old[0]);
    expect(checked()).toEqual(["b"]);
    expect(ariaChecked()).toEqual(["b"]);
    expect(radios().map((r) => r.getAttribute("tabindex"))).toEqual(["-1", "0"]);
    expect(group.value).toBe("b");
    expect(changes).toEqual([]);
  });

  it("moves the tab stop to the first usable radio when the checked one is removed", async () => {
    const { group, changes } = await mount(`value="b"`, "a", "b", "c");
    radios()[1].remove();
    expect(checked()).toEqual([]);
    expect(radios().map((r) => r.getAttribute("tabindex"))).toEqual(["0", "-1"]);
    expect(group.value).toBe("b");
    expect(changes).toEqual([]);
  });

  it("skips a disabled radio when the checked one is removed", async () => {
    await mount(`value="b"`, "a", "b", "c");
    const [a, b] = radios();
    a.disabled = true;
    b.remove();
    expect(radios().map((r) => r.getAttribute("tabindex"))).toEqual([null, "0"]);
  });

  it("moves the tab stop when the radio that holds it with nothing checked is removed", async () => {
    await mount("", "a", "b", "c");
    expect(tabStops()).toEqual(["a"]);
    radios()[0].remove();
    expect(radios().map((r) => r.getAttribute("tabindex"))).toEqual(["0", "-1"]);
  });

  it("moves the tab stop when a wrapper with the checked radio is removed", async () => {
    document.body.innerHTML = `<hp-radio-group value="b">${html("a")}<div>${html("b")}</div>${html("c")}</hp-radio-group>`;
    await frames();
    (document.querySelector("div") as HTMLElement).remove();
    expect(radios().map((r) => r.getAttribute("tabindex"))).toEqual(["0", "-1"]);
  });

  it("keeps one tab stop when a radio is moved inside its group", async () => {
    const { group } = await mount("", "a", "b", "c");
    group.append(radios()[0]);
    expect(valuesOf(radios())).toEqual(["b", "c", "a"]);
    expect(radios().map((r) => r.getAttribute("tabindex"))).toEqual(["0", "-1", "-1"]);
    group.value = "c";
    group.prepend(radios()[1]);
    expect(checked()).toEqual(["c"]);
    expect(radios().map((r) => r.getAttribute("tabindex"))).toEqual(["0", "-1", "-1"]);
  });

  it("checks again a removed radio that is added back", async () => {
    const { group } = await mount(`value="b"`, "a", "b");
    const b = radios()[1];
    b.remove();
    expect(tabStops()).toEqual(["a"]);
    group.prepend(b);
    expect(checked()).toEqual(["b"]);
    expect(radios().map((r) => r.getAttribute("tabindex"))).toEqual(["0", "-1"]);
  });

  it("syncs both groups when a radio moves from one to the other", async () => {
    document.body.innerHTML = `
      <hp-radio-group id="from" value="b">${html("a", "b")}</hp-radio-group>
      <hp-radio-group id="to" value="b">${html("c")}</hp-radio-group>`;
    await frames();
    const [from, to] = document.querySelectorAll<HeadlessRadioGroup>("hp-radio-group");
    to.append(from.querySelectorAll("hp-radio")[1]);
    const tabindexes = (group: HeadlessRadioGroup) =>
      [...group.querySelectorAll("hp-radio")].map((radio) => radio.getAttribute("tabindex"));
    expect(tabindexes(from)).toEqual(["0"]);
    expect(tabindexes(to)).toEqual(["-1", "0"]);
    expect(checked()).toEqual(["b"]);
  });
});

describe("state assigned as properties", () => {
  function mount() {
    const radios = ["a", "b", "c"].map((value) =>
      Object.assign(document.createElement("hp-radio") as any, { value, disabled: value === "c" }),
    );
    const group = document.createElement("hp-radio-group") as any;
    group.append(...radios);
    group.value = "a";
    document.body.replaceChildren(group);
    return { group, radios };
  }
  const attributes = (elements: HTMLElement[], name: string) =>
    elements.map((el) => el.getAttribute(name));

  it("checks the radio when value changes", () => {
    const { group, radios } = mount();
    expect(attributes(radios, "aria-checked")).toEqual(["true", "false", "false"]);
    group.value = "b";
    expect(attributes(radios, "aria-checked")).toEqual(["false", "true", "false"]);
    expect(attributes(radios, "tabindex")).toEqual(["-1", "0", null]);
  });

  it("disables the radios and enables again only those it disabled", () => {
    const { group, radios } = mount();
    group.disabled = true;
    expect(attributes(radios, "aria-disabled")).toEqual(["true", "true", "true"]);
    group.disabled = false;
    expect(attributes(radios, "aria-disabled")).toEqual([null, null, "true"]);
    expect(attributes(radios, "tabindex")).toEqual(["0", "-1", null]);
  });

  it("updates ARIA when orientation and required change", () => {
    const { group } = mount();
    group.orientation = "horizontal";
    group.required = true;
    expect(group.getAttribute("aria-orientation")).toBe("horizontal");
    expect(group.getAttribute("aria-required")).toBe("true");
  });
});
