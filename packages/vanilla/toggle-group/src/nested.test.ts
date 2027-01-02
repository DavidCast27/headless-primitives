import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import "./index.js";
import type { HeadlessToggleGroup, HeadlessToggle } from "./toggle-group.js";

// The group looks at its toggles two frames after it connects, and corrects the tab stop one later
const settle = async () => {
  for (let frame = 0; frame < 4; frame++) await new Promise(requestAnimationFrame);
};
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

describe.each(["single", "multiple"])(
  "hp-toggle-group type=%s whose toggle cannot be traced back to it",
  (type) => {
    const nested = (content: string) => `<hp-toggle-group id="outer" type="${type}">${toggle("a")}
      <hp-toggle-group id="inner" type="${type}">${content}</hp-toggle-group>
    </hp-toggle-group>`;
    const values = () => ["outer", "inner"].map((id) => get<HeadlessToggleGroup>(id).value);

    it("keeps the press of a toggle that its listener replaces", async () => {
      document.body.innerHTML = nested(toggle("x"));
      await settle();
      // Like a framework that renders the toggles again when the value changes
      get("inner").addEventListener("hp-change", () => (get("inner").innerHTML = toggle("x")));
      const changes = sources(document.body, "hp-change");
      get("x").click();
      expect(values()).toEqual([[], ["x"]]);
      expect(get("outer").hasAttribute("value")).toBe(false);
      expect(changes).toEqual(["inner"]);
    });

    it("keeps the press of a toggle that its listener removes", async () => {
      document.body.innerHTML = nested(toggle("x"));
      await settle();
      get("inner").addEventListener("hp-toggle-press", () => get("x").remove());
      const changes = sources(document.body, "hp-change");
      get("x").click();
      expect(values()).toEqual([[], ["x"]]);
      expect(changes).toEqual(["inner"]);
    });

    it("keeps the press of a toggle that removes itself before the groups handle it", async () => {
      document.body.innerHTML = nested(toggle("x"));
      await settle();
      const x = get("x");
      x.addEventListener("hp-toggle-press", () => x.remove());
      const changes = sources(document.body, "hp-change");
      x.click();
      expect(values()).toEqual([[], ["x"]]);
      expect(changes).toEqual(["inner"]);
    });

    it("keeps the press of a toggle that its listener moves to the outer group", async () => {
      document.body.innerHTML = nested(toggle("x"));
      await settle();
      get("inner").addEventListener("hp-change", () => get("outer").append(get("x")));
      const changes = sources(document.body, "hp-change");
      get("x").click();
      expect(values()).toEqual([[], ["x"]]);
      expect(changes).toEqual(["inner"]);
    });

    it.each(["click", " ", "Enter"])(
      "keeps the press of a toggle in the shadow root of a wrapper (%s)",
      async (how) => {
        document.body.innerHTML = nested(`<div id="host"></div>`);
        const root = get("host").attachShadow({ mode: "open" });
        root.innerHTML = toggle("s");
        await settle();
        const changed: EventTarget[] = [];
        get("outer").addEventListener("hp-change", (e) => changed.push(e.target as EventTarget));
        const inShadow = root.querySelector("hp-toggle") as HeadlessToggle;
        if (how === "click") inShadow.click();
        else {
          const init = { key: how, bubbles: true, composed: true, cancelable: true };
          inShadow.dispatchEvent(new KeyboardEvent("keydown", init));
        }
        expect(values()).toEqual([[], ["s"]]);
        expect(changed).toContain(get("inner"));
        expect(changed).not.toContain(get("outer"));
      },
    );
  },
);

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
