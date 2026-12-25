import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import "./index.js";
import type { HeadlessToggleGroup, HeadlessToggle } from "./toggle-group.js";

const settle = () => new Promise((resolve) => setTimeout(resolve, 80));
const get = <T extends HTMLElement = HeadlessToggle>(id: string) =>
  document.getElementById(id) as T;
const toggle = (id: string, value = id) => `<hp-toggle id="${id}" value="${value}"></hp-toggle>`;
const states = (...ids: string[]) => ids.map((id) => get(id).getAttribute("data-state"));

/** Records the id of the element that each event of the given type comes from. */
function sources(target: EventTarget, type: string) {
  const ids: string[] = [];
  target.addEventListener(type, (e) => ids.push((e.target as Element).id));
  return ids;
}

afterEach(() => {
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

describe("hp-toggle-group inside another one", () => {
  let outer: HeadlessToggleGroup;
  let inner: HeadlessToggleGroup;

  // Both groups have a toggle with the value "same"
  beforeEach(async () => {
    document.body.innerHTML = `
      <hp-toggle-group id="outer" type="multiple">
        ${toggle("a")}${toggle("outer-same", "same")}
        <div><hp-toggle-group id="inner" type="multiple" value="n">
          ${toggle("n")}${toggle("inner-same", "same")}
        </hp-toggle-group></div>
      </hp-toggle-group>`;
    outer = get<HeadlessToggleGroup>("outer");
    inner = get<HeadlessToggleGroup>("inner");
    await settle();
  });

  it("starts with the state of each group", () => {
    expect(states("a", "outer-same", "n", "inner-same")).toEqual(["off", "off", "on", "off"]);
  });

  it("a click changes only the group of the toggle", () => {
    get("inner-same").click();
    expect(inner.value).toEqual(["n", "same"]);
    expect(outer.value).toEqual([]);
    expect(outer.hasAttribute("value")).toBe(false);
    get("a").click();
    expect(outer.value).toEqual(["a"]);
    expect(inner.value).toEqual(["n", "same"]);
    expect(states("a", "outer-same", "n", "inner-same")).toEqual(["on", "off", "on", "on"]);
  });

  it("ancestors see each event once, from the group that changed", () => {
    const presses = sources(document.body, "hp-toggle-press");
    const changes = sources(document.body, "hp-change");
    get("n").click();
    expect(presses).toEqual(["n"]);
    expect(changes).toEqual(["inner"]);
    get("a").click();
    expect(presses).toEqual(["n", "a"]);
    expect(changes).toEqual(["inner", "outer"]);
  });

  it("a value set on one group leaves the other alone", () => {
    outer.value = ["a", "same"];
    expect(states("a", "outer-same", "n", "inner-same")).toEqual(["on", "on", "on", "off"]);
    inner.value = [];
    expect(states("a", "outer-same", "n", "inner-same")).toEqual(["on", "on", "off", "off"]);
  });

  it("a type change of the outer group leaves the inner state alone", () => {
    outer.setAttribute("type", "single");
    expect(states("n", "inner-same")).toEqual(["on", "off"]);
    expect(get("n").getAttribute("role")).toBe("button");
  });

  it("disabling the outer group disables the inner toggles too", () => {
    outer.setAttribute("disabled", "");
    for (const id of ["a", "n"]) {
      expect(get(id).hasAttribute("disabled")).toBe(true);
      expect(get(id).getAttribute("aria-disabled")).toBe("true");
      expect(get(id).hasAttribute("tabindex")).toBe(false);
    }
    get("n").click();
    expect(inner.value).toEqual(["n"]);
  });

  it("disabling the inner group leaves the outer toggles enabled", () => {
    inner.setAttribute("disabled", "");
    expect(get("n").hasAttribute("disabled")).toBe(true);
    expect(get("a").hasAttribute("disabled")).toBe(false);
  });
});

describe("hp-toggle-group in the shadow root of a wrapper inside another one", () => {
  it("keeps its presses to itself", async () => {
    document.body.innerHTML = `<hp-toggle-group id="outer"><div id="host"></div></hp-toggle-group>`;
    const root = get("host").attachShadow({ mode: "open" });
    root.innerHTML = `<hp-toggle-group>${toggle("s")}</hp-toggle-group>`;
    await settle();
    (root.querySelector("hp-toggle") as HeadlessToggle).click();
    expect((root.querySelector("hp-toggle-group") as HeadlessToggleGroup).value).toEqual(["s"]);
    expect(get<HeadlessToggleGroup>("outer").value).toEqual([]);
  });
});

describe("hp-toggle-group that is not nested", () => {
  it("still drives toggles wrapped in other elements", async () => {
    document.body.innerHTML = `<hp-toggle-group id="group" value="a">
      <div><x-wrapper>${toggle("a")}</x-wrapper></div>${toggle("b")}</hp-toggle-group>`;
    await settle();
    expect(states("a", "b")).toEqual(["on", "off"]);
    get("a").click();
    expect(get<HeadlessToggleGroup>("group").value).toEqual([]);
    get("group").setAttribute("disabled", "");
    expect(get("a").hasAttribute("disabled")).toBe(true);
  });

  it("still handles a toggle in the shadow root of a wrapper", async () => {
    document.body.innerHTML = `<hp-toggle-group id="group"><div id="host"></div></hp-toggle-group>`;
    const root = get("host").attachShadow({ mode: "open" });
    root.innerHTML = toggle("s");
    await settle();
    (root.querySelector("hp-toggle") as HeadlessToggle).click();
    expect(get<HeadlessToggleGroup>("group").value).toEqual(["s"]);
  });
});
