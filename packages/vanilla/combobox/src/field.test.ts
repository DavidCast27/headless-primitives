import { afterEach, describe, expect, it, vi } from "vitest";
import "./index.js";
import type { HeadlessCombobox, HeadlessComboboxInput } from "./combobox.js";

// The input is added in a microtask, and the combobox goes over its parts once more in a frame.
const settle = () => new Promise((resolve) => setTimeout(resolve, 40));

const markup = (input: string) => `
  <hp-combobox>
    <hp-combobox-input>${input}</hp-combobox-input>
    <hp-combobox-content>
      <hp-combobox-option value="apple">Apple</hp-combobox-option>
      <hp-combobox-option value="banana">Banana</hp-combobox-option>
    </hp-combobox-content>
  </hp-combobox>`;

const one = <T extends Element>(selector: string) => document.querySelector(selector) as T;

const parts = () => ({
  combobox: one<HeadlessCombobox>("hp-combobox"),
  control: one<HeadlessComboboxInput>("hp-combobox-input"),
  inputs: Array.from(one("hp-combobox-input").querySelectorAll("input")),
  option: (value: string) => one<HTMLElement>(`hp-combobox-option[value="${value}"]`),
});

async function mount(input = "") {
  document.body.innerHTML = markup(input);
  await settle();
  return parts();
}

function type(input: HTMLInputElement, text: string) {
  input.value = text;
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

function newInput(type?: string) {
  const input = document.createElement("input");
  if (type) input.type = type;
  return input;
}

/** `input` opens the list and filters it, and it is the only one that does. */
function expectField(input: HTMLInputElement) {
  const { combobox, control, option } = parts();
  expect(control.nativeInput).toBe(input);
  expect(combobox.querySelectorAll('[role="combobox"]')).toHaveLength(1);
  expect(input.getAttribute("role")).toBe("combobox");
  combobox.open = false;
  type(input, "ban");
  expect(combobox.open).toBe(true);
  expect(option("apple").getAttribute("data-state")).toBe("hidden");
  expect(option("banana").getAttribute("data-state")).toBe("visible");
}

afterEach(() => {
  vi.restoreAllMocks();
  for (const combobox of document.querySelectorAll("hp-combobox")) combobox.remove();
  document.body.innerHTML = "";
});

describe("the field of hp-combobox-input", () => {
  it.each(["", "text", "TEXT", "search", "email", "tel", "url", "wrong"])(
    "is the input of the page with type=%j",
    async (type) => {
      const { inputs } = await mount(type ? `<input type="${type}" />` : "<input />");
      expect(inputs).toHaveLength(1);
      expectField(inputs[0]!);
    },
  );

  it.each(["checkbox", "hidden", "password", "number", "radio", "date", "file", "button"])(
    "is not an input with type=%j, which stays as it is",
    async (type) => {
      const { inputs } = await mount(`<input type="${type}" />`);
      const [other, added] = inputs;
      expect(inputs).toHaveLength(2);
      expect(other!.getAttributeNames()).toEqual(["type"]);
      expect(added!.type).toBe("text");
      expectField(added!);
    },
  );

  it("is the first input that holds text", async () => {
    const { inputs } = await mount(
      `<input type="hidden" /><input id="first" /><input type="search" />`,
    );
    expect(inputs).toHaveLength(3);
    expect(inputs[1]!.id).toBe("first");
    expectField(inputs[1]!);
  });

  it("is an input deeper in it", async () => {
    const { inputs } = await mount(`<label>Fruit <input /></label>`);
    expect(inputs).toHaveLength(1);
    expectField(inputs[0]!);
  });

  it("is one that it adds, when there is none", async () => {
    const { inputs } = await mount();
    expect(inputs).toHaveLength(1);
    expect(inputs[0]!.autocomplete).toBe("off");
    expectField(inputs[0]!);
  });

  it("is an input beside the list, without hp-combobox-input", async () => {
    document.body.innerHTML = markup("").replace(
      /<hp-combobox-input>.*<.hp-combobox-input>/,
      "<input />",
    );
    await settle();
    const input = one<HTMLInputElement>("hp-combobox > input");
    expect(document.querySelectorAll("input")).toHaveLength(1);
    expect(input.getAttribute("role")).toBe("combobox");
    type(input, "ban");
    expect(one('[value="apple"]').getAttribute("data-state")).toBe("hidden");
  });
});

describe("an input that arrives after hp-combobox-input", () => {
  /** What the page adds or removes in `control`, as the observer of the test sees it. */
  async function watch(act: (control: HTMLElement) => void) {
    document.body.innerHTML = "";
    const combobox = document.createElement("hp-combobox");
    const control = document.createElement("hp-combobox-input");
    combobox.append(control);
    combobox.insertAdjacentHTML(
      "beforeend",
      `<hp-combobox-content>
        <hp-combobox-option value="apple">Apple</hp-combobox-option>
        <hp-combobox-option value="banana">Banana</hp-combobox-option>
      </hp-combobox-content>`,
    );
    const added: Node[] = [];
    const observer = new MutationObserver((records) =>
      added.push(...records.flatMap((record) => [...record.addedNodes])),
    );
    observer.observe(control, { childList: true });
    document.body.append(combobox);
    act(control);
    await settle();
    observer.disconnect();
    return added;
  }

  it("is the only one, when a framework adds the children after the element", async () => {
    const input = newInput();
    const added = await watch((control) => control.append(input));
    expect(added).toEqual([input]);
    expectField(input);
  });

  it("takes the place of the one that the component added", async () => {
    await mount();
    const { control, inputs } = parts();
    const input = newInput("search");
    control.prepend(input);
    await settle();
    expect(parts().inputs).toEqual([input]);
    expectField(input);
    type(inputs[0]!, "app");
    expect(parts().option("apple").getAttribute("data-state")).toBe("hidden");
  });

  it("is the field when a framework replaces the one of before", async () => {
    const { combobox, inputs } = await mount("<input />");
    const input = newInput("email");
    type(inputs[0]!, "ban");
    inputs[0]!.replaceWith(input);
    await settle();
    expect(parts().inputs).toEqual([input]);
    expect(input.value).toBe("ban");
    expectField(input);
    combobox.open = false;
    type(inputs[0]!, "app");
    expect(combobox.open).toBe(false);
  });

  it("is the field when the one of before stops holding text, and takes its role", async () => {
    const { inputs } = await mount("<input /><input />");
    inputs[0]!.type = "checkbox";
    await settle();
    expect(inputs[0]!.hasAttribute("role")).toBe(false);
    expect(inputs[0]!.hasAttribute("aria-expanded")).toBe(false);
    expectField(inputs[1]!);
  });

  it("is added by the component when the one of the page leaves for good", async () => {
    const { control, inputs } = await mount("<input />");
    control.replaceChildren();
    await settle();
    expect(parts().inputs).toHaveLength(1);
    expect(parts().inputs[0]).not.toBe(inputs[0]);
    expectField(parts().inputs[0]!);
  });

  it("is waited for while the browser parses the page", async () => {
    const state = vi.spyOn(document, "readyState", "get").mockReturnValue("loading");
    const input = newInput();
    const added = await watch(() => {});
    expect(added).toEqual([]);
    expect(parts().control.nativeInput).toBeNull();
    parts().control.append(input);
    await settle();
    expectField(input);

    state.mockReturnValue("interactive");
    document.dispatchEvent(new Event("DOMContentLoaded"));
    await settle();
    expect(parts().inputs).toEqual([input]);
  });

  it("does not come, and the component adds one when the page is parsed", async () => {
    const state = vi.spyOn(document, "readyState", "get").mockReturnValue("loading");
    await watch(() => {});
    expect(parts().inputs).toHaveLength(0);
    state.mockReturnValue("interactive");
    document.dispatchEvent(new Event("DOMContentLoaded"));
    await settle();
    expect(parts().inputs).toHaveLength(1);
    expectField(parts().inputs[0]!);
  });
});

describe("the input that hp-combobox-input added", () => {
  it("is still the only one after a move, and after it leaves and comes back", async () => {
    const { combobox, inputs } = await mount();
    document.body.append(document.createElement("section"));
    one("section").append(combobox);
    await settle();
    combobox.remove();
    await settle();
    document.body.append(combobox);
    await settle();
    expect(parts().inputs).toEqual(inputs);
    expectField(inputs[0]!);
  });

  it("is the only one in a copy, which works", async () => {
    const { combobox } = await mount();
    combobox.replaceWith(combobox.cloneNode(true));
    await settle();
    expect(parts().inputs).toHaveLength(1);
    expectField(parts().inputs[0]!);
  });

  it("is not added to an element that left at once", async () => {
    const { combobox, control } = await mount("<input />");
    combobox.remove();
    control.replaceChildren();
    document.body.append(combobox);
    combobox.remove();
    await settle();
    expect(control.children).toHaveLength(0);
  });
});

// The caret would go to the end in some browsers, and an email loses the space that is typed.
it("the text that the user types is not written again", async () => {
  const { combobox, inputs } = await mount("<input />");
  const input = inputs[0]!;
  type(input, "ban");
  const write = vi.spyOn(HTMLInputElement.prototype, "value", "set");
  input.dispatchEvent(new Event("input", { bubbles: true }));
  expect(write).not.toHaveBeenCalled();
  combobox.select("apple");
  expect(input.value).toBe("Apple");
});

it("the Escape that removes the text of a search input does not open the list", async () => {
  const { combobox, inputs, option } = await mount(`<input type="search" />`);
  const input = inputs[0]!;
  type(input, "ban");
  combobox.open = false;
  input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  // The browser does it in the same task.
  type(input, "");
  expect(combobox.open).toBe(false);
  expect(option("apple").getAttribute("data-state")).toBe("visible");
  // The next key can come before a timer.
  input.dispatchEvent(new KeyboardEvent("keydown", { key: "a", bubbles: true }));
  type(input, "a");
  expect(combobox.open).toBe(true);
});
