import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "./index.js";
import type {
  HeadlessTag,
  HeadlessTagContent,
  HeadlessTagDismiss,
  HeadlessTagGroup,
} from "./tag-group.js";

// happy-dom only keeps a WeakRef to the callback of a MutationObserver, so any
// garbage collection silently stops it. Hold it for the duration of the test.
class StrongRef<T> {
  constructor(private _value: T) {}
  deref() {
    return this._value;
  }
}

beforeEach(() => {
  vi.stubGlobal("WeakRef", StrongRef);
});

/** Lets MutationObserver callbacks, timers and animation frames run. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

const tagHtml = (value: string, attrs = "removable") => `
  <hp-tag value="${value}" ${attrs}>
    <hp-tag-content>
      ${value}
      <hp-tag-dismiss aria-label="Remove ${value}">×</hp-tag-dismiss>
    </hp-tag-content>
  </hp-tag>`;

async function render(tags = ["a", "b", "c"].map((v) => tagHtml(v)).join(""), groupAttrs = "") {
  document.body.innerHTML = `
    <button id="outside">outside</button>
    <hp-tag-group aria-label="Filters" ${groupAttrs}>${tags}</hp-tag-group>`;
  await settle();
  return document.querySelector("hp-tag-group") as HeadlessTagGroup;
}

const tag = (value: string) => document.querySelector(`hp-tag[value="${value}"]`) as HeadlessTag;
const dismiss = (value: string) => tag(value).querySelector("hp-tag-dismiss") as HeadlessTagDismiss;
const outside = () => document.getElementById("outside") as HTMLButtonElement;

const press = (target: Element, key: string, init: KeyboardEventInit = {}) => {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  return event;
};

const focusedValue = () => (document.activeElement as HeadlessTag | null)?.value;

/** Values of the tags in the tab sequence. */
const stops = (root: ParentNode = document) =>
  Array.from(root.querySelectorAll<HeadlessTag>('hp-tag[tabindex="0"]'), (t) => t.value);

const removals = (group: Element) => {
  const values: string[] = [];
  group.addEventListener("hp-remove", (e) => values.push((e as CustomEvent).detail.value));
  return values;
};

/** A consumer that removes the tag as soon as it is asked to. */
const removeOnRequest = (group: Element) =>
  group.addEventListener("hp-remove", (e) => (e.target as Element).remove());

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

describe("roles and names", () => {
  it("builds a grid of rows with one cell each", async () => {
    const group = await render();
    const content = tag("a").querySelector("hp-tag-content") as HeadlessTagContent;

    expect(group.getAttribute("data-hp-component")).toBe("tag-group");
    expect(group.getAttribute("role")).toBe("grid");
    expect(tag("a").getAttribute("role")).toBe("row");
    expect(content.getAttribute("role")).toBe("gridcell");
    expect(dismiss("a").getAttribute("role")).toBe("button");
    expect(dismiss("a").getAttribute("tabindex")).toBe("-1");
  });

  it("is a focusable group while empty and a grid once it has tags", async () => {
    const group = await render("");
    expect(group.getAttribute("role")).toBe("group");
    expect(group.getAttribute("tabindex")).toBe("-1");

    group.insertAdjacentHTML("beforeend", tagHtml("a"));
    await settle();
    expect(group.getAttribute("role")).toBe("grid");
    expect(group.hasAttribute("tabindex")).toBe(false);
  });

  it("names the row after the tag text, without the dismiss button", async () => {
    await render();
    expect(tag("a").getAttribute("aria-label")).toBe("a");
  });

  it("updates the row name when the text changes", async () => {
    await render(`<hp-tag value="a"><hp-tag-content><span>Old</span></hp-tag-content></hp-tag>`);
    tag("a").querySelector("span")!.firstChild!.textContent = "New";
    await settle();
    expect(tag("a").getAttribute("aria-label")).toBe("New");
  });

  it("skips hidden content and reads text alternatives", async () => {
    await render(`<hp-tag value="a"><hp-tag-content>
      <img alt="Star" src="x.png"><span aria-hidden="true">*</span> React
    </hp-tag-content></hp-tag>`);
    expect(tag("a").getAttribute("aria-label")).toBe("Star React");
  });

  it("never overwrites a name from the author", async () => {
    await render(`
      <hp-tag value="a" aria-label="Mine"><hp-tag-content>A</hp-tag-content></hp-tag>
      <hp-tag value="b" aria-labelledby="outside"><hp-tag-content>B</hp-tag-content></hp-tag>`);
    expect(tag("a").getAttribute("aria-label")).toBe("Mine");
    expect(tag("b").hasAttribute("aria-label")).toBe(false);
  });

  it("gives way to a name set after its own", async () => {
    await render();
    tag("a").setAttribute("aria-label", "Mine");
    tag("b").setAttribute("aria-labelledby", "outside");
    await settle();
    expect(tag("a").getAttribute("aria-label")).toBe("Mine");
    expect(tag("b").hasAttribute("aria-label")).toBe(false);
  });
});

describe("tab stop and navigation", () => {
  it("has a single tab stop, on the first tag", async () => {
    await render();
    expect(stops()).toEqual(["a"]);
    expect(tag("b").getAttribute("tabindex")).toBe("-1");
  });

  it("moves with the arrows, wrapping, and with Home and End", async () => {
    await render();
    tag("a").focus();
    for (const [key, expected] of [
      ["ArrowRight", "b"],
      ["ArrowDown", "c"],
      ["ArrowRight", "a"],
      ["ArrowLeft", "c"],
      ["ArrowUp", "b"],
      ["Home", "a"],
      ["End", "c"],
    ]) {
      const event = press(document.activeElement!, key);
      expect(focusedValue()).toBe(expected);
      expect(event.defaultPrevented).toBe(true);
      expect(stops()).toEqual([expected]);
    }
  });

  it("skips disabled and hidden tags", async () => {
    await render(
      [tagHtml("a", "disabled"), tagHtml("b"), tagHtml("c", "hidden"), tagHtml("d")].join(""),
    );
    expect(stops()).toEqual(["b"]);
    tag("b").focus();
    press(tag("b"), "ArrowRight");
    expect(focusedValue()).toBe("d");
    press(tag("d"), "Home");
    expect(focusedValue()).toBe("b");
  });

  it("moves to the right neighbour from a focused disabled tag", async () => {
    await render();
    tag("b").focus();
    tag("b").disabled = true;
    press(tag("b"), "ArrowLeft");
    expect(focusedValue()).toBe("a");
  });

  it("does nothing without usable tags", async () => {
    const group = await render("");
    group.focus();
    expect(() => press(group, "ArrowRight")).not.toThrow();
    expect(() => press(group, "End")).not.toThrow();
  });

  it("leaves modified keys to the browser", async () => {
    const group = await render();
    const values = removals(group);
    tag("a").focus();
    expect(press(tag("a"), "ArrowRight", { altKey: true }).defaultPrevented).toBe(false);
    press(tag("a"), "Backspace", { metaKey: true });
    expect(focusedValue()).toBe("a");
    expect(values).toEqual([]);
  });

  it("keeps one tab stop as tags are added, removed and disabled", async () => {
    const group = await render();
    tag("a").disabled = true;
    expect(stops()).toEqual(["b"]);
    tag("b").setAttribute("disabled", "");
    await settle();
    expect(stops()).toEqual(["c"]);
    tag("c").remove();
    await settle();
    expect(stops()).toEqual([]);
    group.insertAdjacentHTML("beforeend", tagHtml("d"));
    await settle();
    expect(stops()).toEqual(["d"]);
    tag("a").disabled = false;
    expect(stops()).toEqual(["a"]);
  });
});

describe("disabled", () => {
  it("follows the group without overwriting the tag's own state", async () => {
    const group = await render(tagHtml("a", "removable disabled") + tagHtml("b"));
    group.disabled = true;

    expect(group.getAttribute("aria-disabled")).toBe("true");
    expect(stops()).toEqual([]);
    expect(tag("b").getAttribute("aria-disabled")).toBe("true");
    expect(tag("b").hasAttribute("data-disabled")).toBe(true);
    expect(dismiss("b").getAttribute("aria-disabled")).toBe("true");
    expect(tag("b").disabled).toBe(false);

    group.disabled = false;
    expect(group.hasAttribute("aria-disabled")).toBe(false);
    expect(tag("a").getAttribute("aria-disabled")).toBe("true");
    expect(tag("b").hasAttribute("aria-disabled")).toBe(false);
    expect(dismiss("b").hasAttribute("aria-disabled")).toBe(false);
    expect(stops()).toEqual(["b"]);
  });

  it("works from the attribute too", async () => {
    const group = await render(undefined, "disabled");
    expect(stops()).toEqual([]);
    group.removeAttribute("disabled");
    await settle();
    expect(stops()).toEqual(["a"]);
  });

  it("emits no hp-remove", async () => {
    const group = await render(tagHtml("a", "removable disabled") + tagHtml("b"));
    const values = removals(group);
    press(tag("a"), "Delete");
    dismiss("a").click();
    group.disabled = true;
    press(tag("b"), "Delete");
    dismiss("b").click();
    expect(values).toEqual([]);
  });
});

describe("removal requests", () => {
  it.each(["Delete", "Backspace"])("emits hp-remove on %s and keeps the tag", async (key) => {
    const group = await render();
    const values = removals(group);
    tag("b").focus();
    const event = press(tag("b"), key);
    await settle();

    expect(values).toEqual(["b"]);
    expect(event.defaultPrevented).toBe(true);
    expect(tag("b")).not.toBeNull();
    expect(focusedValue()).toBe("b");
  });

  it("emits from the tag when the dismiss button is activated", async () => {
    const group = await render();
    let target: EventTarget | null = null;
    group.addEventListener("hp-remove", (e) => (target = e.target));
    const values = removals(group);

    dismiss("b").click();
    press(dismiss("b"), "Enter");
    press(dismiss("b"), " ");

    expect(values).toEqual(["b", "b", "b"]);
    expect(target).toBe(tag("b"));
  });

  it("ignores tags that are not removable and hides their button", async () => {
    const group = await render(tagHtml("a", ""));
    const values = removals(group);
    press(tag("a"), "Delete");
    dismiss("a").click();
    expect(values).toEqual([]);
    expect(dismiss("a").getAttribute("data-state")).toBe("closed");

    tag("a").removable = true;
    expect(tag("a").hasAttribute("data-removable")).toBe(true);
    expect(dismiss("a").getAttribute("data-state")).toBe("open");
    press(tag("a"), "Delete");
    expect(values).toEqual(["a"]);
  });

  it("reports a value set from JavaScript", async () => {
    const group = await render();
    const values = removals(group);
    tag("a").value = "z";
    press(document.querySelector("hp-tag")!, "Delete");
    expect(values).toEqual(["z"]);
  });

  it("leaves keys typed in an editable element alone", async () => {
    const group = await render(`<hp-tag value="a" removable><hp-tag-content>
      <input><span contenteditable="true">x</span>
    </hp-tag-content></hp-tag>${tagHtml("b")}`);
    const values = removals(group);
    for (const selector of ["input", "[contenteditable]"]) {
      const field = document.querySelector<HTMLElement>(selector)!;
      field.focus();
      for (const key of ["Delete", "Backspace", "ArrowRight", "Home"]) {
        expect(press(field, key).defaultPrevented).toBe(false);
      }
      expect(document.activeElement).toBe(field);
    }
    expect(values).toEqual([]);
  });
});

describe("focus after removal", () => {
  it.each([
    ["a", "b"],
    ["b", "c"],
    ["c", "b"],
  ])("removing %s with the keyboard focuses %s", async (removed, expected) => {
    const group = await render();
    removeOnRequest(group);
    tag(removed).focus();
    press(tag(removed), "Delete");
    await settle();
    expect(focusedValue()).toBe(expected);
    expect(stops()).toEqual([expected]);
  });

  it("gives the same result from the dismiss button", async () => {
    const group = await render();
    removeOnRequest(group);
    dismiss("b").focus();
    dismiss("b").click();
    await settle();
    expect(focusedValue()).toBe("c");
  });

  it("gives the same result from a click that did not move focus", async () => {
    const group = await render();
    removeOnRequest(group);
    dismiss("b").click();
    await settle();
    expect(focusedValue()).toBe("c");
  });

  it("waits for a consumer that removes later", async () => {
    await render();
    tag("b").focus();
    await settle();
    tag("b").remove();
    await settle();
    expect(focusedValue()).toBe("c");
  });

  it("works when the browser blurs the removed element", async () => {
    await render();
    tag("b").focus();
    // Chrome fires focusout while it removes the focused element
    tag("b").dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    tag("b").remove();
    await settle();
    expect(focusedValue()).toBe("c");
  });

  it("skips tags that are removed together or are unusable", async () => {
    await render(
      [tagHtml("a"), tagHtml("b"), tagHtml("c"), tagHtml("d", "disabled"), tagHtml("e")].join(""),
    );
    tag("b").focus();
    tag("b").remove();
    tag("c").remove();
    await settle();
    expect(focusedValue()).toBe("e");

    tag("e").remove();
    await settle();
    expect(focusedValue()).toBe("a");
  });

  it("focuses the group once it is empty", async () => {
    const group = await render(tagHtml("a"));
    tag("a").focus();
    tag("a").remove();
    await settle();
    expect(document.activeElement).toBe(group);
    expect(group.getAttribute("role")).toBe("group");
  });

  it("focuses the group when no tag left is usable", async () => {
    const group = await render(tagHtml("a") + tagHtml("b", "disabled"));
    tag("a").focus();
    tag("a").remove();
    await settle();
    expect(document.activeElement).toBe(group);
  });

  it("does not move when a tag without focus is removed", async () => {
    await render();
    tag("a").focus();
    tag("b").remove();
    await settle();
    expect(focusedValue()).toBe("a");

    outside().focus();
    tag("a").remove();
    await settle();
    expect(document.activeElement).toBe(outside());
  });

  it("does not steal focus moved elsewhere before the removal", async () => {
    await render();
    tag("b").focus();
    outside().focus();
    tag("b").remove();
    await settle();
    expect(document.activeElement).toBe(outside());
  });

  it("does not steal focus after a blur to the page", async () => {
    await render();
    tag("b").focus();
    tag("b").blur();
    await settle();
    tag("b").remove();
    await settle();
    expect(document.activeElement).toBe(document.body);
  });

  it("survives a framework that renders the list again", async () => {
    const group = await render();
    tag("b").focus();
    group.innerHTML = tagHtml("a") + tagHtml("b") + tagHtml("c");
    await settle();
    expect(focusedValue()).toBe("b");

    group.innerHTML = tagHtml("a") + tagHtml("c");
    await settle();
    expect(focusedValue()).toBe("c");
  });

  it("falls back to the position when every value changed", async () => {
    const group = await render();
    tag("b").focus();
    group.innerHTML = tagHtml("x") + tagHtml("y") + tagHtml("z");
    await settle();
    expect(focusedValue()).toBe("y");
  });

  it.each([
    ["moved", () => tag("b").parentElement!.append(tag("b"))],
    ["reordered around", () => tag("b").parentElement!.prepend(tag("c"))],
    [
      "wrapped",
      () => {
        const wrapper = document.createElement("div");
        tag("b").before(wrapper);
        wrapper.append(tag("b"));
      },
    ],
  ])("keeps focus on a tag that is %s", async (_, move) => {
    await render();
    tag("b").focus();
    move();
    await settle();
    expect(focusedValue()).toBe("b");
    // and still knows where it is
    tag("b").remove();
    await settle();
    expect(focusedValue()).toBeDefined();
  });

  it("uses the order at the time of removal", async () => {
    const group = await render();
    tag("a").focus();
    group.append(tag("a"));
    await settle();
    tag("a").remove();
    await settle();
    expect(focusedValue()).toBe("c");
  });

  it("tracks a tag focused through its content", async () => {
    await render(
      tagHtml("a") + `<hp-tag value="b"><hp-tag-content><input></hp-tag-content></hp-tag>`,
    );
    document.querySelector("input")!.focus();
    tag("b").remove();
    await settle();
    expect(focusedValue()).toBe("a");
  });

  it("does nothing when the group itself leaves", async () => {
    const group = await render();
    tag("b").focus();
    const spy = vi.spyOn(HTMLElement.prototype, "focus");
    group.remove();
    await settle();
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});

describe("nested groups", () => {
  const nested = () =>
    render(
      `<hp-tag value="outer" removable><hp-tag-content>Outer
        <hp-tag-group aria-label="Inner">${tagHtml("x")}${tagHtml("y")}</hp-tag-group>
      </hp-tag-content></hp-tag>${tagHtml("z")}`,
    );

  it("keeps one tab stop per group and names rows by their own text", async () => {
    await nested();
    expect(stops()).toEqual(["outer", "x"]);
    expect(tag("outer").getAttribute("aria-label")).toBe("Outer");
  });

  it("ignores keys from the inner group", async () => {
    const group = await nested();
    const values = removals(group);
    tag("x").focus();
    press(tag("x"), "ArrowRight");
    expect(focusedValue()).toBe("y");
    press(tag("y"), "Delete");
    // One request, from the inner tag, which bubbles
    expect(values).toEqual(["y"]);
  });

  it("restores focus inside the inner group only", async () => {
    await nested();
    tag("x").focus();
    tag("x").remove();
    await settle();
    expect(focusedValue()).toBe("y");
  });
});

describe("properties", () => {
  it("accepts properties set before the element connects", async () => {
    const group = document.createElement("hp-tag-group") as HeadlessTagGroup;
    const item = document.createElement("hp-tag") as HeadlessTag;
    item.value = "js";
    item.removable = true;
    item.disabled = true;
    item.textContent = "JS";
    group.append(item);
    document.body.append(group);
    await settle();

    expect(item.getAttribute("aria-disabled")).toBe("true");
    expect(item.hasAttribute("data-removable")).toBe(true);
    expect(stops()).toEqual([]);

    item.disabled = false;
    expect(stops()).toEqual(["js"]);
  });

  it("treats a null value as empty", async () => {
    await render();
    const item = tag("a");
    item.value = null as unknown as string;
    expect(item.value).toBe("");
  });
});

describe("names follow the layout, as browsers compute them", () => {
  const nameOf = async (content: string) => {
    await render(`<hp-tag value="a"><hp-tag-content>${content}</hp-tag-content></hp-tag>`);
    return tag("a").getAttribute("aria-label");
  };

  it.each([
    ["<div>Foo</div><div>Bar</div>", "Foo Bar"],
    ["Foo<br>Bar", "Foo Bar"],
    ['<span style="display: block">Status</span><span>Open</span>', "Status Open"],
    ["<span>Status</span><span>Open</span>", "StatusOpen"],
    ["Re<b>act</b>", "React"],
    ['<img alt="Star" src="x.png">React', "Star React"],
    ['<span style="display: none">H</span>V', "V"],
    ['<span style="visibility: hidden">H</span>V', "V"],
    ['<span style="visibility: hidden">H<i style="visibility: visible">i</i></span>V', "iV"],
  ])("names %s as %s", async (content, expected) => {
    expect(await nameOf(content)).toBe(expected);
  });

  it("keeps the name of a tag that is invisible as a whole", async () => {
    await render(
      `<hp-tag value="a" style="visibility: hidden"><hp-tag-content>A</hp-tag-content></hp-tag>`,
    );
    expect(tag("a").getAttribute("aria-label")).toBe("A");
  });
});

describe("editable content", () => {
  it("leaves keys typed in a field inside a shadow root alone", async () => {
    const group = await render(
      `<hp-tag value="a" removable><hp-tag-content><div></div></hp-tag-content></hp-tag>${tagHtml("b")}`,
    );
    const values = removals(group);
    const root = tag("a").querySelector("div")!.attachShadow({ mode: "open" });
    root.innerHTML = "<input>";
    const field = root.querySelector("input")!;
    for (const key of ["Backspace", "End"]) {
      expect(press(field, key, { composed: true }).defaultPrevented).toBe(false);
    }
    expect(values).toEqual([]);
  });

  it("handles keys in a group that sits inside an editor", async () => {
    document.body.innerHTML = `<div contenteditable="true">
      <hp-tag-group aria-label="F" contenteditable="false">${tagHtml("a")}${tagHtml("b")}</hp-tag-group>
    </div>`;
    await settle();
    const values = removals(document.querySelector("hp-tag-group")!);
    tag("a").focus();
    press(tag("a"), "ArrowRight");
    expect(focusedValue()).toBe("b");
    press(tag("b"), "Delete");
    expect(values).toEqual(["b"]);
  });
});

describe("hidden tags and shadow roots", () => {
  it("focuses the group when only hidden tags are left", async () => {
    const group = await render(tagHtml("a") + tagHtml("b", "hidden"));
    tag("a").focus();
    tag("a").remove();
    await settle();
    expect(group.getAttribute("tabindex")).toBe("-1");
    expect(document.activeElement).toBe(group);
  });

  it("keeps a focused empty group focusable inside a shadow root", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    const root = host.attachShadow({ mode: "open" });
    root.innerHTML = '<hp-tag-group aria-label="F"></hp-tag-group>';
    const group = root.querySelector("hp-tag-group") as HeadlessTagGroup;
    await settle();
    group.focus();
    group.innerHTML = tagHtml("a");
    await settle();
    expect(root.activeElement).toBe(group);
    expect(group.getAttribute("tabindex")).toBe("-1");
  });
});

describe("batched updates", () => {
  const many = (count: number) =>
    Array.from({ length: count }, (_, i) => tagHtml(`t${i}`)).join("");
  const spyOnSync = () =>
    vi.spyOn(customElements.get("hp-tag-group")!.prototype as HeadlessTagGroup, "_sync");

  it("syncs the group a fixed number of times when many tags arrive", async () => {
    const spy = spyOnSync();
    await render(many(50));
    expect(spy.mock.calls.length).toBeLessThan(10);
    expect(stops()).toEqual(["t0"]);
  });

  it("batches property writes and ends in the right state", async () => {
    await render(many(50));
    const spy = spyOnSync();
    for (let i = 0; i < 49; i++) tag(`t${i}`).disabled = true;
    await settle();
    expect(spy.mock.calls.length).toBeLessThan(10);
    expect(stops()).toEqual(["t49"]);
  });
});

describe("writes that leave no attribute behind", () => {
  it("still ends in the right state", async () => {
    await render(tagHtml("a"));
    // Lit reflects later, and by then there is no attribute to change
    tag("a").disabled = true;
    tag("a").disabled = false;
    await settle();
    expect(stops()).toEqual(["a"]);
  });
});

describe("guards", () => {
  it("does not take back focus moved right after the removal", async () => {
    await render();
    tag("a").focus();
    tag("a").remove();
    outside().focus();
    await settle();
    expect(document.activeElement).toBe(outside());
  });

  it("does not remove the outer tag for an inner one that is not removable", async () => {
    const group = await render(
      `<hp-tag value="outer" removable><hp-tag-content>Outer
        <hp-tag-group aria-label="Inner">${tagHtml("x", "")}</hp-tag-group>
      </hp-tag-content></hp-tag>`,
    );
    const values = removals(group);
    press(tag("x"), "Delete");
    expect(values).toEqual([]);
  });

  it("leaves Ctrl combinations and keys already handled alone", async () => {
    const group = await render();
    const values = removals(group);
    press(tag("a"), "Delete", { ctrlKey: true });
    tag("a").addEventListener("keydown", (e) => e.preventDefault());
    press(tag("a"), "Delete");
    expect(values).toEqual([]);
  });

  it("returns to the last used tag", async () => {
    const group = await render();
    tag("b").focus();
    outside().focus();
    group.insertAdjacentHTML("beforeend", tagHtml("d"));
    await settle();
    expect(stops()).toEqual(["b"]);
  });

  it("stops observing once disconnected", async () => {
    const group = await render();
    group.remove();
    await settle();
    const spy = vi.spyOn(group, "_sync");
    group.append(document.createElement("span"));
    await settle();
    expect(spy).not.toHaveBeenCalled();
  });
});

describe("reflection", () => {
  it("reflects properties set from JavaScript to attributes", async () => {
    const group = await render();
    group.disabled = true;
    tag("a").disabled = true;
    tag("b").removable = false;
    const item = tag("c");
    item.value = "z";
    await settle();
    expect(group.hasAttribute("disabled")).toBe(true);
    expect(document.querySelector("hp-tag")!.hasAttribute("disabled")).toBe(true);
    expect(tag("b").hasAttribute("removable")).toBe(false);
    expect(item.getAttribute("value")).toBe("z");
  });

  it("writes no value attribute by default", async () => {
    await render(`<hp-tag><hp-tag-content>A</hp-tag-content></hp-tag>`);
    expect(document.querySelector("hp-tag")!.hasAttribute("value")).toBe(false);
  });
});
