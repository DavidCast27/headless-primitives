import { afterEach, describe, expect, it, vi } from "vitest";
import "./index.js"; // triggers @customElement decorator registration
import type { Stepper } from "./stepper.js";

const KEYS = ["a", "b", "c", "d"];

const nextFrame = () => new Promise(requestAnimationFrame);

/** Long enough for what waits for a frame, and for what that one starts. */
async function settle() {
  await nextFrame();
  await nextFrame();
}

const stepsMarkup = (keys = KEYS) =>
  keys.map((key) => `<hp-stepper-item id="${key}">${key}</hp-stepper-item>`).join("");

/** A stepper with the steps a, b, c and d, and a button before it. */
async function setup({ attributes = "", steps = stepsMarkup(), dir = "ltr" } = {}) {
  document.body.innerHTML = `
    <div dir="${dir}" style="direction: ${dir}">
      <button id="before">Before</button>
      <hp-stepper ${attributes}>
        <hp-stepper-list>${steps}</hp-stepper-list>
        ${KEYS.map((key) => `<hp-stepper-panel>Panel ${key}</hp-stepper-panel>`).join("")}
      </hp-stepper>
    </div>`;
  await settle();
  return document.querySelector<Stepper>("hp-stepper")!;
}

const el = (id: string) => document.getElementById(id)!;
const focused = () => document.activeElement!.id || document.activeElement!.localName;
const tabStops = () =>
  [...document.querySelectorAll('hp-stepper-item[tabindex="0"]')].map(({ id }) => id);

/** Sends a key to the element that has the focus, as a browser does. */
function press(key: string, init: KeyboardEventInit = {}) {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init });
  document.activeElement!.dispatchEvent(event);
  return event;
}

describe("keyboard of hp-stepper", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  describe("which step a key leads to", () => {
    it("follows the direction of the text with left and right, and not with up and down", async () => {
      const stepper = await setup({ dir: "rtl" });
      el("a").focus();

      const places = ["ArrowLeft", "ArrowLeft", "ArrowRight", "ArrowDown", "ArrowUp"].map((key) => {
        press(key);
        return [focused(), stepper.value];
      });

      expect(places).toEqual([
        ["b", 1],
        ["c", 2],
        ["b", 1],
        ["c", 2],
        ["b", 1],
      ]);
    });

    it("skips a step that is hidden or inert, which does not become active", async () => {
      const stepper = await setup();
      el("b").style.display = "none";
      el("d").setAttribute("inert", "");
      el("a").focus();

      press("ArrowRight");
      expect([focused(), stepper.value]).toEqual(["c", 2]);
      press("ArrowRight");
      expect([focused(), stepper.value]).toEqual(["a", 0]);
      press("End");
      expect([focused(), stepper.value]).toEqual(["c", 2]);
    });

    it("goes only to the steps that a linear stepper lets the user reach", async () => {
      const stepper = await setup({ attributes: "linear" });
      el("a").focus();

      const places = ["ArrowLeft", "End", "End", "ArrowRight", "ArrowLeft"].map((key) => {
        press(key);
        return focused();
      });

      // From the first step, the one before is the second one, the last that can be reached.
      expect(places).toEqual(["b", "c", "d", "a", "b"]);
      expect(stepper.value).toBe(1);
    });

    it("counts from the focused step, and not from the active one", async () => {
      const stepper = await setup();
      el("a").focus();
      stepper.value = 3;
      expect(focused()).toBe("a");

      press("ArrowRight");

      expect([focused(), stepper.value]).toEqual(["b", 1]);
    });

    it.each(["altKey", "ctrlKey", "metaKey"])(
      "leaves a key with %s to the browser",
      async (key) => {
        const stepper = await setup({ attributes: 'value="1"' });
        el("b").focus();

        for (const name of ["ArrowRight", "ArrowLeft", "Home", "End", "Enter", " "]) {
          expect(press(name, { [key]: true }).defaultPrevented, name).toBe(false);
        }
        expect([focused(), stepper.value]).toEqual(["b", 1]);
      },
    );

    it("does nothing with a key that the page has cancelled", async () => {
      const stepper = await setup();
      el("a").addEventListener("keydown", (event) => event.preventDefault());
      el("a").focus();
      stepper.value = 2;

      for (const key of ["ArrowRight", "End", "Enter", " "]) press(key);

      expect([focused(), stepper.value]).toEqual(["a", 2]);
    });
  });

  describe("Enter and Space", () => {
    it.each(["Enter", " "])("%j makes the focused step the active one", async (key) => {
      const stepper = await setup();
      el("b").focus();
      const onChange = vi.fn();
      stepper.addEventListener("hp-change", (event) => onChange((event as CustomEvent).detail));

      expect(press(key).defaultPrevented).toBe(true);
      press(key);

      expect([focused(), stepper.value]).toEqual(["b", 1]);
      expect(onChange.mock.calls).toEqual([[{ value: 1, prev: 0 }]]);
    });

    it("do nothing on a step that cannot be reached", async () => {
      const stepper = await setup({ attributes: "linear" });
      el("d").focus();

      expect(press("Enter").defaultPrevented).toBe(false);

      expect([focused(), stepper.value]).toEqual(["d", 0]);
    });
  });

  describe("what is inside a step", () => {
    it.each(["<input id='inner' />", "<textarea id='inner'></textarea>"])(
      "leaves its keys to %s",
      async (html) => {
        const stepper = await setup({ attributes: 'value="1"' });
        el("a").innerHTML = html;
        el("inner").focus();

        for (const key of ["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown", "Home", "End"]) {
          expect(press(key).defaultPrevented, key).toBe(false);
        }
        for (const key of ["Enter", " "]) expect(press(key).defaultPrevented, key).toBe(false);
        expect([focused(), stepper.value]).toEqual(["inner", 1]);
      },
    );

    it("leaves Enter and Space to a button, which has no use for the arrows", async () => {
      const stepper = await setup({ attributes: 'value="1"' });
      el("a").innerHTML = "<button id='inner'>Edit</button>";
      el("inner").focus();

      for (const key of ["Enter", " "]) expect(press(key).defaultPrevented, key).toBe(false);
      expect([focused(), stepper.value]).toEqual(["inner", 1]);

      press("End");
      expect([focused(), stepper.value]).toEqual(["d", 3]);
    });
  });

  describe("the tab stop", () => {
    it("is the active step", async () => {
      const stepper = await setup({ attributes: 'value="1"' });
      expect(tabStops()).toEqual(["b"]);

      stepper.value = 2;

      expect(tabStops()).toEqual(["c"]);
    });

    it("is there as soon as the steps connect", () => {
      // A browser connects the stepper before its steps, so their state is already written.
      const step = document.createElement("hp-stepper-item");
      step.setAttribute("aria-selected", "true");
      document.body.append(step);

      // A dialog that opens now gives the focus to the first tab stop that it has.
      expect(step.getAttribute("tabindex")).toBe("0");
    });

    it("is another step while the active one is hidden", async () => {
      await setup({ attributes: 'value="2"' });

      el("c").style.display = "none";
      await settle();
      expect(tabStops()).toEqual(["a"]);

      el("c").style.display = "";
      await settle();
      expect(tabStops()).toEqual(["c"]);
    });

    it("is the focused step while the focus is in the list", async () => {
      const stepper = await setup();
      el("a").focus();
      stepper.value = 2;
      expect(tabStops()).toEqual(["a"]);

      el("before").focus();

      expect(tabStops()).toEqual(["c"]);
    });

    it("is one of the steps after complete(), when none is active", async () => {
      const stepper = await setup({ attributes: 'value="3"' });

      stepper.complete();

      expect(document.querySelector('[aria-selected="true"]')).toBeNull();
      expect(tabStops()).toHaveLength(1);
    });

    it("leaves the steps that cannot be reached with a tabindex of -1, for a click", async () => {
      const stepper = await setup({ attributes: 'linear value="3"' });

      stepper.value = 0;
      await settle();

      expect(KEYS.map((key) => el(key).getAttribute("tabindex"))).toEqual(["0", "-1", "-1", "-1"]);
    });
  });

  describe("when the focused step leaves", () => {
    it.each([
      ["b", "c", 1],
      ["d", "c", 2],
    ])("gives the focus to the step that is active when %s is removed", async (id, to, value) => {
      const stepper = await setup({ attributes: `value="${KEYS.indexOf(id)}"` });
      el(id).focus();

      el(id).remove();
      await settle();

      expect([focused(), stepper.value]).toEqual([to, value]);
      expect(tabStops()).toEqual([to]);
    });

    it("gives the focus to a neighbour when the active step is hidden, and does not select it", async () => {
      const stepper = await setup({ attributes: 'value="1"' });
      const onChange = vi.fn();
      stepper.addEventListener("hp-change", onChange);
      el("b").focus();

      el("b").style.display = "none";
      await settle();

      expect([focused(), stepper.value]).toEqual(["c", 1]);
      expect(onChange).not.toHaveBeenCalled();
    });

    it("gives the focus to the new active step when the steps are rendered again", async () => {
      const stepper = await setup({ attributes: 'value="2"' });
      const old = el("c");
      old.focus();

      stepper.querySelector("hp-stepper-list")!.innerHTML = stepsMarkup();
      await settle();

      expect(focused()).toBe("c");
      expect(el("c")).not.toBe(old);
    });

    it("gives the focus to the new step when only that one is rendered again", async () => {
      await setup({ attributes: 'value="2"' });
      el("c").focus();

      el("c").outerHTML = stepsMarkup(["c"]);
      await settle();

      expect(focused()).toBe("c");
    });

    it("goes to the new step when the page renders them in hp-change", async () => {
      const stepper = await setup();
      const list = stepper.querySelector("hp-stepper-list")!;
      stepper.addEventListener("hp-change", () => (list.innerHTML = stepsMarkup()));
      el("a").focus();

      press("ArrowRight");
      await settle();

      expect([focused(), stepper.value]).toEqual(["b", 1]);
      press("ArrowRight");
      await settle();
      expect([focused(), stepper.value]).toEqual(["c", 2]);
    });
  });

  describe("when a linear stepper goes back and the focused step cannot be reached", () => {
    it("gives the focus to the active step, and not to the one beside", async () => {
      const stepper = await setup({ attributes: 'linear value="2"' });
      el("c").focus();

      stepper.value = 0;
      await settle();

      expect(focused()).toBe("a");
      expect(tabStops()).toEqual(["a"]);
    });

    it("does it too when it goes back one by one", async () => {
      const stepper = await setup({ attributes: 'linear value="2"' });
      el("c").focus();

      stepper.prev();
      await settle();
      // It is the one after the active step.
      expect(focused()).toBe("c");

      stepper.prev();
      await settle();
      expect(focused()).toBe("a");
    });

    it("leaves it on a button inside the step, and does it when that button leaves", async () => {
      const stepper = await setup({ attributes: 'linear value="2"' });
      el("c").innerHTML = "<button id='inner'>Edit</button>";
      el("inner").focus();

      // The first time the step is still the one after the active one.
      for (const stop of ["c", "a"]) {
        stepper.prev();
        await settle();
        expect([focused(), tabStops()]).toEqual(["inner", [stop]]);
      }

      el("inner").remove();
      await settle();
      expect(focused()).toBe("a");
    });

    it("gives it to the one beside if the active step cannot be used", async () => {
      const stepper = await setup({ attributes: 'linear value="2"' });
      el("a").style.display = "none";
      el("c").focus();

      stepper.value = 0;
      await settle();

      expect(focused()).toBe("b");
    });

    it("leaves the focus alone if the page comes back at once", async () => {
      const stepper = await setup({ attributes: 'linear value="2"' });
      el("c").focus();

      stepper.value = 0;
      stepper.value = 1;
      await settle();

      expect(focused()).toBe("c");
    });

    it("does not take the focus from another element", async () => {
      const stepper = await setup({ attributes: 'linear value="2"' });
      el("c").focus();
      el("before").focus();

      stepper.value = 0;
      await settle();

      expect(focused()).toBe("before");
    });

    it("goes to the active step when the page sends the user back in hp-change", async () => {
      const stepper = await setup({ attributes: 'linear value="2"' });
      stepper.addEventListener("hp-change", () => (stepper.value = 0), { once: true });
      el("c").focus();

      press("ArrowRight");
      await settle();

      expect([focused(), stepper.value]).toEqual(["a", 0]);
    });

    it("goes to the active step also when the focused one can still be reached", async () => {
      const stepper = await setup({ attributes: 'linear value="2"' });
      stepper.addEventListener("hp-change", () => (stepper.value = 1), { once: true });
      el("c").focus();

      press("ArrowRight");
      await settle();

      expect([focused(), stepper.value]).toEqual(["b", 1]);
    });
  });

  it("does not take the focus after it has been out of the page", async () => {
    const stepper = await setup({ attributes: 'value="2"' });
    el("c").focus();
    stepper.remove();
    el("before").after(stepper);
    await settle();
    expect(focused()).toBe("body");

    el("c").remove();
    await settle();

    expect(focused()).toBe("body");
  });
});
