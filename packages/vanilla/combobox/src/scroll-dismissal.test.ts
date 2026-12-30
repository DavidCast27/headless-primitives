import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "./index.js";
import type { HeadlessCombobox } from "./combobox.js";

// The list closes when the page or a container of the input scrolls, but not on the scroll that
// brings its own highlighted option into view. happy-dom has no layout and never scrolls, so the
// tests send the events that a browser sends: the `scroll` of a call to scrollIntoView() arrives
// before the next frame.
describe("hp-combobox and the scroll around it", () => {
  let combobox: HeadlessCombobox;
  let input: HTMLInputElement;
  let scroller: HTMLElement;
  let events: string[];

  const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
  const press = (key: string) =>
    input.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  const type = (text: string) => {
    input.value = text;
    input.dispatchEvent(new Event("input", { bubbles: true }));
  };
  // Focus opens the list.
  const open = () => input.focus();
  const scrollPage = () => window.dispatchEvent(new Event("scroll"));
  const scrollContainer = () => scroller.dispatchEvent(new Event("scroll"));
  const option = (value: string) => combobox.querySelector<HTMLElement>(`[value="${value}"]`)!;

  beforeEach(async () => {
    document.body.innerHTML = `
      <div id="scroller" style="overflow: auto">
        <hp-combobox>
          <hp-combobox-input></hp-combobox-input>
          <hp-combobox-content>
            <hp-combobox-option value="apple">Apple</hp-combobox-option>
            <hp-combobox-option value="banana">Banana</hp-combobox-option>
            <hp-combobox-option value="cherry">Cherry</hp-combobox-option>
          </hp-combobox-content>
        </hp-combobox>
      </div>`;
    combobox = document.querySelector("hp-combobox")!;
    // The root connects before hp-combobox-input has its input, and binds it in the next frame.
    await nextFrame();
    input = combobox.querySelector("input")!;
    scroller = document.querySelector("#scroller")!;
    events = [];
    for (const name of ["hp-open", "hp-close"]) {
      combobox.addEventListener(name, () => events.push(name));
    }
  });

  afterEach(() => {
    // happy-dom keeps the listeners of a combobox that is removed while it is open
    combobox.open = false;
    document.body.replaceChildren();
  });

  it.each([
    ["the page", scrollPage],
    ["a container of the input", scrollContainer],
  ])("stays open when opening scrolls %s to the highlighted option", (_name, scroll) => {
    open();
    scroll();
    expect(combobox.open).toBe(true);
    expect(events).toEqual(["hp-open"]);
  });

  it.each(["ArrowDown", "ArrowUp", "Home", "End"])(
    "stays open when %s scrolls to the option it highlights",
    async (key) => {
      open();
      await nextFrame();
      press(key);
      scrollPage();
      scrollContainer();
      expect(combobox.open).toBe(true);
      expect(events).toEqual(["hp-open"]);
    },
  );

  it("stays open when typing scrolls to the first option that matches", async () => {
    open();
    press("End");
    await nextFrame();
    type("an");
    scrollPage();
    expect(combobox.open).toBe(true);
  });

  it("stays open when openCombobox() scrolls to the last option", () => {
    combobox.openCombobox("last");
    scrollPage();
    expect(combobox.open).toBe(true);
    expect(events).toEqual(["hp-open"]);
  });

  it.each([
    ["the page scrolls", scrollPage],
    ["a container of the input scrolls", scrollContainer],
    ["the window is resized", () => window.dispatchEvent(new Event("resize"))],
  ])("closes when %s after the frame of the highlight", async (_name, act) => {
    open();
    await nextFrame();
    act();
    expect(combobox.open).toBe(false);
    expect(events).toEqual(["hp-open", "hp-close"]);
  });

  it("closes on a scroll in the frame after a key moved the highlight", async () => {
    open();
    await nextFrame();
    press("ArrowDown");
    await nextFrame();
    scrollPage();
    expect(combobox.open).toBe(false);
  });

  // No option is scrolled to on a resize, so it never comes from the combobox itself.
  it("closes on a resize in the frame in which it opened", () => {
    open();
    window.dispatchEvent(new Event("resize"));
    expect(combobox.open).toBe(false);
  });

  // With `scroll-behavior: smooth` on the page, a scroll with the default behavior lasts many
  // frames, and its events could not be told apart from a scroll by the user.
  it("scrolls to the highlighted option at once, whatever the scroll behavior of the page", () => {
    const scrollIntoView = vi.spyOn(option("banana"), "scrollIntoView");
    open();
    press("ArrowDown");
    expect(scrollIntoView.mock.calls).toEqual([[{ block: "nearest", behavior: "instant" }]]);
  });
});
