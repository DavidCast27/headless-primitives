import { expect, test, beforeEach, describe, it } from "vitest";
import "./index.js";
import type { HeadlessToggleGroup, HeadlessToggle } from "./toggle-group.js";
import type { ToggleGroupValue } from "./types.js";

describe("hp-toggle-group", () => {
  let group: HeadlessToggleGroup;
  let toggle1: HeadlessToggle;
  let toggle2: HeadlessToggle;

  beforeEach(() => {
    document.body.innerHTML = `
      <hp-toggle-group type="single">
        <hp-toggle value="option1"></hp-toggle>
        <hp-toggle value="option2"></hp-toggle>
      </hp-toggle-group>
    `;
    group = document.querySelector("hp-toggle-group") as HeadlessToggleGroup;
    toggle1 = document.querySelector("hp-toggle[value='option1']") as HeadlessToggle;
    toggle2 = document.querySelector("hp-toggle[value='option2']") as HeadlessToggle;
  });

  test("should initialize with default ARIA attributes (type=single → radiogroup)", () => {
    expect(group.getAttribute("role")).toBe("radiogroup");
    expect(group.getAttribute("aria-orientation")).toBe("horizontal");
    expect(toggle1.getAttribute("role")).toBe("radio");
    expect(toggle1.getAttribute("aria-checked")).toBe("false");
    expect(toggle1.hasAttribute("aria-pressed")).toBe(false);
  });

  test("should handle single toggle selection", () => {
    toggle1.click();
    expect(group.value).toEqual(["option1"]);
    expect(toggle1.pressed).toBe(true);
    expect(toggle2.pressed).toBe(false);

    // Click second toggle (should replace first)
    toggle2.click();
    expect(group.value).toEqual(["option2"]);
    expect(toggle1.pressed).toBe(false);
    expect(toggle2.pressed).toBe(true);
  });

  test("should handle multiple toggle selection", () => {
    group.setAttribute("type", "multiple");

    toggle1.click();
    expect(group.value).toEqual(["option1"]);
    expect(toggle1.pressed).toBe(true);

    toggle2.click();
    expect(group.value).toEqual(["option1", "option2"]);
    expect(toggle1.pressed).toBe(true);
    expect(toggle2.pressed).toBe(true);

    toggle1.click();
    expect(group.value).toEqual(["option2"]);
    expect(toggle1.pressed).toBe(false);
    expect(toggle2.pressed).toBe(true);
  });

  test("should emit hp-change event when value changes", () => {
    let eventFired = false;
    let eventDetail: any = null;

    group.addEventListener("hp-change", (e: any) => {
      eventFired = true;
      eventDetail = e.detail;
    });

    toggle1.click();

    expect(eventFired).toBe(true);
    expect(eventDetail.value).toEqual(["option1"]);
  });

  test("should handle keyboard navigation", () => {
    toggle1.focus();
    expect(document.activeElement).toBe(toggle1);

    // Arrow right should move to next toggle
    toggle1.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    expect(document.activeElement).toBe(toggle2);

    // Arrow left should move back to first toggle
    toggle2.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
    expect(document.activeElement).toBe(toggle1);
  });

  test("should handle keyboard activation", () => {
    toggle1.focus();
    toggle1.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));

    expect(group.value).toEqual(["option1"]);
    expect(toggle1.pressed).toBe(true);
  });

  test("should toggle on Enter and emit a single hp-change event without synthesizing hp-toggle-press", () => {
    let changeCount = 0;
    let changeDetail: any = null;
    let pressCount = 0;
    group.addEventListener("hp-change", (e: any) => {
      changeCount += 1;
      changeDetail = e.detail;
    });
    group.addEventListener("hp-toggle-press", () => {
      pressCount += 1;
    });

    toggle1.focus();
    toggle1.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));

    expect(group.value).toEqual(["option1"]);
    expect(toggle1.pressed).toBe(true);
    expect(changeCount).toBe(1);
    expect(changeDetail).toEqual({ value: ["option1"] });
    // Keyboard activation must not synthesize an ad-hoc hp-toggle-press event
    expect(pressCount).toBe(0);
  });

  test("should handle disabled state", () => {
    group.setAttribute("disabled", "");

    expect(toggle1.getAttribute("disabled")).toBe("");
    expect(toggle1.getAttribute("aria-disabled")).toBe("true");
  });

  test("should handle orientation", () => {
    group.setAttribute("orientation", "vertical");
    expect(group.getAttribute("aria-orientation")).toBe("vertical");
  });

  test("takes an unknown orientation as the default", () => {
    group.setAttribute("orientation", "diagonal");
    expect(group.orientation).toBe("horizontal");
    expect(group.getAttribute("aria-orientation")).toBe("horizontal");
  });

  test("type='single' renders radiogroup with aria-checked on items", () => {
    document.body.innerHTML = `
      <hp-toggle-group type="single">
        <hp-toggle value="a"></hp-toggle>
        <hp-toggle value="b"></hp-toggle>
      </hp-toggle-group>
    `;
    return new Promise<void>((resolve) => {
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          const g = document.querySelector("hp-toggle-group") as HTMLElement;
          const toggles = document.querySelectorAll("hp-toggle");
          expect(g.getAttribute("role")).toBe("radiogroup");
          toggles.forEach((t) => {
            expect(t.getAttribute("role")).toBe("radio");
            expect(t.hasAttribute("aria-checked")).toBe(true);
            expect(t.hasAttribute("aria-pressed")).toBe(false);
          });
          resolve();
        }),
      );
    });
  });

  test("type='multiple' uses role=group with aria-pressed", () => {
    document.body.innerHTML = `
      <hp-toggle-group type="multiple">
        <hp-toggle value="a"></hp-toggle>
        <hp-toggle value="b"></hp-toggle>
      </hp-toggle-group>
    `;
    return new Promise<void>((resolve) => {
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          const g = document.querySelector("hp-toggle-group") as HTMLElement;
          const toggles = document.querySelectorAll("hp-toggle");
          expect(g.getAttribute("role")).toBe("group");
          toggles.forEach((t) => {
            expect(t.getAttribute("role")).toBe("button");
            expect(t.hasAttribute("aria-pressed")).toBe(true);
            expect(t.hasAttribute("aria-checked")).toBe(false);
          });
          resolve();
        }),
      );
    });
  });

  test("switching type from single to multiple updates roles", () => {
    document.body.innerHTML = `
      <hp-toggle-group type="single">
        <hp-toggle value="a"></hp-toggle>
      </hp-toggle-group>
    `;
    return new Promise<void>((resolve) => {
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          const g = document.querySelector("hp-toggle-group") as HTMLElement;
          const t = document.querySelector("hp-toggle") as HTMLElement;
          expect(g.getAttribute("role")).toBe("radiogroup");
          expect(t.getAttribute("role")).toBe("radio");

          g.setAttribute("type", "multiple");
          expect(g.getAttribute("role")).toBe("group");
          expect(t.getAttribute("role")).toBe("button");
          expect(t.hasAttribute("aria-pressed")).toBe(true);
          expect(t.hasAttribute("aria-checked")).toBe(false);
          resolve();
        }),
      );
    });
  });
});

describe("hp-toggle", () => {
  let toggle: HeadlessToggle;

  beforeEach(() => {
    document.body.innerHTML = '<hp-toggle value="test"></hp-toggle>';
    toggle = document.querySelector("hp-toggle") as HeadlessToggle;
  });

  test("should initialize with default attributes", () => {
    expect(toggle.getAttribute("role")).toBe("button");
    // The only change from the pre-`@headless-primitives/toggle` suite: a toggle
    // outside a group is now standalone and reachable with Tab (was "-1").
    expect(toggle.getAttribute("tabindex")).toBe("0");
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
  });

  test("should handle pressed state", () => {
    toggle.setAttribute("pressed", "");

    expect(toggle.getAttribute("pressed")).toBe("");
    expect(toggle.getAttribute("aria-pressed")).toBe("true");
    expect(toggle.getAttribute("tabindex")).toBe("0");
  });

  test("should emit hp-toggle-press event when clicked", () => {
    let eventFired = false;
    let eventDetail: any = null;

    toggle.addEventListener("hp-toggle-press", (e: any) => {
      eventFired = true;
      eventDetail = e.detail;
    });

    toggle.click();

    expect(eventFired).toBe(true);
    expect(eventDetail.value).toBe("test");
  });

  test("should handle disabled state", () => {
    toggle.setAttribute("disabled", "");

    expect(toggle.getAttribute("disabled")).toBe("");
    expect(toggle.getAttribute("aria-disabled")).toBe("true");
    expect(toggle.hasAttribute("tabindex")).toBe(false);

    let eventFired = false;
    toggle.addEventListener("hp-toggle-press", () => {
      eventFired = true;
    });

    toggle.click();

    expect(eventFired).toBe(false);
  });
});

describe("state assigned as properties", () => {
  const nextFrames = () =>
    new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

  it("keeps a value assigned before connection", async () => {
    const group = document.createElement("hp-toggle-group") as any;
    const toggle = Object.assign(document.createElement("hp-toggle") as any, { value: "a" });
    group.append(toggle);
    group.value = ["a"];
    document.body.replaceChildren(group);
    await nextFrames();
    expect(group.value).toEqual(["a"]);
    expect(toggle.getAttribute("data-state")).toBe("on");
  });

  it("enables again only the toggles it disabled", async () => {
    document.body.innerHTML = `
      <hp-toggle-group>
        <hp-toggle value="a"></hp-toggle>
        <hp-toggle value="b" disabled></hp-toggle>
      </hp-toggle-group>`;
    const group = document.querySelector("hp-toggle-group") as any;
    const toggles = Array.from(document.querySelectorAll("hp-toggle"));
    const disabled = () => toggles.map((toggle) => toggle.hasAttribute("disabled"));
    await group.updateComplete;
    group.disabled = true;
    await group.updateComplete;
    expect(disabled()).toEqual([true, true]);
    group.disabled = false;
    await group.updateComplete;
    expect(disabled()).toEqual([false, true]);
  });
});

describe("value assigned as a property", () => {
  const nextFrames = () =>
    new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

  function createGroup(attribute?: string) {
    const group = document.createElement("hp-toggle-group") as HeadlessToggleGroup;
    group.setAttribute("type", "multiple");
    if (attribute !== undefined) group.setAttribute("value", attribute);
    group.innerHTML = ["1", "10", "100", "a", " b"]
      .map((value) => `<hp-toggle value="${value}"></hp-toggle>`)
      .join("");
    return group;
  }

  const pressedIn = (group: HeadlessToggleGroup) =>
    Array.from(group.querySelectorAll<HeadlessToggle>("hp-toggle"))
      .filter((toggle) => toggle.getAttribute("data-state") === "on")
      .map((toggle) => toggle.value);

  async function mount(group: HeadlessToggleGroup) {
    document.body.replaceChildren(group);
    await nextFrames();
    return group;
  }

  const moments = ["before", "after"] as const;

  async function assign(value: ToggleGroupValue, moment: string) {
    const group = createGroup();
    if (moment === "after") await mount(group);
    group.value = ["a"];
    group.value = value;
    if (moment === "before") await mount(group);
    return group;
  }

  describe.each(moments)("%s connecting", (moment) => {
    it.each([null, undefined, false, ""] as const)("%j leaves no toggle pressed", async (empty) => {
      const group = await assign(empty, moment);
      expect(group.value).toEqual([]);
      expect(pressedIn(group)).toEqual([]);
    });

    it.each(["10", "1,100", "a, b", ",1,,a,", " ", ","])(
      "the string %j gives the same as the attribute",
      async (text) => {
        const fromAttribute = await mount(createGroup(text));
        const expected = { value: fromAttribute.value, pressed: pressedIn(fromAttribute) };
        const group = await assign(text, moment);
        expect({ value: group.value, pressed: pressedIn(group) }).toEqual(expected);
      },
    );

    it("a string presses only the toggles it names", async () => {
      const group = await assign("10,a", moment);
      expect(group.value).toEqual(["10", "a"]);
      expect(pressedIn(group)).toEqual(["10", "a"]);
    });

    it("a number counts as its text", async () => {
      const group = await assign(10, moment);
      expect(group.value).toEqual(["10"]);
      expect(pressedIn(group)).toEqual(["10"]);
    });

    it("later changes to an assigned array do not reach the group", async () => {
      const values = ["1"];
      const group = await assign(values, moment);
      values.push("a");
      expect(group.value).toEqual(["1"]);
    });
  });

  it("can be pressed again after it is cleared", async () => {
    const group = await assign(null, "after");
    group.querySelector<HeadlessToggle>("hp-toggle[value='10']")!.click();
    expect(group.value).toEqual(["10"]);
    expect(pressedIn(group)).toEqual(["10"]);
  });
});
