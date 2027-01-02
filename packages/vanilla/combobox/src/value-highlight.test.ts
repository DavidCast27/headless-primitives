import { beforeAll, afterEach, describe, expect, it } from "vitest";
import { installFakeInternals } from "../../utils/test/fake-internals.js";
import "./index.js";
import type { HeadlessCombobox } from "./combobox.js";

beforeAll(installFakeInternals);
afterEach(() => {
  for (const combobox of document.querySelectorAll("hp-combobox")) combobox.remove();
  document.body.innerHTML = "";
});

const settle = () => new Promise((resolve) => setTimeout(resolve, 60));

const option = (value: string, attributes = "") =>
  `<hp-combobox-option value="${value}" ${attributes}>${value}</hp-combobox-option>`;
const FRUITS = ["apple", "banana", "cherry"].map((value) => option(value)).join("");

async function mount(attributes = "", options = FRUITS) {
  document.body.innerHTML = `<form>
    <hp-combobox ${attributes}>
      <hp-combobox-input><input /></hp-combobox-input>
      <hp-combobox-content>${options}</hp-combobox-content>
    </hp-combobox>
  </form>`;
  await settle();
  const combobox = document.querySelector("hp-combobox") as HeadlessCombobox;
  const changes: unknown[] = [];
  combobox.addEventListener("hp-change", () => changes.push(combobox.value));
  return {
    combobox,
    changes,
    form: document.querySelector("form") as HTMLFormElement,
    input: document.querySelector("input") as HTMLInputElement,
    content: document.querySelector("hp-combobox-content") as HTMLElement,
  };
}

const highlighted = () =>
  document.querySelector("[data-highlighted]")?.getAttribute("value") ?? null;

/** Returns whether the browser goes on: with Enter, it sends the form. */
const press = (input: Element, key: string) =>
  input.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));

function type(input: HTMLInputElement, text: string) {
  input.value = text;
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

describe("the option that hp-combobox highlights when it opens with a text of its own", () => {
  it.each<[string, string, (elements: Awaited<ReturnType<typeof mount>>) => void]>([
    ["of the markup", `value="banana"`, () => {}],
    ["that code sets", "", ({ combobox }) => (combobox.value = "banana")],
    [
      "of a reset",
      `value="banana"`,
      ({ combobox, form }) => {
        combobox.select("cherry");
        form.reset();
      },
    ],
    [
      "of a reset, after the user wrote",
      `value="banana"`,
      ({ combobox, form, input }) => {
        type(input, "ch");
        combobox.close();
        form.reset();
      },
    ],
    [
      "of the history",
      "",
      ({ combobox }) => combobox.formStateRestoreCallback(JSON.stringify(["banana", "banana"])),
    ],
  ])("is the one of the value %s, and Enter keeps it", async (_, attributes, act) => {
    const elements = await mount(attributes);
    const { combobox, input, changes } = elements;
    act(elements);
    changes.length = 0;
    input.focus();
    expect(combobox.querySelectorAll('[data-state="visible"]')).toHaveLength(3);
    expect(highlighted()).toBe("banana");
    press(input, "Enter");
    expect([combobox.value, input.value]).toEqual(["banana", "banana"]);
    expect(changes).toEqual(["banana"]);
  });

  it("is scrolled into view, also the second time", async () => {
    const { combobox, input } = await mount(`value="banana"`);
    const seen: (string | null)[] = [];
    for (const element of combobox.querySelectorAll("hp-combobox-option")) {
      element.scrollIntoView = () => seen.push(element.getAttribute("value"));
    }
    input.focus();
    expect(seen).toEqual(["banana"]);
    press(input, "ArrowDown");
    combobox.open = false;
    combobox.open = true;
    expect(seen).toEqual(["banana", "cherry", "banana"]);
  });

  it.each([
    ["ArrowDown", "cherry"],
    ["ArrowUp", "apple"],
    ["Home", "apple"],
    ["End", "cherry"],
  ])("is where %s starts", async (key, value) => {
    const { input } = await mount(`value="banana"`);
    input.focus();
    press(input, key);
    expect(highlighted()).toBe(value);
  });

  it("can be disabled: Enter chooses nothing, and the arrows go on from it", async () => {
    const options = option("apple") + option("banana", "disabled") + option("cherry");
    const { combobox, input, changes } = await mount(`value="banana"`, options);
    input.focus();
    expect(highlighted()).toBe("banana");
    press(input, "Enter");
    expect([combobox.value, changes]).toEqual(["banana", []]);
    press(input, "ArrowDown");
    expect(highlighted()).toBe("cherry");
  });

  it("follows a value that code sets while the list is open", async () => {
    const { combobox, input } = await mount(`value="banana"`);
    input.focus();
    press(input, "ArrowUp");
    combobox.value = "cherry";
    expect(highlighted()).toBe("cherry");
    // As a framework does on each render.
    press(input, "ArrowUp");
    combobox.value = "cherry";
    expect(highlighted()).toBe("banana");
  });

  it("is the one that the user chose, when its text is in others too", async () => {
    const options = option("pineapple") + option("apple");
    const { combobox, input } = await mount("", options);
    combobox.select("apple");
    input.focus();
    expect(combobox.querySelectorAll('[data-state="visible"]')).toHaveLength(2);
    press(input, "Enter");
    expect(combobox.value).toBe("apple");
  });

  it("leaves the option of the keys when code moves the highlight", async () => {
    const { combobox, input } = await mount();
    input.focus();
    press(input, "ArrowDown");
    combobox.openCombobox("last");
    combobox.placeholder = "Fruit";
    combobox.open = true;
    expect(highlighted()).toBe("cherry");
    press(input, "ArrowUp");
    combobox.value = "apple";
    combobox.open = true;
    expect(highlighted()).toBe("apple");
  });

  it("is still the first one without a value, also after a reset", async () => {
    const { combobox, input, form } = await mount();
    input.focus();
    expect(highlighted()).toBe("apple");
    combobox.select("cherry");
    form.reset();
    combobox.open = true;
    expect(highlighted()).toBe("apple");
  });
});

describe("hp-combobox that opens with a value that has no option", () => {
  it("highlights nothing, so Enter chooses nothing and is for the form", async () => {
    const { combobox, input, changes } = await mount(`value="unknown"`);
    input.focus();
    expect([combobox.open, highlighted()]).toEqual([true, null]);
    expect(input.hasAttribute("aria-activedescendant")).toBe(false);
    expect(press(input, "Enter")).toBe(true);
    expect([combobox.value, changes]).toEqual(["unknown", []]);
  });

  it("does the same with a text from the history and no value", async () => {
    const { combobox, input } = await mount();
    combobox.formStateRestoreCallback(JSON.stringify([null, "free"]));
    input.focus();
    expect([input.value, highlighted()]).toEqual(["free", null]);
  });

  it.each([
    ["ArrowDown", "apple"],
    ["ArrowUp", "cherry"],
  ])("goes with %s to the end where the key starts", async (key, value) => {
    const { input } = await mount(`value="unknown"`);
    input.focus();
    press(input, key);
    expect(highlighted()).toBe(value);
  });

  it("highlights the option when it arrives with the list open", async () => {
    const { input, content } = await mount(`value="late"`);
    input.focus();
    content.insertAdjacentHTML("beforeend", option("late"));
    await settle();
    expect([input.value, highlighted()]).toEqual(["late", "late"]);
  });

  it("leaves the highlight on the option that the user reached", async () => {
    const { combobox, input, content } = await mount(`value="late"`);
    input.focus();
    press(input, "ArrowDown");
    press(input, "ArrowDown");
    content.insertAdjacentHTML("afterbegin", option("late") + option("other"));
    await settle();
    expect([input.value, highlighted()]).toEqual(["late", "banana"]);
    press(input, "Tab");
    expect(combobox.value).toBe("banana");
  });
});

describe("the same value written again, as Vue does on each render", () => {
  it("leaves the text of the user when the option arrives", async () => {
    const { combobox, input, content } = await mount(`value="late"`);
    type(input, "ki");
    combobox.value = "late";
    content.insertAdjacentHTML("beforeend", option("late"));
    await settle();
    expect(input.value).toBe("ki");
    combobox.value = "late";
    expect(input.value).toBe("ki");
  });

  it("still waits for the option when the user has not written", async () => {
    const { combobox, input, content } = await mount(`value="late"`);
    combobox.value = "late";
    content.insertAdjacentHTML("beforeend", option("late"));
    await settle();
    expect(input.value).toBe("late");
  });
});
