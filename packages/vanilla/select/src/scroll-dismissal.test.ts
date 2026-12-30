import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "./index.js";
import type { HeadlessSelect } from "./select.js";

// The list closes when the page or a container of the trigger scrolls, but not on the scroll that
// brings its own highlighted option into view. happy-dom has no layout and never scrolls, so the
// tests send the events that a browser sends. The `scroll` of a call to scrollIntoView() arrives
// in the next frame, or in the one after it.
describe("hp-select and the scroll around it", () => {
  let select: HeadlessSelect;
  let trigger: HTMLElement;
  let scroller: HTMLElement;
  let events: string[];

  const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
  const twoFrames = () => nextFrame().then(nextFrame);
  const press = (key: string) =>
    trigger.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  const scrollPage = () => window.dispatchEvent(new Event("scroll"));
  const scrollContainer = () => scroller.dispatchEvent(new Event("scroll"));
  const item = (value: string) => select.querySelector<HTMLElement>(`[value="${value}"]`)!;

  beforeEach(async () => {
    document.body.innerHTML = `
      <div id="scroller" style="overflow: auto">
        <hp-select>
          <hp-select-trigger><hp-select-value></hp-select-value></hp-select-trigger>
          <hp-select-content>
            <hp-select-item value="a">A</hp-select-item>
            <hp-select-item value="b">B</hp-select-item>
            <hp-select-item value="c">C</hp-select-item>
          </hp-select-content>
        </hp-select>
      </div>`;
    select = document.querySelector("hp-select")!;
    trigger = select.querySelector("hp-select-trigger")!;
    scroller = document.querySelector("#scroller")!;
    events = [];
    for (const type of ["hp-open", "hp-close"]) {
      select.addEventListener(type, () => events.push(type));
    }
    trigger.focus();
    // The select syncs once more in the frame after it connects.
    await nextFrame();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    // happy-dom keeps the listeners of a select that is removed while it is open
    select.open = false;
    document.body.replaceChildren();
  });

  it.each([
    ["the page", scrollPage],
    ["a container of the trigger", scrollContainer],
  ])("stays open when opening scrolls %s to the highlighted option", (_name, scroll) => {
    trigger.click();
    scroll();
    expect(select.open).toBe(true);
    expect(events).toEqual(["hp-open"]);
  });

  it.each(["ArrowDown", "ArrowUp", "Home", "End"])(
    "stays open when %s scrolls to the option it highlights",
    async (key) => {
      trigger.click();
      await twoFrames();
      press(key);
      scrollPage();
      scrollContainer();
      expect(select.open).toBe(true);
      expect(events).toEqual(["hp-open"]);
    },
  );

  it("stays open when openSelect() scrolls to the last option", () => {
    select.openSelect("last");
    scrollPage();
    expect(select.open).toBe(true);
    expect(events).toEqual(["hp-open"]);
  });

  // The scroll is reported one frame later when the highlight changes after the scroll events of
  // a frame and before its callbacks, as in a listener of `transitionend`, and when the page
  // scrolls back because the list got shorter.
  it.each([
    ["the page", scrollPage],
    ["a container of the trigger", scrollContainer],
  ])("stays open when the scroll of %s is reported a frame late", async (_name, scroll) => {
    trigger.click();
    await nextFrame();
    scroll();
    expect(select.open).toBe(true);
    expect(events).toEqual(["hp-open"]);
  });

  it.each([
    ["the page scrolls", scrollPage],
    ["a container of the trigger scrolls", scrollContainer],
    ["the window is resized", () => window.dispatchEvent(new Event("resize"))],
  ])("closes when %s two frames after the highlight", async (_name, act) => {
    trigger.click();
    await twoFrames();
    act();
    expect(select.open).toBe(false);
    expect(events).toEqual(["hp-open", "hp-close"]);
  });

  it("closes on a scroll two frames after a key moved the highlight", async () => {
    trigger.click();
    await twoFrames();
    press("ArrowDown");
    await twoFrames();
    scrollPage();
    expect(select.open).toBe(false);
  });

  // No option is scrolled to on a resize, so it never comes from the select itself.
  it("closes on a resize in the frame in which it opened", () => {
    trigger.click();
    window.dispatchEvent(new Event("resize"));
    expect(select.open).toBe(false);
  });

  // With `scroll-behavior: smooth` on the page, a scroll with the default behavior lasts many
  // frames, and its events could not be told apart from a scroll by the user.
  it("scrolls to the highlighted option at once, whatever the scroll behavior of the page", () => {
    const scrollIntoView = vi.spyOn(item("b"), "scrollIntoView");
    trigger.click();
    press("ArrowDown");
    expect(scrollIntoView.mock.calls).toEqual([[{ block: "nearest", behavior: "instant" }]]);
  });

  it("cancels the pending frame when it leaves the document", async () => {
    trigger.click();
    await twoFrames();
    const request = vi.spyOn(globalThis, "requestAnimationFrame");
    const cancel = vi.spyOn(globalThis, "cancelAnimationFrame");
    press("ArrowDown");
    expect(request).toHaveBeenCalledTimes(1);
    const frame = request.mock.results[0].value;
    select.remove();
    expect(cancel).toHaveBeenCalledWith(frame);
  });

  // The gap is written as `top`. Written after the scroll, it moves the option out of view again.
  it("puts the list in its place before it scrolls to the highlighted option", () => {
    const content = select.querySelector<HTMLElement>("hp-select-content")!;
    let top = "";
    vi.spyOn(item("a"), "scrollIntoView").mockImplementation(() => {
      top = content.style.top;
    });
    trigger.click();
    expect(top).toBe("6px");
  });

  // Without items, nothing is highlighted when it comes back, and no new frame replaces the
  // one that was cancelled.
  it("closes on a scroll after it left the document in the frame of a highlight", async () => {
    trigger.click();
    const parent = select.parentElement!;
    select.remove();
    select.querySelector("hp-select-content")!.replaceChildren();
    parent.append(select);
    await twoFrames();
    expect(select.open).toBe(true);
    scrollPage();
    expect(select.open).toBe(false);
  });

  it("cancels the pending frame of the highlight before", async () => {
    trigger.click();
    await twoFrames();
    const request = vi.spyOn(globalThis, "requestAnimationFrame");
    const cancel = vi.spyOn(globalThis, "cancelAnimationFrame");
    press("ArrowDown");
    press("ArrowDown");
    expect(request).toHaveBeenCalledTimes(2);
    expect(cancel.mock.calls).toEqual([[request.mock.results[0].value]]);
  });
});
