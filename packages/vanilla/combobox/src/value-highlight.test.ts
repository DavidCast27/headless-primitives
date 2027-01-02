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

  it("is scrolled into view when options arrive before it", async () => {
    const { combobox, input, content } = await mount(`value="banana"`);
    input.focus();
    const seen: unknown[] = [];
    combobox.addEventListener("hp-highlight", () => seen.push("hp-highlight"));
    const chosen = content.querySelector<HTMLElement>('[value="banana"]')!;
    chosen.scrollIntoView = () => seen.push("scroll");
    content.insertAdjacentHTML("afterbegin", option("new"));
    combobox.value = "banana";
    expect(seen).toEqual(["scroll"]);
    combobox.value = "banana";
    expect(seen).toEqual(["scroll"]);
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

  it("can be disabled: Enter is for the form, and the arrows go on from it", async () => {
    const options = option("apple") + option("banana", "disabled") + option("cherry");
    const { combobox, input, changes } = await mount(`value="banana"`, options);
    input.focus();
    expect(highlighted()).toBe("banana");
    expect(press(input, "Enter")).toBe(true);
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

  it("brings a new text of the option, once code has set a value after the user wrote", async () => {
    const { combobox, input, content } = await mount();
    type(input, "ki");
    combobox.value = "banana";
    content.querySelector('[value="banana"]')!.textContent = "plátano";
    combobox.value = "banana";
    expect(input.value).toBe("plátano");
  });

  it("still waits for the option when the user has not written", async () => {
    const { combobox, input, content } = await mount(`value="late"`);
    combobox.value = "late";
    content.insertAdjacentHTML("beforeend", option("late"));
    await settle();
    expect(input.value).toBe("late");
  });
});

/**
 * What put the highlight where it is, and what changes then. Each cell has the option that is
 * highlighted afterwards, which is the one that Enter chooses, or null for none.
 */
describe("the highlight of hp-combobox while its list is open", () => {
  type Elements = Awaited<ReturnType<typeof mount>>;
  const LIST = ["apple", "banana", "cherry", "grape"].map((value) => option(value)).join("");
  const current = () => document.querySelector<HTMLElement>("[data-highlighted]")!;
  /** As Vue does on each render, after it changes the options. */
  const render = ({ combobox }: Elements) => {
    const { value } = combobox;
    combobox.value = value;
  };

  const WAYS = {
    "opening with a value": { attributes: `value="banana"`, at: "banana", act: () => {} },
    "opening without one": { attributes: "", at: "apple", act: () => {} },
    typing: {
      attributes: `value="banana"`,
      at: "apple",
      act: ({ input }: Elements) => type(input, "e"),
    },
    "the keys": {
      attributes: `value="banana"`,
      at: "cherry",
      act: ({ input }: Elements) => press(input, "ArrowDown"),
    },
    "an option that arrives late": {
      attributes: `value="late"`,
      at: "late",
      act: ({ content }: Elements) => content.insertAdjacentHTML("beforeend", option("late")),
    },
    "openCombobox()": {
      attributes: "",
      at: "grape",
      act: ({ combobox }: Elements) => combobox.openCombobox("last"),
    },
  };

  const CHANGES: Record<string, (elements: Elements) => void> = {
    "the user types, and it still matches others": ({ input }) => type(input, "r"),
    "the user types, and one is left": ({ input }) => type(input, "gr"),
    "the user types, and none is left": ({ input }) => type(input, "xyz"),
    "the user deletes the text": ({ input }) => type(input, ""),
    "an option is added before": (elements) => {
      elements.content.insertAdjacentHTML("afterbegin", option("pear"));
      render(elements);
    },
    "an option is added after": (elements) => {
      elements.content.insertAdjacentHTML("beforeend", option("lemon"));
      render(elements);
    },
    "the highlighted one is removed": (elements) => {
      current().remove();
      render(elements);
    },
    "the highlighted one is disabled": (elements) => {
      current().setAttribute("disabled", "");
      render(elements);
    },
    "code sets the value": ({ combobox }) => (combobox.value = "grape"),
    "code sets a value with no option": ({ combobox }) => (combobox.value = "unknown"),
    "the list closes and opens": ({ combobox }) => {
      combobox.open = false;
      combobox.open = true;
    },
  };

  // In the order of WAYS.
  const EXPECTED: Record<keyof typeof CHANGES, (string | null)[]> = {
    "the user types, and it still matches others": Array(6).fill("cherry"),
    "the user types, and one is left": Array(6).fill("grape"),
    "the user types, and none is left": Array(6).fill(null),
    "the user deletes the text": Array(6).fill("apple"),
    "an option is added before": ["banana", "pear", "pear", "cherry", "late", "grape"],
    "an option is added after": ["banana", "apple", "apple", "cherry", "late", "grape"],
    // The value has no option now. The user who was on it goes to the next one, or to the last.
    "the highlighted one is removed": [null, "banana", "cherry", "grape", null, "cherry"],
    "the highlighted one is disabled": ["banana", "apple", "apple", "cherry", "late", "grape"],
    "code sets the value": Array(6).fill("grape"),
    "code sets a value with no option": Array(6).fill(null),
    "the list closes and opens": ["banana", "apple", "apple", "banana", "late", "grape"],
  };

  const CELLS = Object.entries(WAYS).flatMap(([way, start], column) =>
    Object.keys(CHANGES).map((change) => ({ way, change, start, to: EXPECTED[change]![column]! })),
  );

  it.each(CELLS)("is at $to: put there by $way, then $change", async ({ change, start, to }) => {
    const elements = await mount(start.attributes, LIST);
    const { combobox, input, changes } = elements;
    input.focus();
    start.act(elements);
    await settle();
    expect(highlighted()).toBe(start.at);

    CHANGES[change]!(elements);
    expect(highlighted()).toBe(to);
    expect(document.querySelectorAll("[data-highlighted]")).toHaveLength(to ? 1 : 0);
    // Nothing that comes again moves it.
    render(elements);
    combobox.open = true;
    expect(highlighted()).toBe(to);

    const before = combobox.value;
    const isDisabled = to !== null && current().hasAttribute("disabled");
    const goesOn = press(input, "Enter");
    if (to === null || isDisabled) {
      expect([combobox.value, changes]).toEqual([before, []]);
      // For the form, unless the user is at an option that is not the one of the value.
      expect(goesOn).toBe(to === null || to === before);
    } else {
      expect([combobox.value, changes, goesOn]).toEqual([to, [to], false]);
    }
  });

  it("stays near the user when more options go", async () => {
    const elements = await mount("", LIST);
    const { input, content } = elements;
    input.focus();
    press(input, "ArrowDown");
    current().remove();
    render(elements);
    content.insertAdjacentHTML("afterbegin", option("pear"));
    render(elements);
    expect(highlighted()).toBe("cherry");
    // The user did not go to this one.
    press(input, "Tab");
    expect(elements.combobox.value).toBeNull();
  });

  it("goes to the option that the user typed and chose, when it opens again", async () => {
    const { combobox, input } = await mount("", option("pineapple") + option("apple"));
    type(input, "apple");
    // Not with the keys, which the list would remember.
    document.querySelector<HTMLElement>('[value="apple"]')!.click();
    expect(combobox.value).toBe("apple");
    combobox.open = true;
    expect(highlighted()).toBe("apple");
  });

  it("goes back to the option of the value with a reset", async () => {
    const { input, form } = await mount(`value="banana"`, LIST);
    input.focus();
    press(input, "ArrowDown");
    form.reset();
    expect(highlighted()).toBe("banana");
  });

  it("is reported only when it goes to another place", async () => {
    const { combobox, input, content } = await mount(`value="banana"`, LIST);
    const seen: unknown[] = [];
    combobox.addEventListener("hp-highlight", (event) =>
      seen.push((event as CustomEvent).detail.value),
    );
    input.focus();
    content.insertAdjacentHTML("afterbegin", option("pear"));
    combobox.value = "banana";
    expect(seen).toEqual(["banana"]);
    type(input, "e");
    press(input, "ArrowDown");
    expect(seen).toEqual(["banana", "pear", "apple"]);
  });
});

/** Vue adds its listeners before the component does, and renders between the two. */
describe("a page that listens to the input of hp-combobox itself", () => {
  async function mountWith(listener: (event: Event, combobox: HeadlessCombobox) => void) {
    const page = document.createElement("div");
    page.innerHTML = `<hp-combobox value="banana">
      <hp-combobox-input><input /></hp-combobox-input>
      <hp-combobox-content>${FRUITS}</hp-combobox-content>
    </hp-combobox>`;
    const combobox = page.querySelector("hp-combobox") as HeadlessCombobox;
    const input = page.querySelector("input") as HTMLInputElement;
    input.addEventListener("input", (event) => listener(event, combobox));
    document.body.append(page);
    await settle();
    input.focus();
    return { combobox, input };
  }

  const visible = () =>
    Array.from(document.querySelectorAll('[data-state="visible"]'), (element) =>
      element.getAttribute("value"),
    );

  it("does not lose the text when it writes the same value there", async () => {
    const { combobox, input } = await mountWith((_, element) => {
      const { value } = element;
      element.value = value;
    });
    for (const text of ["c", "ch"]) {
      type(input, text);
      expect([input.value, visible(), highlighted()]).toEqual([text, ["cherry"], "cherry"]);
    }
    press(input, "Enter");
    expect(combobox.value).toBe("cherry");
  });

  it("does not lose it either while the option has not arrived", async () => {
    const { combobox, input } = await mountWith((_, element) => {
      const { value } = element;
      element.value = value;
    });
    combobox.value = "late";
    document.querySelector("hp-combobox-content")!.insertAdjacentHTML("beforeend", option("late"));
    type(input, "ch");
    expect(input.value).toBe("ch");
  });

  it("can change the text, which then filters the list", async () => {
    const { input } = await mountWith(({ target }) => {
      (target as HTMLInputElement).value = "apple";
    });
    type(input, "x");
    expect([input.value, visible()]).toEqual(["apple", ["apple"]]);
  });

  it("can stop the event, and the list is still filtered", async () => {
    const { input } = await mountWith((event) => event.stopPropagation());
    type(input, "ch");
    expect([input.value, visible()]).toEqual(["ch", ["cherry"]]);
  });

  it("does not take the text of another control for the one of the field", async () => {
    const { combobox, input } = await mountWith(() => {});
    const other = document.createElement("input");
    combobox.append(other);
    type(other, "ch");
    combobox.value = "banana";
    expect([input.value, visible()]).toEqual(["banana", ["apple", "banana", "cherry"]]);
  });
});
