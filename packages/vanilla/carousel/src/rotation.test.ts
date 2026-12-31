import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import "./index.js";
import type { HpCarousel } from "./carousel.js";

const INTERVAL = 1000;

const SLIDES = `
  <hp-carousel-content>
    <hp-carousel-item><a href="#a" class="link">A</a><a href="#a2" class="second">A2</a></hp-carousel-item>
    <hp-carousel-item><a href="#b">B</a></hp-carousel-item>
    <hp-carousel-item><a href="#c">C</a></hp-carousel-item>
  </hp-carousel-content>
  <hp-carousel-next>Next</hp-carousel-next>
`;

let carousel: HpCarousel;
let changes: number[];

function mount(attributes = "autoplay") {
  document.body.innerHTML = `
    <hp-carousel loop interval="${INTERVAL}" ${attributes}>${SLIDES}</hp-carousel>
    <button id="outside">Outside</button>
    <div id="other"></div>
  `;
  carousel = find<HpCarousel>("hp-carousel");
  changes = changesOf(carousel);
}

const find = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector) as T;
const content = () => find("hp-carousel-content");
const live = () => content().getAttribute("aria-live");
const wait = (ms: number) => vi.advanceTimersByTime(ms);

function changesOf(target: HpCarousel) {
  const seen: number[] = [];
  target.addEventListener("hp-change", (event) => {
    if (event.target === target) seen.push((event as CustomEvent).detail.activeIndex);
  });
  return seen;
}

/** Moves the pointer as a browser does: enter and leave do not bubble, over does. */
function pointer(type: string, target: Element, pointerType = "mouse") {
  const bubbles = !["pointerenter", "pointerleave"].includes(type);
  target.dispatchEvent(new PointerEvent(type, { bubbles, composed: true, pointerType }));
}
const enter = (target: Element = carousel) => pointer("pointerenter", target);
const leave = (target: Element = carousel) => pointer("pointerleave", target);

/** Runs `act` without the focusout that some browsers do not send. */
function withoutFocusOut(act: () => void) {
  const swallow = (event: Event) => event.stopImmediatePropagation();
  window.addEventListener("focusout", swallow, true);
  act();
  window.removeEventListener("focusout", swallow, true);
}

/** Replaces the media query of the page with one that the test controls. */
function stubMotion(reduce: boolean) {
  const query = Object.assign(new EventTarget(), { matches: reduce });
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => query),
  );
  return (value: boolean) => {
    query.matches = value;
    query.dispatchEvent(new Event("change"));
  };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("pointer on the carousel", () => {
  beforeEach(() => mount());

  test("holds the rotation", () => {
    enter();
    wait(INTERVAL * 5);
    expect(changes).toEqual([]);
  });

  test("goes on with a full interval when the pointer leaves", () => {
    wait(INTERVAL - 1);
    enter();
    wait(INTERVAL * 5);
    leave();
    wait(INTERVAL - 1);
    expect(changes).toEqual([]);
    wait(1);
    expect(changes).toEqual([1]);
  });

  // A browser sends no pointerenter for a carousel that lands under a still pointer.
  test("holds the rotation when the pointer moves without having entered", () => {
    pointer("pointermove", find(".link"));
    wait(INTERVAL * 5);
    expect(changes).toEqual([]);
  });

  test("a pointer seen elsewhere has left, even without a pointerleave", () => {
    enter();
    pointer("pointerover", find(".link"));
    wait(INTERVAL);
    expect(changes).toEqual([]);
    pointer("pointerover", find("#outside"));
    wait(INTERVAL);
    expect(changes).toEqual([1]);
  });

  test("a finger holds the rotation until it is lifted", () => {
    pointer("pointerenter", carousel, "touch");
    wait(INTERVAL * 5);
    expect(changes).toEqual([]);
    pointer("pointerleave", carousel, "touch");
    wait(INTERVAL);
    expect(changes).toEqual([1]);
  });

  test("the controls still work while the rotation is held", () => {
    enter();
    find("hp-carousel-next").click();
    expect(changes).toEqual([1]);
  });
});

describe("focus on the carousel", () => {
  beforeEach(() => mount());

  test.each([".link", "hp-carousel-next"])("holds the rotation on %s", (selector) => {
    find(selector).focus();
    wait(INTERVAL * 5);
    expect(changes).toEqual([]);
    expect(document.activeElement).toBe(find(selector));
  });

  test("goes on with a full interval when the focus leaves", () => {
    wait(INTERVAL - 1);
    find(".link").focus();
    wait(INTERVAL * 5);
    find("#outside").focus();
    wait(INTERVAL - 1);
    expect(changes).toEqual([]);
    wait(1);
    expect(changes).toEqual([1]);
  });

  test("moving the focus inside the carousel does not resume the rotation in between", async () => {
    find(".link").focus();
    const written: MutationRecord[] = [];
    const observer = new MutationObserver((records) => written.push(...records));
    observer.observe(content(), { attributeFilter: ["aria-live"] });
    find(".second").focus();
    await vi.advanceTimersByTimeAsync(0);
    observer.disconnect();
    expect(written).toEqual([]);
    expect(live()).toBe("polite");
  });

  test("the pointer leaving does not resume it while the focus stays", () => {
    enter();
    find(".link").focus();
    leave();
    wait(INTERVAL * 5);
    expect(changes).toEqual([]);
  });

  test("the focus leaving does not resume it while the pointer stays", () => {
    enter();
    find(".link").focus();
    find(".link").blur();
    wait(INTERVAL * 5);
    expect(changes).toEqual([]);
  });

  // The window lost the focus, but it comes back to the same element.
  test("a window that loses the focus does not resume it", () => {
    find(".link").focus();
    find(".link").dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    window.dispatchEvent(new Event("blur"));
    wait(INTERVAL * 5);
    expect(changes).toEqual([]);
  });

  test("resumes when the focused element is removed without a focusout", async () => {
    find(".link").focus();
    withoutFocusOut(() => {
      find(".link").blur();
      find(".link").remove();
    });
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(INTERVAL);
    expect(changes).toEqual([1]);
  });

  // The focus enters an iframe without a focusin. The active element is the iframe.
  test("never changes the slide when the focus got in without an event", () => {
    const swallow = (event: Event) => event.stopImmediatePropagation();
    window.addEventListener("focusin", swallow, true);
    find(".link").focus();
    window.removeEventListener("focusin", swallow, true);
    expect(live()).toBe("off");
    wait(INTERVAL * 5);
    expect(changes).toEqual([]);
    expect(live()).toBe("polite");
  });

  // Leaving an iframe sends the focus event of the window and nothing else.
  test("resumes when the window gets the focus back from an iframe", () => {
    find(".link").focus();
    withoutFocusOut(() => find(".link").blur());
    window.dispatchEvent(new Event("focus"));
    wait(INTERVAL);
    expect(changes).toEqual([1]);
  });

  test("holds the rotation inside a shadow root", () => {
    const host = find("#other");
    host.attachShadow({ mode: "open" }).append(carousel);
    const link = carousel.querySelector<HTMLElement>(".link")!;
    link.focus();
    Object.defineProperty(host.shadowRoot, "activeElement", { value: link, configurable: true });
    wait(INTERVAL * 5);
    expect(changes).toEqual([]);
  });
});

describe("start() and stop()", () => {
  test("stop() while held stays stopped after the pointer leaves", () => {
    mount();
    enter();
    carousel.stop();
    leave();
    wait(INTERVAL * 5);
    expect(changes).toEqual([]);
  });

  test("start() while held waits for the pointer to leave", () => {
    mount("");
    enter();
    carousel.start();
    wait(INTERVAL * 5);
    expect(changes).toEqual([]);
    leave();
    wait(INTERVAL);
    expect(changes).toEqual([1]);
  });

  test("the pointer leaving does not start a rotation that nobody asked for", () => {
    mount("");
    enter();
    leave();
    wait(INTERVAL * 5);
    expect(changes).toEqual([]);
  });

  test("a new interval while held does not start the timer, and applies later", () => {
    mount();
    enter();
    carousel.interval = 200;
    wait(INTERVAL * 5);
    expect(changes).toEqual([]);
    leave();
    wait(200);
    expect(changes).toEqual([1]);
  });

  test("removing autoplay while held stays stopped", () => {
    mount();
    enter();
    carousel.autoplay = false;
    leave();
    wait(INTERVAL * 5);
    expect(changes).toEqual([]);
  });
});

describe("carousel that nobody asked to rotate", () => {
  test("watches the page only from the first request, and once", () => {
    stubMotion(false);
    const observe = vi.spyOn(MutationObserver.prototype, "observe");
    const listen = vi.spyOn(window, "addEventListener");
    try {
      mount("");
      expect(window.matchMedia).not.toHaveBeenCalled();
      expect(observe).not.toHaveBeenCalled();
      expect(listen).not.toHaveBeenCalled();

      carousel.start();
      const attached = listen.mock.calls.length;
      expect(attached).toBeGreaterThan(0);
      carousel.stop();
      carousel.start();
      expect(window.matchMedia).toHaveBeenCalledTimes(1);
      expect(observe).toHaveBeenCalledTimes(1);
      expect(listen).toHaveBeenCalledTimes(attached);
    } finally {
      observe.mockRestore();
      listen.mockRestore();
    }
  });

  test("watches the page again after a move", () => {
    mount("");
    carousel.start();
    find("#other").append(carousel);
    enter();
    pointer("pointerover", find("#outside"));
    wait(INTERVAL);
    expect(changes).toEqual([1]);
  });
});

describe("nothing left to rotate", () => {
  const LAST = 2;

  beforeEach(() => {
    mount();
    carousel.loop = false;
  });

  test("the rotation ends on the last slide", () => {
    wait(INTERVAL * LAST);
    expect(changes).toEqual([1, LAST]);
    expect(live()).toBe("polite");
    expect(vi.getTimerCount()).toBe(0);
  });

  test("goes on when the user goes back", () => {
    wait(INTERVAL * LAST);
    carousel.previous();
    expect(live()).toBe("off");
    wait(INTERVAL);
    expect(changes).toEqual([1, LAST, 1, LAST]);
  });

  test("goes on when loop is turned on", () => {
    wait(INTERVAL * LAST);
    carousel.loop = true;
    expect(live()).toBe("off");
    wait(INTERVAL);
    expect(changes).toEqual([1, LAST, 0]);
  });

  test("goes on when a slide is added, and ends when it is removed", async () => {
    wait(INTERVAL * LAST);
    const added = document.createElement("hp-carousel-item");
    content().append(added);
    await vi.advanceTimersByTimeAsync(50);
    expect(live()).toBe("off");
    added.remove();
    await vi.advanceTimersByTimeAsync(50);
    expect(live()).toBe("polite");
    content().append(added);
    await vi.advanceTimersByTimeAsync(INTERVAL + 50);
    expect(changes).toEqual([1, LAST, LAST + 1]);
  });

  test("stays ended when the user goes back after stop()", () => {
    wait(INTERVAL * LAST);
    carousel.stop();
    carousel.previous();
    wait(INTERVAL * 5);
    expect(changes).toEqual([1, LAST, 1]);
  });

  // Vue assigns the text of a static attribute, such as loop="true", as a property.
  test.each(["true", 1])("loop = %j counts as true and runs a single timer", (value) => {
    mount();
    carousel.loop = value as unknown as boolean;
    expect(carousel.loop).toBe(true);
    wait(INTERVAL * 5);
    expect(changes).toEqual([1, 2, 0, 1, 2]);
  });

  test("a single slide does not rotate, not even with loop", () => {
    document.body.innerHTML = `
      <hp-carousel loop autoplay>
        <hp-carousel-content><hp-carousel-item>A</hp-carousel-item></hp-carousel-content>
      </hp-carousel>
    `;
    wait(50);
    expect(live()).toBe("polite");
  });
});

describe("carousel that is moved or removed", () => {
  beforeEach(() => mount());

  test("forgets the pointer that was on it", () => {
    enter();
    find("#other").append(carousel);
    wait(INTERVAL);
    expect(changes).toEqual([1]);
  });

  test("forgets the focus that was in it", () => {
    find(".link").focus();
    withoutFocusOut(() => {
      find(".link").blur();
      find("#other").append(carousel);
    });
    wait(INTERVAL);
    expect(changes).toEqual([1]);
  });

  test("holds and resumes again after it is moved", () => {
    find("#other").append(carousel);
    enter();
    wait(INTERVAL * 5);
    expect(changes).toEqual([]);
    leave();
    wait(INTERVAL);
    expect(changes).toEqual([1]);
  });

  test("does not run while it is out of the page", () => {
    carousel.remove();
    carousel.start();
    wait(INTERVAL * 5);
    expect(changes).toEqual([]);
  });

  test("stays stopped after a move when the user stopped it", () => {
    carousel.stop();
    find("#other").append(carousel);
    wait(INTERVAL * 5);
    expect(changes).toEqual([]);
  });

  test("keeps going after a move when the user started it", () => {
    mount("");
    carousel.start();
    find("#other").append(carousel);
    wait(INTERVAL);
    expect(changes).toEqual([1]);
  });
});

describe("aria-live of the content", () => {
  test("is off only while the timer runs", () => {
    mount();
    expect(live()).toBe("off");
    enter();
    expect(live()).toBe("polite");
    leave();
    expect(live()).toBe("off");
    find(".link").focus();
    expect(live()).toBe("polite");
    find(".link").blur();
    expect(live()).toBe("off");
    carousel.stop();
    expect(live()).toBe("polite");
    carousel.start();
    expect(live()).toBe("off");
  });

  test("is polite without autoplay", () => {
    mount("");
    expect(live()).toBe("polite");
  });

  test.each([
    ["the pointer", () => [enter(), leave()]],
    ["the focus", () => [find(".link").focus(), find(".link").blur()]],
  ])("%s leaves the value of the author alone when nobody asked to rotate", (_name, visit) => {
    mount("");
    content().setAttribute("aria-live", "off");
    visit();
    expect(live()).toBe("off");
    content().setAttribute("aria-live", "assertive");
    visit();
    expect(live()).toBe("assertive");
  });

  test("a new interval does not write it", async () => {
    mount();
    const written: MutationRecord[] = [];
    const observer = new MutationObserver((records) => written.push(...records));
    observer.observe(content(), { attributeFilter: ["aria-live"] });
    carousel.interval = 200;
    await vi.advanceTimersByTimeAsync(0);
    observer.disconnect();
    expect(written).toEqual([]);
  });

  test("follows the carousel when the content connects later", () => {
    mount();
    const late = content();
    late.remove();
    late.removeAttribute("aria-live");
    carousel.append(late);
    expect(live()).toBe("off");
    late.remove();
    enter();
    carousel.append(late);
    expect(live()).toBe("polite");
  });

  test("goes back to polite when the content leaves the carousel", () => {
    mount();
    find("#other").append(content());
    expect(live()).toBe("polite");
  });
});

describe("prefers-reduced-motion", () => {
  test("autoplay does not start by itself", () => {
    stubMotion(true);
    mount();
    wait(INTERVAL * 5);
    expect(changes).toEqual([]);
    expect(live()).toBe("polite");
  });

  test("start() does", () => {
    stubMotion(true);
    mount();
    carousel.start();
    wait(INTERVAL);
    expect(changes).toEqual([1]);
  });

  test("follows the preference while the page is open", () => {
    const setReduce = stubMotion(false);
    mount();
    wait(INTERVAL);
    expect(changes).toEqual([1]);
    setReduce(true);
    wait(INTERVAL * 5);
    expect(changes).toEqual([1]);
    setReduce(false);
    wait(INTERVAL);
    expect(changes).toEqual([1, 2]);
  });

  test("a change of preference keeps what start() and stop() asked for", () => {
    const setReduce = stubMotion(false);
    mount();
    carousel.stop();
    setReduce(true);
    setReduce(false);
    wait(INTERVAL * 5);
    expect(changes).toEqual([]);
    carousel.start();
    setReduce(true);
    wait(INTERVAL);
    expect(changes).toEqual([1]);
  });

  test("autoplay set again does not replace what start() asked for", () => {
    stubMotion(true);
    mount();
    carousel.start();
    carousel.autoplay = true;
    wait(INTERVAL);
    expect(changes).toEqual([1]);
  });

  test("a carousel out of the page ignores the preference", () => {
    const setReduce = stubMotion(true);
    const listen = vi.spyOn(window.matchMedia(""), "addEventListener");
    mount();
    carousel.remove();
    expect((listen.mock.calls[0][2] as AddEventListenerOptions).signal?.aborted).toBe(true);
    setReduce(false);
    wait(INTERVAL * 5);
    expect(changes).toEqual([]);
  });

  test("autoplay runs where matchMedia does not exist", () => {
    vi.stubGlobal("matchMedia", undefined);
    mount();
    wait(INTERVAL);
    expect(changes).toEqual([1]);
  });
});

describe("nested carousels", () => {
  let outer: HpCarousel;
  let inner: HpCarousel;
  let outerChanges: number[];
  let innerChanges: number[];

  beforeEach(() => {
    document.body.innerHTML = `
      <hp-carousel id="outer" loop autoplay interval="${INTERVAL}">
        <hp-carousel-content id="outer-content">
          <hp-carousel-item>
            <hp-carousel id="inner" loop autoplay interval="${INTERVAL}">${SLIDES}</hp-carousel>
          </hp-carousel-item>
          <hp-carousel-item>o1</hp-carousel-item>
        </hp-carousel-content>
        <hp-carousel-next id="outer-next">Next</hp-carousel-next>
      </hp-carousel>
    `;
    outer = find("#outer");
    inner = find("#inner");
    outerChanges = changesOf(outer);
    innerChanges = changesOf(inner);
  });

  const liveOf = (root: HpCarousel) =>
    root.querySelector("hp-carousel-content")!.getAttribute("aria-live");

  test("the focus in the inner one holds both", () => {
    find("#inner .link").focus();
    wait(INTERVAL * 5);
    expect([outerChanges, innerChanges]).toEqual([[], []]);
  });

  test("the pointer on the inner one holds both", () => {
    // Coming from outside, a browser sends one pointerenter to each.
    enter(outer);
    enter(inner);
    wait(INTERVAL * 5);
    expect([outerChanges, innerChanges]).toEqual([[], []]);
  });

  test("the focus on a control of the outer one leaves the inner one running", () => {
    find("#outer-next").focus();
    wait(INTERVAL);
    expect([outerChanges, innerChanges]).toEqual([[], [1]]);
    expect([liveOf(outer), liveOf(inner)]).toEqual(["polite", "off"]);
  });

  test("stopping the inner one leaves the outer one running", () => {
    inner.stop();
    wait(INTERVAL);
    expect([outerChanges, innerChanges]).toEqual([[1], []]);
    expect([liveOf(outer), liveOf(inner)]).toEqual(["off", "polite"]);
  });
});
