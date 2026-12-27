import { afterEach, beforeEach, describe, expect, it } from "vitest";
import "./index.js";
import type { HeadlessRadio, HeadlessRadioGroup } from "./radio-group.js";

const settle = () => new Promise((resolve) => setTimeout(resolve, 40));
const get = <T extends HTMLElement = HeadlessRadio>(id: string) => document.getElementById(id) as T;
const radio = (id: string, value = id) => `<hp-radio id="${id}" value="${value}"></hp-radio>`;
const checked = (...ids: string[]) => ids.filter((id) => get(id).checked);
const press = (id: string, key: string) =>
  get(id).dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
const tabStops = () =>
  [...document.querySelectorAll("hp-radio")]
    .filter((el) => el.getAttribute("tabindex") === "0")
    .map((el) => el.id);

/** Records the id of the element that each event of the given type comes from. */
function sources(target: EventTarget, type: string) {
  const ids: string[] = [];
  target.addEventListener(type, (e) => ids.push((e.target as Element).id));
  return ids;
}

const ALL = ["a", "b", "outer-same", "x", "y", "inner-same"];

afterEach(() => (document.body.innerHTML = ""));

describe("hp-radio-group inside another one", () => {
  let outer: HeadlessRadioGroup;
  let inner: HeadlessRadioGroup;

  // Both groups have a radio with the value "same"
  beforeEach(async () => {
    document.body.innerHTML = `
      <hp-radio-group id="outer" value="a">
        ${radio("a")}${radio("b")}
        <div><hp-radio-group id="inner" value="y">
          ${radio("x")}${radio("y")}${radio("inner-same", "same")}
        </hp-radio-group></div>
        ${radio("outer-same", "same")}
      </hp-radio-group>`;
    outer = get<HeadlessRadioGroup>("outer");
    inner = get<HeadlessRadioGroup>("inner");
    await settle();
  });

  it("starts with the state of each group", () => {
    expect(checked(...ALL)).toEqual(["a", "y"]);
    expect(tabStops()).toEqual(["a", "y"]);
  });

  it("a click changes only the group of the radio", () => {
    get("b").click();
    expect([outer.value, inner.value]).toEqual(["b", "y"]);
    expect(checked(...ALL)).toEqual(["b", "y"]);
    get("x").click();
    expect([outer.value, inner.value]).toEqual(["b", "x"]);
    expect(checked(...ALL)).toEqual(["b", "x"]);
    get("inner-same").click();
    expect([outer.value, inner.value]).toEqual(["b", "same"]);
    expect(checked(...ALL)).toEqual(["b", "inner-same"]);
    expect(tabStops()).toEqual(["b", "inner-same"]);
  });

  it("ancestors see each event once, from the group that changed", () => {
    const selects = sources(document.body, "hp-radio-select");
    const changes = sources(document.body, "hp-change");
    const outerChanges = sources(outer, "hp-change");
    get("x").click();
    expect(selects).toEqual(["x"]);
    expect(changes).toEqual(["inner"]);
    // It bubbles through the outer group, which does not answer with its own
    expect(outerChanges).toEqual(["inner"]);
    get("b").click();
    expect(selects).toEqual(["x", "b"]);
    expect(changes).toEqual(["inner", "outer"]);
  });

  it("a value set on one group leaves the other alone", () => {
    outer.value = "same";
    expect(checked(...ALL)).toEqual(["outer-same", "y"]);
    expect(tabStops()).toEqual(["y", "outer-same"]);
    inner.value = "x";
    expect(checked(...ALL)).toEqual(["outer-same", "x"]);
    inner.setAttribute("value", "same");
    expect(checked(...ALL)).toEqual(["outer-same", "inner-same"]);
    outer.value = "";
    expect(checked(...ALL)).toEqual(["inner-same"]);
    expect(tabStops()).toEqual(["a", "inner-same"]);
  });

  it("the arrow keys of the inner group stay in it", () => {
    const changes = sources(document.body, "hp-change");
    get("y").focus();
    press("y", "ArrowDown");
    expect(document.activeElement).toBe(get("inner-same"));
    press("inner-same", "ArrowDown");
    expect(document.activeElement).toBe(get("x"));
    press("x", "ArrowUp");
    expect(document.activeElement).toBe(get("inner-same"));
    expect([outer.value, inner.value]).toEqual(["a", "same"]);
    expect(checked(...ALL)).toEqual(["a", "inner-same"]);
    expect(changes).toEqual(["inner", "inner", "inner"]);
  });

  it("the arrow keys of the outer group skip the inner radios", () => {
    const changes = sources(document.body, "hp-change");
    get("b").focus();
    press("b", "ArrowDown");
    expect(document.activeElement).toBe(get("outer-same"));
    press("outer-same", "ArrowRight");
    expect(document.activeElement).toBe(get("a"));
    press("a", "ArrowLeft");
    expect(document.activeElement).toBe(get("outer-same"));
    expect([outer.value, inner.value]).toEqual(["same", "y"]);
    expect(checked(...ALL)).toEqual(["outer-same", "y"]);
    expect(changes).toEqual(["outer", "outer", "outer"]);
  });

  it("Home and End go to the ends of the group of the radio", () => {
    get("y").focus();
    press("y", "End");
    expect(document.activeElement).toBe(get("inner-same"));
    press("inner-same", "Home");
    expect(document.activeElement).toBe(get("x"));
    expect([outer.value, inner.value]).toEqual(["a", "x"]);
    get("b").focus();
    press("b", "End");
    expect(document.activeElement).toBe(get("outer-same"));
    press("outer-same", "Home");
    expect(document.activeElement).toBe(get("a"));
    expect([outer.value, inner.value]).toEqual(["a", "x"]);
  });

  it("disabling the outer group disables the inner radios too", () => {
    outer.disabled = true;
    for (const id of ALL) {
      expect(get(id).disabled).toBe(true);
      expect(get(id).getAttribute("aria-disabled")).toBe("true");
      expect(get(id).hasAttribute("tabindex")).toBe(false);
    }
    get("x").click();
    get("y").focus();
    press("y", "ArrowDown");
    expect([outer.value, inner.value]).toEqual(["a", "y"]);
    outer.disabled = false;
    expect(ALL.filter((id) => get(id).disabled)).toEqual([]);
    expect(checked(...ALL)).toEqual(["a", "y"]);
    expect(tabStops()).toEqual(["a", "y"]);
  });

  it("disabling the inner group leaves the outer radios enabled", () => {
    inner.disabled = true;
    expect(ALL.filter((id) => get(id).disabled)).toEqual(["x", "y", "inner-same"]);
    expect(tabStops()).toEqual(["a"]);
    get("b").click();
    expect([outer.value, inner.value]).toEqual(["b", "y"]);
  });

  it("a radio added later belongs to the group it is added to", async () => {
    inner.insertAdjacentHTML("beforeend", radio("inner-a", "a"));
    outer.insertAdjacentHTML("beforeend", radio("outer-y", "y"));
    await settle();
    outer.value = "y";
    expect(checked(...ALL, "inner-a", "outer-y")).toEqual(["y", "outer-y"]);
    inner.value = "a";
    expect(checked(...ALL, "inner-a", "outer-y")).toEqual(["inner-a", "outer-y"]);
    get("inner-a").focus();
    press("inner-a", "ArrowDown");
    expect(document.activeElement).toBe(get("x"));
    expect([outer.value, inner.value]).toEqual(["y", "x"]);
  });

  it("a radio added later is checked against the value of its own group", () => {
    // "a" is the value of the outer group and "y" the one of the inner group
    inner.insertAdjacentHTML("beforeend", radio("inner-a", "a"));
    outer.insertAdjacentHTML("beforeend", radio("outer-y", "y"));
    expect(checked(...ALL, "inner-a", "outer-y")).toEqual(["a", "y"]);
    expect(tabStops()).toEqual(["a", "y"]);
    get("y").remove();
    inner.insertAdjacentHTML("afterbegin", radio("late-y", "y"));
    get("a").remove();
    outer.insertAdjacentHTML("beforeend", radio("late-a", "a"));
    expect(checked("b", "outer-same", "x", "inner-same", "late-y", "late-a")).toEqual([
      "late-y",
      "late-a",
    ]);
    expect(tabStops()).toEqual(["late-y", "late-a"]);
    expect([outer.value, inner.value]).toEqual(["a", "y"]);
  });

  it("removing a checked radio moves the tab stop of its own group only", () => {
    get("y").remove();
    expect(tabStops()).toEqual(["a", "x"]);
    get("a").remove();
    expect(tabStops()).toEqual(["b", "x"]);
    expect(checked("b", "outer-same", "x", "inner-same")).toEqual([]);
  });

  it("Space checks the focused radio in its own group only", () => {
    const changes = sources(document.body, "hp-change");
    get("inner-same").focus();
    press("inner-same", " ");
    expect([outer.value, inner.value]).toEqual(["a", "same"]);
    expect(checked(...ALL)).toEqual(["a", "inner-same"]);
    get("b").focus();
    press("b", " ");
    expect([outer.value, inner.value]).toEqual(["b", "same"]);
    expect(checked(...ALL)).toEqual(["b", "inner-same"]);
    expect(changes).toEqual(["inner", "outer"]);
  });

  it("removing the checked inner radio leaves the outer group alone", () => {
    get("y").remove();
    inner.value = "";
    expect(checked("a", "b", "outer-same", "x", "inner-same")).toEqual(["a"]);
    expect(tabStops()).toEqual(["a", "x"]);
    expect(outer.value).toBe("a");
  });

  it("a group added later keeps its own state", async () => {
    outer.insertAdjacentHTML(
      "beforeend",
      `<hp-radio-group id="late" value="b">${radio("late-a", "a")}${radio("late-b", "b")}</hp-radio-group>`,
    );
    await settle();
    expect(checked("a", "late-a", "late-b")).toEqual(["a", "late-b"]);
    get("late-a").click();
    expect([outer.value, get<HeadlessRadioGroup>("late").value]).toEqual(["a", "a"]);
    get("b").click();
    expect(checked("a", "b", "late-a", "late-b")).toEqual(["b", "late-a"]);
  });
});

describe("tab stop of nested groups with nothing checked", () => {
  // The inner group comes before the radios of the outer one
  beforeEach(async () => {
    document.body.innerHTML = `
      <hp-radio-group id="outer">
        <hp-radio-group id="inner">${radio("x")}${radio("y")}</hp-radio-group>
        ${radio("a")}${radio("b")}
      </hp-radio-group>`;
    await settle();
  });

  it("is the first usable radio of each group", () => {
    expect(tabStops()).toEqual(["x", "a"]);
    get("x").disabled = true;
    expect(tabStops()).toEqual(["y", "a"]);
    get("a").disabled = true;
    expect(tabStops()).toEqual(["y", "b"]);
  });

  it("comes back in both groups when the outer one is enabled again", () => {
    const outer = get<HeadlessRadioGroup>("outer");
    outer.disabled = true;
    expect(tabStops()).toEqual([]);
    outer.disabled = false;
    expect(tabStops()).toEqual(["x", "a"]);
  });
});

describe("nested groups built before they are connected", () => {
  it("keep the value assigned to each one as a property", () => {
    const make = (id: string, value: string) =>
      Object.assign(document.createElement("hp-radio") as HeadlessRadio, { id, value });
    const inner = document.createElement("hp-radio-group") as HeadlessRadioGroup;
    inner.append(make("x", "x"), make("inner-same", "same"));
    inner.value = "same";
    const outer = document.createElement("hp-radio-group") as HeadlessRadioGroup;
    outer.append(make("a", "a"), inner, make("outer-same", "same"));
    outer.value = "a";
    document.body.append(outer);
    expect(checked("a", "x", "inner-same", "outer-same")).toEqual(["a", "inner-same"]);
    expect(tabStops()).toEqual(["a", "inner-same"]);
    outer.value = "same";
    expect(checked("a", "x", "inner-same", "outer-same")).toEqual(["inner-same", "outer-same"]);
  });
});

describe("hp-radio-group in the shadow root of a wrapper inside another one", () => {
  it("keeps its selection to itself", async () => {
    document.body.innerHTML = `<hp-radio-group id="outer" value="a">${radio("a")}<div id="host"></div></hp-radio-group>`;
    const root = get("host").attachShadow({ mode: "open" });
    root.innerHTML = `<hp-radio-group>${radio("s")}</hp-radio-group>`;
    await settle();
    (root.querySelector("hp-radio") as HeadlessRadio).click();
    expect((root.querySelector("hp-radio-group") as HeadlessRadioGroup).value).toBe("s");
    expect(get<HeadlessRadioGroup>("outer").value).toBe("a");
    expect(get("a").checked).toBe(true);
  });
});

describe("hp-radio-group whose radio cannot be traced back to it", () => {
  it("keeps the selection of a radio that its listener replaces", async () => {
    document.body.innerHTML = `<hp-radio-group id="outer" value="a">${radio("a")}
      <hp-radio-group id="inner" value="y">${radio("x")}${radio("y")}</hp-radio-group>
    </hp-radio-group>`;
    await settle();
    const [outer, inner] = [get<HeadlessRadioGroup>("outer"), get<HeadlessRadioGroup>("inner")];
    // Like a framework that renders the radios again when the value changes
    inner.addEventListener("hp-change", () => (inner.innerHTML = radio("x") + radio("y")));
    const changes = sources(document.body, "hp-change");
    get("x").click();
    expect([outer.value, inner.value]).toEqual(["a", "x"]);
    expect(get("a").checked).toBe(true);
    expect(changes).toEqual(["inner"]);
  });

  it("keeps the selection of a radio in the shadow root of a wrapper", async () => {
    document.body.innerHTML = `<hp-radio-group id="outer" value="a">${radio("a")}
      <hp-radio-group id="inner"><div id="host"></div></hp-radio-group>
    </hp-radio-group>`;
    const root = get("host").attachShadow({ mode: "open" });
    root.innerHTML = radio("s");
    await settle();
    const changes = sources(document.body, "hp-change");
    (root.querySelector("hp-radio") as HeadlessRadio).click();
    expect(get<HeadlessRadioGroup>("inner").value).toBe("s");
    expect(get<HeadlessRadioGroup>("outer").value).toBe("a");
    expect(get("a").checked).toBe(true);
    expect(changes).toEqual(["inner"]);
  });
});

describe("hp-radio-group that is not nested", () => {
  it("still drives radios wrapped in other elements", async () => {
    document.body.innerHTML = `<hp-radio-group id="group" value="a">
      <div><x-wrapper>${radio("a")}</x-wrapper></div>${radio("b")}</hp-radio-group>`;
    await settle();
    expect(checked("a", "b")).toEqual(["a"]);
    get("b").click();
    get("a").click();
    expect(get<HeadlessRadioGroup>("group").value).toBe("a");
    get("a").focus();
    press("a", "ArrowDown");
    expect(document.activeElement).toBe(get("b"));
    get<HeadlessRadioGroup>("group").disabled = true;
    expect(get("a").disabled).toBe(true);
  });

  it("still takes the selection of a radio in the shadow root of a wrapper", async () => {
    document.body.innerHTML = `<hp-radio-group id="group"><div id="host"></div></hp-radio-group>`;
    const root = get("host").attachShadow({ mode: "open" });
    root.innerHTML = radio("s");
    await settle();
    (root.querySelector("hp-radio") as HeadlessRadio).click();
    expect(get<HeadlessRadioGroup>("group").value).toBe("s");
  });
});
