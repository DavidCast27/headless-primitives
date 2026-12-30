import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "./index.js";
import type { HeadlessCombobox } from "./combobox.js";

// The list closes when the page or a container of the input scrolls, but not on the scroll that
// brings its own highlighted option into view. happy-dom has no layout and never scrolls, so the
// tests send the events that a browser sends. The `scroll` of a call to scrollIntoView() arrives
// in the next frame, or in the one after it.
describe("hp-combobox and the scroll around it", () => {
  let combobox: HeadlessCombobox;
  let input: HTMLInputElement;
  let scroller: HTMLElement;
  let events: string[];

  const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
  const twoFrames = () => nextFrame().then(nextFrame);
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
    vi.restoreAllMocks();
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
      await twoFrames();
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

  // The page scrolls back when the list gets shorter and the page is not as tall as before,
  // also when the highlight stays on its option or no option is left.
  it.each([
    ["keeps the highlighted option", "a"],
    ["leaves no option", "zzz"],
  ])("stays open when typing makes the list shorter and %s", async (_name, text) => {
    open();
    await twoFrames();
    type(text);
    await nextFrame();
    scrollPage();
    expect(combobox.open).toBe(true);
    expect(events).toEqual(["hp-open"]);

    await twoFrames();
    scrollPage();
    expect(combobox.open).toBe(false);
  });

  it("stays open when openCombobox() scrolls to the last option", () => {
    combobox.openCombobox("last");
    scrollPage();
    expect(combobox.open).toBe(true);
    expect(events).toEqual(["hp-open"]);
  });

  // The scroll is reported one frame later when the highlight changes after the scroll events of
  // a frame and before its callbacks, as in a listener of `transitionend`, and when the page
  // scrolls back because the list got shorter.
  it.each([
    ["the page", scrollPage],
    ["a container of the input", scrollContainer],
  ])("stays open when the scroll of %s is reported a frame late", async (_name, scroll) => {
    open();
    await nextFrame();
    scroll();
    expect(combobox.open).toBe(true);
    expect(events).toEqual(["hp-open"]);
  });

  it.each([
    ["the page scrolls", scrollPage],
    ["a container of the input scrolls", scrollContainer],
    ["the window is resized", () => window.dispatchEvent(new Event("resize"))],
  ])("closes when %s two frames after the highlight", async (_name, act) => {
    open();
    await twoFrames();
    act();
    expect(combobox.open).toBe(false);
    expect(events).toEqual(["hp-open", "hp-close"]);
  });

  it("closes on a scroll two frames after a key moved the highlight", async () => {
    open();
    await twoFrames();
    press("ArrowDown");
    await twoFrames();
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

  it("cancels the pending frame when it leaves the document", async () => {
    open();
    await twoFrames();
    const request = vi.spyOn(globalThis, "requestAnimationFrame");
    const cancel = vi.spyOn(globalThis, "cancelAnimationFrame");
    press("ArrowDown");
    expect(request).toHaveBeenCalledTimes(1);
    const frame = request.mock.results[0].value;
    combobox.remove();
    expect(cancel).toHaveBeenCalledWith(frame);
  });

  // The gap is written as `top`. Written after the scroll, it moves the option out of view again.
  it("puts the list in its place before it scrolls to the highlighted option", () => {
    const content = combobox.querySelector<HTMLElement>("hp-combobox-content")!;
    let top = "";
    vi.spyOn(option("apple"), "scrollIntoView").mockImplementation(() => {
      top = content.style.top;
    });
    open();
    expect(top).toBe("6px");
  });

  // The highlight stays on its option when it comes back, and no new frame replaces the one
  // that was cancelled.
  it("closes on a scroll after it left the document in the frame of a highlight", async () => {
    open();
    const parent = combobox.parentElement!;
    combobox.remove();
    parent.append(combobox);
    await twoFrames();
    expect(combobox.open).toBe(true);
    scrollPage();
    expect(combobox.open).toBe(false);
  });

  it("cancels the pending frame of the highlight before", async () => {
    open();
    await twoFrames();
    const request = vi.spyOn(globalThis, "requestAnimationFrame");
    const cancel = vi.spyOn(globalThis, "cancelAnimationFrame");
    press("ArrowDown");
    press("ArrowDown");
    expect(request).toHaveBeenCalledTimes(2);
    expect(cancel.mock.calls).toEqual([[request.mock.results[0].value]]);
  });
});
