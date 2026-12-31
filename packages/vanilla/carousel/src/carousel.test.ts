import { expect, test, describe, beforeEach, afterEach, vi } from "vitest";
import { html, render } from "lit";
import "./index.js";
import type { HpCarousel, HpCarouselDot } from "./carousel.js";

describe("HpCarousel", () => {
  let carousel: HpCarousel;

  beforeEach(async () => {
    document.body.innerHTML = `
      <hp-carousel label="Test Carousel" id="carousel">
        <hp-carousel-content>
          <hp-carousel-item id="item-0">Slide 1</hp-carousel-item>
          <hp-carousel-item id="item-1">Slide 2</hp-carousel-item>
          <hp-carousel-item id="item-2">Slide 3</hp-carousel-item>
        </hp-carousel-content>
        <hp-carousel-previous id="prev">Prev</hp-carousel-previous>
        <hp-carousel-next id="next">Next</hp-carousel-next>
      </hp-carousel>
    `;
    carousel = document.querySelector("hp-carousel") as HpCarousel;
    await carousel.updateComplete;
  });

  test("should have correct ARIA roles and attributes", () => {
    expect(carousel.getAttribute("role")).toBe("region");
    expect(carousel.getAttribute("aria-roledescription")).toBe("carousel");
    expect(carousel.getAttribute("aria-label")).toBe("Test Carousel");
  });

  test("should update active slide on next()", async () => {
    carousel.next();
    await carousel.updateComplete;
    const items = document.querySelectorAll("hp-carousel-item");
    expect(items[0].getAttribute("data-state")).toBe("inactive");
    expect(items[1].getAttribute("data-state")).toBe("active");
    expect(items[1].getAttribute("aria-hidden")).toBe("false");
  });

  test("should loop if enabled", async () => {
    carousel.loop = true;
    carousel.next();
    carousel.next();
    carousel.next(); // Should wrap to 0
    await carousel.updateComplete;
    const items = document.querySelectorAll("hp-carousel-item");
    expect(items[0].getAttribute("data-state")).toBe("active");
  });

  test("should update label via sync pattern", async () => {
    carousel.label = "New Label";
    expect(carousel.getAttribute("aria-label")).toBe("New Label");
  });
});

describe("hp-carousel parts and the carousel that owns them", () => {
  const all = <T extends Element>(root: ParentNode, selector: string) =>
    Array.from(root.querySelectorAll<T>(selector));

  /** The direct children of `root` that match `selector`: the parts written for that element. */
  const own = <T extends Element>(root: Element, selector: string) =>
    Array.from(root.children).filter((child): child is T => child.matches(selector));

  const statesOf = (parts: Element[]) => parts.map((part) => part.getAttribute("data-state"));
  const pressedOf = (dots: Element[]) => dots.map((dot) => dot.getAttribute("aria-pressed"));

  /**
   * The carousel writes the state of its parts two frames after it connects, and one frame after
   * a part connects or a dot gets another index.
   */
  const frames = () =>
    new Promise<void>((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    });

  /** Records the index of each `hp-change` of `carousel`, and not those that bubble through it. */
  function changesOf(carousel: HpCarousel): number[] {
    const changes: number[] = [];
    carousel.addEventListener("hp-change", (event) => {
      if (event.target === carousel) changes.push((event as CustomEvent).detail.activeIndex);
    });
    return changes;
  }

  const press = (target: Element, key: string) =>
    target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));

  describe("dot state", () => {
    const slides = `
      <hp-carousel-content>
        <hp-carousel-item>A</hp-carousel-item>
        <hp-carousel-item>B</hp-carousel-item>
        <hp-carousel-item>C</hp-carousel-item>
      </hp-carousel-content>
    `;

    function mount(dots: string): HpCarousel {
      document.body.innerHTML = `<hp-carousel>${slides}${dots}</hp-carousel>`;
      return document.querySelector("hp-carousel") as HpCarousel;
    }

    test("a dot alone is active only while its slide is shown", async () => {
      const carousel = mount(`<hp-carousel-dot index="2">Last</hp-carousel-dot>`);
      const dot = carousel.querySelector("hp-carousel-dot") as HpCarouselDot;
      await frames();
      expect(dot.getAttribute("data-state")).toBe("inactive");
      expect(dot.getAttribute("aria-pressed")).toBe("false");

      dot.click();
      expect(carousel.activeIndex).toBe(2);
      expect(dot.getAttribute("data-state")).toBe("active");
      expect(dot.getAttribute("aria-pressed")).toBe("true");

      carousel.previous();
      expect(dot.getAttribute("data-state")).toBe("inactive");
      expect(dot.getAttribute("aria-pressed")).toBe("false");
    });

    test("dots written in reverse order follow their index", async () => {
      const carousel = mount(`
        <hp-carousel-dot index="2"></hp-carousel-dot>
        <hp-carousel-dot index="1"></hp-carousel-dot>
        <hp-carousel-dot index="0"></hp-carousel-dot>
      `);
      const dots = all<HpCarouselDot>(carousel, "hp-carousel-dot");
      await frames();
      expect(statesOf(dots)).toEqual(["inactive", "inactive", "active"]);
      expect(pressedOf(dots)).toEqual(["false", "false", "true"]);

      carousel.next();
      expect(statesOf(dots)).toEqual(["inactive", "active", "inactive"]);
      expect(pressedOf(dots)).toEqual(["false", "true", "false"]);

      carousel.next();
      expect(statesOf(dots)).toEqual(["active", "inactive", "inactive"]);
      expect(pressedOf(dots)).toEqual(["true", "false", "false"]);
    });

    test("every dot of the active slide is active, and a dot of no slide never is", async () => {
      const carousel = mount(`
        <hp-carousel-dot index="1"></hp-carousel-dot>
        <hp-carousel-dot index="7"></hp-carousel-dot>
        <hp-carousel-dot index="1"></hp-carousel-dot>
        <hp-carousel-dot index="0"></hp-carousel-dot>
      `);
      const dots = all<HpCarouselDot>(carousel, "hp-carousel-dot");
      await frames();
      expect(pressedOf(dots)).toEqual(["false", "false", "false", "true"]);

      carousel.next();
      expect(statesOf(dots)).toEqual(["active", "inactive", "active", "inactive"]);
      expect(pressedOf(dots)).toEqual(["true", "false", "true", "false"]);

      carousel.next();
      expect(pressedOf(dots)).toEqual(["false", "false", "false", "false"]);
    });

    test("a dot follows its index when the index changes", async () => {
      const carousel = mount(`<hp-carousel-dot index="0"></hp-carousel-dot>`);
      const dot = carousel.querySelector("hp-carousel-dot") as HpCarouselDot;
      await frames();
      expect(dot.getAttribute("aria-pressed")).toBe("true");

      dot.index = 1;
      await frames();
      expect(dot.getAttribute("data-state")).toBe("inactive");
      expect(dot.getAttribute("aria-pressed")).toBe("false");

      dot.setAttribute("index", "0");
      await frames();
      expect(dot.getAttribute("data-state")).toBe("active");
      expect(dot.getAttribute("aria-pressed")).toBe("true");
    });
  });

  describe("carousel nested in a slide", () => {
    let outer: HpCarousel;
    let inner: HpCarousel;
    let outerNext: HTMLElement;
    let innerNext: HTMLElement;

    const outerItems = () => own(own(outer, "hp-carousel-content")[0], "hp-carousel-item");
    const innerItems = () => all(inner, "hp-carousel-item");
    const outerDots = () => own(outer, "hp-carousel-dot");
    const innerDots = () => all(inner, "hp-carousel-dot");

    beforeEach(async () => {
      document.body.innerHTML = `
        <hp-carousel id="outer" label="Outer">
          <hp-carousel-content>
            <hp-carousel-item>
              <hp-carousel id="inner" label="Inner">
                <hp-carousel-content>
                  <hp-carousel-item>i0</hp-carousel-item>
                  <hp-carousel-item>i1</hp-carousel-item>
                  <hp-carousel-item>i2</hp-carousel-item>
                </hp-carousel-content>
                <hp-carousel-next id="inner-next">Next</hp-carousel-next>
                <hp-carousel-dot index="0"></hp-carousel-dot>
                <hp-carousel-dot index="1"></hp-carousel-dot>
                <hp-carousel-dot index="2"></hp-carousel-dot>
              </hp-carousel>
            </hp-carousel-item>
            <hp-carousel-item>o1</hp-carousel-item>
          </hp-carousel-content>
          <hp-carousel-next id="outer-next">Next</hp-carousel-next>
          <hp-carousel-dot index="0"></hp-carousel-dot>
          <hp-carousel-dot index="1"></hp-carousel-dot>
        </hp-carousel>
      `;
      outer = document.querySelector("#outer") as HpCarousel;
      inner = document.querySelector("#inner") as HpCarousel;
      outerNext = document.querySelector("#outer-next") as HTMLElement;
      innerNext = document.querySelector("#inner-next") as HTMLElement;
      await frames();
    });

    test("each carousel shows its own first slide", () => {
      expect(statesOf(outerItems())).toEqual(["active", "inactive"]);
      expect(pressedOf(outerDots())).toEqual(["true", "false"]);
      expect(statesOf(innerItems())).toEqual(["active", "inactive", "inactive"]);
      expect(pressedOf(innerDots())).toEqual(["true", "false", "false"]);
    });

    test("the outer carousel counts and updates only its own slides and dots", () => {
      const changes = changesOf(outer);
      outerNext.click();
      outerNext.click();
      outerNext.click();

      expect(outer.activeIndex).toBe(1);
      expect(changes).toEqual([1]);
      expect(statesOf(outerItems())).toEqual(["inactive", "active"]);
      expect(pressedOf(outerDots())).toEqual(["false", "true"]);

      expect(inner.activeIndex).toBe(0);
      expect(statesOf(innerItems())).toEqual(["active", "inactive", "inactive"]);
      expect(pressedOf(innerDots())).toEqual(["true", "false", "false"]);
    });

    test("the nested carousel leaves the slides and dots of the outer one alone", () => {
      const changes = changesOf(outer);
      innerNext.click();
      innerNext.click();

      expect(inner.activeIndex).toBe(2);
      expect(statesOf(innerItems())).toEqual(["inactive", "inactive", "active"]);
      expect(pressedOf(innerDots())).toEqual(["false", "false", "true"]);

      expect(outer.activeIndex).toBe(0);
      expect(changes).toEqual([]);
      expect(statesOf(outerItems())).toEqual(["active", "inactive"]);
      expect(pressedOf(outerDots())).toEqual(["true", "false"]);
    });

    test("an arrow key pressed in the nested carousel moves only the nested one", () => {
      press(innerNext, "ArrowRight");
      expect(inner.activeIndex).toBe(1);
      expect(outer.activeIndex).toBe(0);

      press(innerNext, "ArrowLeft");
      expect(inner.activeIndex).toBe(0);
      expect(outer.activeIndex).toBe(0);
    });

    test("an arrow key pressed in the outer carousel moves only the outer one", () => {
      press(outerNext, "ArrowRight");
      expect(outer.activeIndex).toBe(1);
      expect(inner.activeIndex).toBe(0);
    });

    test("Enter on the Next of the nested carousel moves only the nested one", () => {
      press(innerNext, "Enter");
      expect(inner.activeIndex).toBe(1);
      expect(outer.activeIndex).toBe(0);
    });

    test("the key stays with the nested carousel when a listener moves its target", () => {
      inner.addEventListener("hp-change", () => outer.append(innerNext));

      // A browser fixes the path of an event when it is dispatched. happy-dom builds it when it
      // is asked for, which is too late once a listener moved the target.
      const event = new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true });
      const path: EventTarget[] = [];
      for (let node: Node | null = innerNext; node; node = node.parentNode) path.push(node);
      event.composedPath = () => path;
      innerNext.dispatchEvent(event);

      expect(innerNext.parentElement).toBe(outer);
      expect(inner.activeIndex).toBe(1);
      expect(outer.activeIndex).toBe(0);
    });
  });

  describe("connected again", () => {
    let carousel: HpCarousel;
    let changes: number[];

    const part = <T extends HTMLElement = HTMLElement>(selector: string) =>
      carousel.querySelector(selector) as T;
    const items = () => all(carousel, "hp-carousel-item");
    const dots = () => all<HpCarouselDot>(carousel, "hp-carousel-dot");

    beforeEach(async () => {
      document.body.innerHTML = `
        <hp-carousel id="c">
          <hp-carousel-content>
            <hp-carousel-item>A</hp-carousel-item>
            <hp-carousel-item>B</hp-carousel-item>
            <hp-carousel-item>C</hp-carousel-item>
            <hp-carousel-item>D</hp-carousel-item>
            <hp-carousel-item>E</hp-carousel-item>
          </hp-carousel-content>
          <hp-carousel-previous>Previous</hp-carousel-previous>
          <hp-carousel-next>Next</hp-carousel-next>
          <hp-carousel-dot index="0"></hp-carousel-dot>
          <hp-carousel-dot index="4"></hp-carousel-dot>
        </hp-carousel>
        <div id="other"></div>
      `;
      carousel = document.querySelector("#c") as HpCarousel;
      changes = changesOf(carousel);
      await frames();
    });

    const other = () => document.querySelector("#other") as HTMLElement;

    const reconnections: [string, () => void][] = [
      ["the carousel is moved", () => other().append(carousel)],
      [
        "the carousel is moved twice",
        () => {
          other().append(carousel);
          document.body.prepend(carousel);
        },
      ],
      [
        "the carousel is removed and added again",
        () => {
          carousel.remove();
          document.body.append(carousel);
        },
      ],
      [
        "each part is moved",
        () => {
          for (const item of items()) part("hp-carousel-content").append(item);
          for (const control of all(carousel, ":scope > :not(hp-carousel-content)")) {
            carousel.append(control);
          }
        },
      ],
    ];

    describe.each(reconnections)("after %s", (_name, reconnect) => {
      beforeEach(() => {
        carousel.goTo(2);
        changes.length = 0;
        reconnect();
      });

      const actions: [string, () => void, number][] = [
        ["a click on Next", () => part("hp-carousel-next").click(), 3],
        ["a click on Previous", () => part("hp-carousel-previous").click(), 1],
        ["a click on a dot", () => part('hp-carousel-dot[index="4"]').click(), 4],
        ["ArrowRight", () => press(part("hp-carousel-next"), "ArrowRight"), 3],
        ["ArrowLeft", () => press(part("hp-carousel-next"), "ArrowLeft"), 1],
        ["Enter on Next", () => press(part("hp-carousel-next"), "Enter"), 3],
        ["Space on Previous", () => press(part("hp-carousel-previous"), " "), 1],
        ["Enter on a dot", () => press(part('hp-carousel-dot[index="4"]'), "Enter"), 4],
      ];

      test.each(actions)("%s moves once and emits hp-change once", (_action, act, expected) => {
        act();
        expect(carousel.activeIndex).toBe(expected);
        expect(changes).toEqual([expected]);
      });

      test("the active slide and its dot keep their state", async () => {
        const last = ["inactive", "inactive", "inactive", "inactive", "active"];
        carousel.goTo(4);
        expect(statesOf(items())).toEqual(last);
        reconnect();
        // Right away, and once the carousel has written the states again.
        for (const wait of [() => {}, frames]) {
          await wait();
          expect(statesOf(items())).toEqual(last);
          expect(statesOf(dots())).toEqual(["inactive", "active"]);
          expect(pressedOf(dots())).toEqual(["false", "true"]);
        }
      });
    });

    test("an item and a dot moved away and back keep the state of their slide", async () => {
      const [first, second] = items();
      const [dot] = dots();
      expect(statesOf([first, second])).toEqual(["active", "inactive"]);
      expect(pressedOf([dot])).toEqual(["true"]);

      first.remove();
      second.before(first);
      dot.remove();
      part("hp-carousel-next").after(dot);

      // Right away, and once the carousel has written the states again.
      for (const wait of [() => {}, frames]) {
        await wait();
        expect(carousel.activeIndex).toBe(0);
        expect(statesOf([first, second])).toEqual(["active", "inactive"]);
        expect(first.getAttribute("aria-hidden")).toBe("false");
        expect(dot.getAttribute("data-state")).toBe("active");
        expect(dot.getAttribute("aria-pressed")).toBe("true");
      }
      expect(changes).toEqual([]);
    });

    test("an item added before the active one becomes the active slide", async () => {
      const added = document.createElement("hp-carousel-item");
      part("hp-carousel-content").prepend(added);
      await frames();
      expect(statesOf(items())).toEqual([
        "active",
        "inactive",
        "inactive",
        "inactive",
        "inactive",
        "inactive",
      ]);
      expect(added.getAttribute("aria-hidden")).toBe("false");
      expect(changes).toEqual([]);
    });

    test("an item moved to the place of the active one becomes the active slide", async () => {
      carousel.goTo(1);
      const [first, , , , last] = items();
      first.after(last);
      await frames();
      expect(statesOf(items())).toEqual(["inactive", "active", "inactive", "inactive", "inactive"]);
      expect(last.getAttribute("data-state")).toBe("active");
    });

    test("a dot added later gets the state of its slide", async () => {
      carousel.goTo(1);
      const dot = (index: number) => {
        const added = document.createElement("hp-carousel-dot") as HpCarouselDot;
        added.index = index;
        carousel.append(added);
        return added;
      };
      const [active, inactive] = [dot(1), dot(3)];
      await frames();
      expect(statesOf([active, inactive])).toEqual(["active", "inactive"]);
      expect(pressedOf([active, inactive])).toEqual(["true", "false"]);
    });

    test("slides that arrive after the carousel settled get their state", async () => {
      document.body.innerHTML = `<hp-carousel></hp-carousel>`;
      const late = document.querySelector("hp-carousel") as HpCarousel;
      await frames();
      await frames();

      late.innerHTML = `
        <hp-carousel-content>
          <hp-carousel-item>A</hp-carousel-item>
          <hp-carousel-item>B</hp-carousel-item>
        </hp-carousel-content>
        <hp-carousel-dot index="0"></hp-carousel-dot>
        <hp-carousel-dot index="1"></hp-carousel-dot>
      `;
      await frames();
      expect(statesOf(all(late, "hp-carousel-item"))).toEqual(["active", "inactive"]);
      expect(pressedOf(all(late, "hp-carousel-dot"))).toEqual(["true", "false"]);
    });

    test("an item and a dot outside a carousel are inactive", () => {
      carousel.goTo(4);
      const [dot] = dots();
      const last = items()[4];
      other().append(last, dot);
      expect(statesOf([last, dot])).toEqual(["inactive", "inactive"]);
    });

    test("autoplay keeps one timer after a move and none after removal", () => {
      // Intervals that only run when the test says so.
      const running = new Map<number, () => void>();
      const { setInterval: realSet, clearInterval: realClear } = globalThis;
      let lastId = 0;
      Object.assign(globalThis, {
        setInterval: (callback: () => void) => {
          running.set(++lastId, callback);
          return lastId;
        },
        clearInterval: (id: number) => running.delete(id),
      });
      try {
        carousel.autoplay = true;
        expect(running.size).toBe(1);

        other().append(carousel);
        document.body.prepend(carousel);
        expect(running.size).toBe(1);

        running.forEach((tick) => tick());
        expect(carousel.activeIndex).toBe(1);
        expect(changes).toEqual([1]);

        carousel.remove();
        expect(running.size).toBe(0);
      } finally {
        Object.assign(globalThis, { setInterval: realSet, clearInterval: realClear });
      }
    });

    test("nothing stays attached to the document or the window", () => {
      const attached: string[] = [];
      const drop = (type: string) => {
        if (attached.includes(type)) attached.splice(attached.indexOf(type), 1);
      };
      const targets: EventTarget[] = [document, window];
      const originals = targets.map((target) => ({
        addEventListener: target.addEventListener,
        removeEventListener: target.removeEventListener,
      }));
      targets.forEach((target, i) => {
        target.addEventListener = (type: string, ...rest: unknown[]) => {
          attached.push(type);
          // On abort, happy-dom calls the spy of the document but not the one of the window.
          const { signal } = (rest[1] ?? {}) as AddEventListenerOptions;
          if (target === window) signal?.addEventListener("abort", () => drop(type));
          Reflect.apply(originals[i].addEventListener, target, [type, ...rest]);
        };
        target.removeEventListener = (type: string, ...rest: unknown[]) => {
          drop(type);
          Reflect.apply(originals[i].removeEventListener, target, [type, ...rest]);
        };
      });
      try {
        carousel.autoplay = true;
        other().append(carousel);
        part("hp-carousel-next").click();
        press(part("hp-carousel-next"), "ArrowRight");
        carousel.remove();
        expect(attached).toEqual([]);
      } finally {
        targets.forEach((target, i) => Object.assign(target, originals[i]));
      }
    });
  });
});

// React assigns null or undefined to clear a property.
describe("hp-carousel label without a value", () => {
  function mountCarousel(): HpCarousel {
    document.body.innerHTML = `<hp-carousel label="Gallery"></hp-carousel>`;
    return document.querySelector("hp-carousel") as HpCarousel;
  }

  test.each([null, undefined])("restores the default label when label is %s", (empty) => {
    const carousel = mountCarousel();
    Object.assign(carousel, { label: empty });
    expect(carousel.label).toBe("Carousel");
    expect(carousel.getAttribute("aria-label")).toBe("Carousel");
  });

  test("restores the default label when the label attribute is removed", () => {
    const carousel = mountCarousel();
    carousel.removeAttribute("label");
    expect(carousel.label).toBe("Carousel");
    expect(carousel.getAttribute("aria-label")).toBe("Carousel");
  });

  test("keeps an empty string as the label", () => {
    const carousel = mountCarousel();
    carousel.label = "";
    expect(carousel.getAttribute("aria-label")).toBe("");
  });
});

// React assigns null or undefined to clear a property. Vue assigns "" to a text property and 0 to
// a number property, and then removes the attribute.
describe("hp-carousel orientation without a value", () => {
  function mountVertical(): HpCarousel {
    document.body.innerHTML = `
      <hp-carousel orientation="vertical">
        <hp-carousel-content>
          <hp-carousel-item>A</hp-carousel-item>
          <hp-carousel-item>B</hp-carousel-item>
        </hp-carousel-content>
      </hp-carousel>
    `;
    return document.querySelector("hp-carousel") as HpCarousel;
  }

  function press(carousel: HpCarousel, key: string): number {
    carousel.activeIndex = 0;
    carousel.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
    return carousel.activeIndex;
  }

  test("uses the vertical keys while it is vertical", () => {
    const carousel = mountVertical();
    expect(press(carousel, "ArrowDown")).toBe(1);
    expect(press(carousel, "ArrowRight")).toBe(0);
  });

  test.each([null, undefined, "", "diagonal"])(
    "goes back to horizontal when orientation is %j",
    async (empty) => {
      const carousel = mountVertical();
      Object.assign(carousel, { orientation: empty });
      expect(carousel.orientation).toBe("horizontal");
      expect(press(carousel, "ArrowRight")).toBe(1);
      expect(press(carousel, "ArrowDown")).toBe(0);
      await carousel.updateComplete;
      expect(carousel.getAttribute("orientation")).toBe("horizontal");
    },
  );

  test("goes back to horizontal when the orientation attribute is removed", async () => {
    const carousel = mountVertical();
    carousel.removeAttribute("orientation");
    expect(carousel.orientation).toBe("horizontal");
    expect(press(carousel, "ArrowRight")).toBe(1);
    expect(press(carousel, "ArrowDown")).toBe(0);
  });

  test("goes back to horizontal the way Vue clears a text property", async () => {
    const carousel = mountVertical();
    await carousel.updateComplete;
    carousel.orientation = "" as HpCarousel["orientation"];
    carousel.removeAttribute("orientation");
    await carousel.updateComplete;
    expect(carousel.orientation).toBe("horizontal");
    expect(carousel.getAttribute("orientation")).toBe("horizontal");
  });

  test("writes no orientation or interval attribute that the author did not set", async () => {
    document.body.innerHTML = "<hp-carousel></hp-carousel>";
    const carousel = document.querySelector("hp-carousel") as HpCarousel;
    await carousel.updateComplete;
    expect(carousel.orientation).toBe("horizontal");
    expect(carousel.interval).toBe(5000);
    expect(carousel.hasAttribute("orientation")).toBe(false);
    expect(carousel.hasAttribute("interval")).toBe(false);
  });
});

describe("hp-carousel interval without a value", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  let changes: number[];

  function mountAutoplay(): HpCarousel {
    document.body.innerHTML = `
      <hp-carousel autoplay loop interval="3000">
        <hp-carousel-content>
          <hp-carousel-item>A</hp-carousel-item>
          <hp-carousel-item>B</hp-carousel-item>
          <hp-carousel-item>C</hp-carousel-item>
        </hp-carousel-content>
      </hp-carousel>
    `;
    const carousel = document.querySelector("hp-carousel") as HpCarousel;
    changes = [];
    carousel.addEventListener("hp-change", (event) => {
      changes.push((event as CustomEvent).detail.activeIndex);
    });
    return carousel;
  }

  test("changes the slide once per interval", () => {
    mountAutoplay();
    vi.advanceTimersByTime(2999);
    expect(changes).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(changes).toEqual([1]);
  });

  test.each([null, undefined, "", 0, -5, NaN, Infinity, "abc"])(
    "goes back to 5000 ms when interval is %j",
    async (empty) => {
      const carousel = mountAutoplay();
      Object.assign(carousel, { interval: empty });
      expect(carousel.interval).toBe(5000);
      vi.advanceTimersByTime(4999);
      expect(changes).toEqual([]);
      vi.advanceTimersByTime(1);
      expect(changes).toEqual([1]);
      await carousel.updateComplete;
      expect(carousel.getAttribute("interval")).toBe("5000");
    },
  );

  test("goes back to 5000 ms when the interval attribute is removed", () => {
    const carousel = mountAutoplay();
    carousel.removeAttribute("interval");
    expect(carousel.interval).toBe(5000);
    vi.advanceTimersByTime(4999);
    expect(changes).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(changes).toEqual([1]);
  });

  test.each([null, undefined, "", 0])(
    "starts autoplay at 5000 ms when interval was %j before it started",
    (empty) => {
      const carousel = mountAutoplay();
      carousel.autoplay = false;
      Object.assign(carousel, { interval: empty });
      carousel.autoplay = true;
      vi.advanceTimersByTime(4999);
      expect(changes).toEqual([]);
      vi.advanceTimersByTime(1);
      expect(changes).toEqual([1]);
    },
  );

  // React and Vue assign the text of a static attribute as a property.
  test("takes the interval as text", () => {
    const carousel = mountAutoplay();
    Object.assign(carousel, { interval: "1000" });
    expect(carousel.interval).toBe(1000);
    vi.advanceTimersByTime(1000);
    expect(changes).toEqual([1]);
  });

  test("a new interval applies to the autoplay that is running", () => {
    const carousel = mountAutoplay();
    vi.advanceTimersByTime(2000);
    carousel.interval = 1000;
    vi.advanceTimersByTime(999);
    expect(changes).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(changes).toEqual([1]);
    vi.advanceTimersByTime(1000);
    expect(changes).toEqual([1, 2]);
  });

  test("the same interval does not restart the autoplay that is running", () => {
    const carousel = mountAutoplay();
    vi.advanceTimersByTime(2000);
    carousel.interval = 3000;
    vi.advanceTimersByTime(1000);
    expect(changes).toEqual([1]);
  });

  test("a new interval does not start an autoplay that is stopped", () => {
    const carousel = mountAutoplay();
    carousel.stop();
    carousel.interval = 1000;
    vi.advanceTimersByTime(5000);
    expect(changes).toEqual([]);
  });
});

/**
 * Bug Condition: item discovery and data-state
 *
 * Validates: Requirements 1.1, 1.2, 1.5, 1.6
 *
 * CRITICAL: These tests MUST FAIL on unfixed code — failure confirms the bugs exist.
 * They encode the expected (correct) behavior and will pass once the fix is applied.
 */
describe("Bug Condition: item discovery and data-state", () => {
  // C1 — item discovery
  // @queryAssignedElements targets the outer slot of hp-carousel, but items live
  // inside hp-carousel-content which has its own inner slot. The query never
  // matches, so this._items is always [].
  test("C1 — item discovery: _items finds all hp-carousel-item elements inside hp-carousel-content", async () => {
    document.body.innerHTML = `
      <hp-carousel id="c1">
        <hp-carousel-content>
          <hp-carousel-item id="c1-item-0">Slide 1</hp-carousel-item>
          <hp-carousel-item id="c1-item-1">Slide 2</hp-carousel-item>
          <hp-carousel-item id="c1-item-2">Slide 3</hp-carousel-item>
        </hp-carousel-content>
      </hp-carousel>
    `;
    const c = document.querySelector("hp-carousel") as HpCarousel;
    await c.updateComplete;
    c.goTo(0);
    // Cast to any to access private _items getter
    expect((c as any)._items.length).toBe(3);
  });

  // C2 — data-state assignment
  // _updateItems() sets/removes the boolean `active` attribute instead of
  // data-state="active|inactive". No CSS rule targets [active], so all slides
  // render simultaneously and the consumer has no hook to hide inactive slides.
  test("C2 — data-state: active item has data-state=active, others have data-state=inactive", async () => {
    document.body.innerHTML = `
      <hp-carousel id="c2">
        <hp-carousel-content>
          <hp-carousel-item id="c2-item-0">Slide 1</hp-carousel-item>
          <hp-carousel-item id="c2-item-1">Slide 2</hp-carousel-item>
          <hp-carousel-item id="c2-item-2">Slide 3</hp-carousel-item>
        </hp-carousel-content>
      </hp-carousel>
    `;
    const c = document.querySelector("hp-carousel") as HpCarousel;
    await c.updateComplete;
    c.goTo(1);
    const items = document.querySelectorAll("hp-carousel-item");
    expect(items[1].getAttribute("data-state")).toBe("active");
    expect(items[0].getAttribute("data-state")).toBe("inactive");
  });

  // C3 — premature autoplay
  // The autoplay setter calls this.start() unconditionally. When the browser
  // parses <hp-carousel autoplay> the setter fires before connectedCallback,
  // starting an interval with zero items available.
  test("C3 — premature autoplay: setting autoplay before connecting to DOM does not start the timer", async () => {
    const c = document.createElement("hp-carousel") as HpCarousel;
    // Set autoplay BEFORE appending to DOM (before connectedCallback)
    c.autoplay = true;
    // Timer must still be null — start() should be deferred until isConnected
    expect((c as any)._autoplayTimer).toBeNull();
    // Cleanup: append then disconnect so no interval leaks
    document.body.appendChild(c);
    c.remove();
  });

  // C4 — label reactivity
  // label uses a manual getter/setter that does not register the attribute in
  // observedAttributes. Setting the attribute via setAttribute() does not
  // trigger attributeChangedCallback, so aria-label is never updated.
  test("C4 — label reactivity: setAttribute(label) reflects to aria-label", async () => {
    document.body.innerHTML = `<hp-carousel id="c4"></hp-carousel>`;
    const c = document.querySelector("hp-carousel") as HpCarousel;
    await c.updateComplete;
    c.setAttribute("label", "Test");
    expect(c.getAttribute("aria-label")).toBe("Test");
  });
});

// The parts render in the light DOM: whatever Lit renders lands among the author's children.
describe("hp-carousel parts leave their children alone", () => {
  const PARTS = [
    "hp-carousel",
    "hp-carousel-content",
    "hp-carousel-item",
    "hp-carousel-previous",
    "hp-carousel-next",
    "hp-carousel-dot",
  ];

  const MARKUP = `
    <hp-carousel>
      <hp-carousel-content>
        <hp-carousel-item>A</hp-carousel-item>
        <hp-carousel-item>B</hp-carousel-item>
        <hp-carousel-item id="last">C</hp-carousel-item>
      </hp-carousel-content>
      <hp-carousel-previous>Previous</hp-carousel-previous>
      <hp-carousel-next>Next</hp-carousel-next>
      <hp-carousel-dot index="0"></hp-carousel-dot>
      <hp-carousel-dot index="1"></hp-carousel-dot>
      <hp-carousel-dot index="2"></hp-carousel-dot>
    </hp-carousel>
  `;

  /** Waits for the first Lit update of every carousel part under `root`. */
  async function firstUpdate(root: ParentNode) {
    const parts = Array.from(root.querySelectorAll<HpCarousel>(PARTS.join(",")));
    await Promise.all(parts.map((part) => part.updateComplete));
    return parts;
  }

  /**
   * The tag of each element child and the text of each text child, in order. Comments are left
   * out: Lit keeps an empty one as its marker in every element that it updates.
   */
  const contentOf = (element: Element) =>
    Array.from(element.childNodes)
      .filter((node) => node.nodeType !== Node.COMMENT_NODE)
      .map((node) => (node instanceof Element ? node.localName : node.textContent));

  test("no part adds an element or text to its children on its first update", async () => {
    document.body.innerHTML = MARKUP;
    const before = Array.from(document.body.querySelectorAll(PARTS.join(",")), contentOf);

    const parts = await firstUpdate(document.body);

    expect(new Set(parts.map((part) => part.localName))).toEqual(new Set(PARTS));
    expect(parts.map(contentOf)).toEqual(before);
    expect(document.body.querySelectorAll("slot").length).toBe(0);
  });

  test("structural selectors match the same elements after the first update", async () => {
    document.body.innerHTML = MARKUP;
    await firstUpdate(document.body);

    const content = document.querySelector("hp-carousel-content")!;
    const last = document.querySelector("#last")!;
    expect(content.lastElementChild).toBe(last);
    expect(last.matches(":last-child")).toBe(true);
    expect(document.querySelector("hp-carousel-dot")!.matches(":empty")).toBe(true);

    document.body.innerHTML = `
      <hp-carousel>
        <hp-carousel-content><hp-carousel-item>A</hp-carousel-item></hp-carousel-content>
      </hp-carousel>
    `;
    await firstUpdate(document.body);
    expect(document.querySelector("hp-carousel-item")!.matches(":only-child")).toBe(true);
  });

  // A `<slot>` added by a part would be a real slot of the shadow root, and the first one in
  // tree order takes the children of the host. happy-dom does not model that assignment, so the
  // test checks that the author's slot is the only one.
  test("inside a shadow root, the only slot is the one the author wrote", async () => {
    document.body.innerHTML = `<div id="host"><p>Caption written by the page</p></div>`;
    const shadow = document.querySelector("#host")!.attachShadow({ mode: "open" });
    shadow.innerHTML = `
      <hp-carousel>
        <hp-carousel-content>
          <hp-carousel-item>A</hp-carousel-item>
          <hp-carousel-item>B</hp-carousel-item>
        </hp-carousel-content>
        <hp-carousel-next>Next</hp-carousel-next>
      </hp-carousel>
      <footer><slot id="caption"></slot></footer>
    `;

    await firstUpdate(shadow);

    expect(Array.from(shadow.querySelectorAll("slot"), (slot) => slot.id)).toEqual(["caption"]);
  });
});

describe("hp-carousel-dot label", () => {
  function mountDot(attributes = ""): HpCarouselDot {
    document.body.innerHTML = `<hp-carousel-dot ${attributes}></hp-carousel-dot>`;
    return document.querySelector("hp-carousel-dot") as HpCarouselDot;
  }

  const labelOf = (dot: HpCarouselDot) => dot.getAttribute("aria-label");

  test("names the dot after its slide", () => {
    expect(labelOf(mountDot())).toBe("Go to slide 1");
    expect(labelOf(mountDot('index="1"'))).toBe("Go to slide 2");
  });

  test("follows index set as a property", () => {
    const dot = mountDot('index="0"');
    dot.index = 2;
    expect(labelOf(dot)).toBe("Go to slide 3");
    dot.index = 0;
    expect(labelOf(dot)).toBe("Go to slide 1");
  });

  test("follows index set as an attribute", () => {
    const dot = mountDot('index="0"');
    dot.setAttribute("index", "2");
    expect(labelOf(dot)).toBe("Go to slide 3");
    dot.removeAttribute("index");
    expect(labelOf(dot)).toBe("Go to slide 1");
  });

  // Vue and React assign the text of a static `index="2"` as a property, without converting it.
  test("reads a numeric string set as a property as a number", () => {
    const dot = mountDot('index="1"');
    Object.assign(dot, { index: "2" });
    expect(labelOf(dot)).toBe("Go to slide 3");
    expect(dot.index).toBe(2);
    Object.assign(dot, { index: "0" });
    expect(labelOf(dot)).toBe("Go to slide 1");
    expect(dot.index).toBe(0);
  });

  test("goes to the slide of an index set as a string", () => {
    document.body.innerHTML = `
      <hp-carousel>
        <hp-carousel-content>
          <hp-carousel-item>1</hp-carousel-item>
          <hp-carousel-item>2</hp-carousel-item>
          <hp-carousel-item>3</hp-carousel-item>
        </hp-carousel-content>
        <hp-carousel-dot></hp-carousel-dot>
      </hp-carousel>
    `;
    const carousel = document.querySelector("hp-carousel") as HpCarousel;
    const dot = document.querySelector("hp-carousel-dot") as HpCarouselDot;
    Object.assign(dot, { index: "2" });
    dot.click();
    expect(carousel.activeIndex).toBe(2);
    const states = Array.from(document.querySelectorAll("hp-carousel-item"), (item) =>
      item.getAttribute("data-state"),
    );
    expect(states).toEqual(["inactive", "inactive", "active"]);
  });

  test("keeps an empty index as it is", () => {
    const dot = mountDot('index="1"');
    for (const empty of [null, undefined]) {
      Object.assign(dot, { index: empty });
      expect(dot.index).toBe(empty);
      expect(labelOf(dot)).toBe("Go to slide 1");
    }
  });

  test("never writes a non-numeric index into the label", () => {
    const dot = mountDot('index="abc"');
    expect(labelOf(dot)).toBe("Go to slide 1");
    dot.index = 2;
    for (const invalid of ["abc", NaN]) {
      Object.assign(dot, { index: invalid });
      expect(dot.index).toBeNaN();
      expect(labelOf(dot)).toBe("Go to slide 1");
    }
  });

  test("follows index set before the dot connects", () => {
    const dot = document.createElement("hp-carousel-dot") as HpCarouselDot;
    dot.index = 2;
    expect(dot.getAttributeNames()).toEqual([]);
    document.body.append(dot);
    expect(labelOf(dot)).toBe("Go to slide 3");
  });

  test("follows index changed while the dot is disconnected", () => {
    const dot = mountDot('index="0"');
    dot.remove();
    dot.index = 2;
    document.body.append(dot);
    expect(labelOf(dot)).toBe("Go to slide 3");
  });

  test("never replaces an author label from the markup", () => {
    const dot = mountDot('index="0" aria-label="First photo"');
    expect(labelOf(dot)).toBe("First photo");
    dot.index = 2;
    expect(labelOf(dot)).toBe("First photo");
    dot.setAttribute("index", "1");
    expect(labelOf(dot)).toBe("First photo");
  });

  test("never replaces an author label written before the dot connects", () => {
    const dot = document.createElement("hp-carousel-dot") as HpCarouselDot;
    dot.setAttribute("aria-label", "First photo");
    dot.index = 2;
    document.body.append(dot);
    expect(labelOf(dot)).toBe("First photo");
  });

  test("never replaces an author label written after mount", () => {
    const dot = mountDot('index="0"');
    dot.setAttribute("aria-label", "First photo");
    dot.index = 2;
    expect(labelOf(dot)).toBe("First photo");
    dot.setAttribute("aria-label", "Third photo");
    dot.index = 1;
    expect(labelOf(dot)).toBe("Third photo");
  });

  test("never replaces an author label written while the dot is disconnected", () => {
    const dot = mountDot('index="0"');
    dot.remove();
    dot.setAttribute("aria-label", "First photo");
    dot.index = 2;
    document.body.append(dot);
    expect(labelOf(dot)).toBe("First photo");
  });

  test("names the dot again when the author removes their label", () => {
    const dot = mountDot('index="1" aria-label="Second photo"');
    dot.removeAttribute("aria-label");
    expect(labelOf(dot)).toBe("Go to slide 2");
    dot.index = 2;
    expect(labelOf(dot)).toBe("Go to slide 3");

    dot.setAttribute("aria-label", "Third photo");
    dot.index = 0;
    dot.removeAttribute("aria-label");
    expect(labelOf(dot)).toBe("Go to slide 1");
  });

  test("keeps updating its own label in a clone", () => {
    const clone = mountDot('index="0"').cloneNode(true) as HpCarouselDot;
    document.body.append(clone);
    clone.index = 2;
    expect(labelOf(clone)).toBe("Go to slide 3");
  });

  test("keeps an author label in a clone", () => {
    const clone = mountDot('index="0" aria-label="First photo"').cloneNode(true) as HpCarouselDot;
    document.body.append(clone);
    clone.index = 2;
    expect(labelOf(clone)).toBe("First photo");
  });
});

describe("hp-carousel slide index", () => {
  let carousel: HpCarousel;
  let changes: unknown[];

  const states = () =>
    Array.from(carousel.querySelectorAll("hp-carousel-item"), (item) => [
      item.getAttribute("data-state"),
      item.getAttribute("aria-hidden"),
    ]);
  const pressed = () =>
    Array.from(carousel.querySelectorAll("hp-carousel-dot"), (dot) =>
      dot.getAttribute("aria-pressed"),
    );
  const onlyActive = (active: number) =>
    [0, 1, 2].map((index) => (index === active ? ["active", "false"] : ["inactive", "true"]));
  const onlyPressed = (active: number) =>
    [0, 1, 2].map((index) => (index === active ? "true" : "false"));

  /** Mounts three slides and waits for the first one to be marked as active. */
  async function mountCarousel(attributes = ""): Promise<void> {
    document.body.innerHTML = `
      <hp-carousel ${attributes}>
        <hp-carousel-content>
          <hp-carousel-item>A</hp-carousel-item>
          <hp-carousel-item>B</hp-carousel-item>
          <hp-carousel-item>C</hp-carousel-item>
        </hp-carousel-content>
        <hp-carousel-dot index="0"></hp-carousel-dot>
        <hp-carousel-dot index="1"></hp-carousel-dot>
        <hp-carousel-dot index="2"></hp-carousel-dot>
      </hp-carousel>
    `;
    carousel = document.querySelector("hp-carousel") as HpCarousel;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    changes = [];
    carousel.addEventListener("hp-change", (event) => {
      changes.push((event as CustomEvent).detail.activeIndex);
    });
  }

  const setters: [string, (value: unknown) => void][] = [
    ["goTo()", (value) => carousel.goTo(value as number)],
    ["activeIndex", (value) => Object.assign(carousel, { activeIndex: value })],
  ];

  // `Number()` reads null, true and "" as 0 or 1: none of them is a slide index.
  const notAnIndex = [null, undefined, true, false, NaN, Infinity, 1.5, 7, 3, -1];
  const notAnIndexAsText = ["", " ", "abc", "1.5", "7", "-1", "1px"];
  const rejected: [string, unknown][] = [
    ...notAnIndex.map((value): [string, unknown] => [String(value), value]),
    ...notAnIndexAsText.map((value): [string, unknown] => [JSON.stringify(value), value]),
  ];

  describe.each(setters)("%s", (_name, set) => {
    test.each(rejected)("ignores %s", async (_text, value) => {
      await mountCarousel();
      set(value);
      expect(carousel.activeIndex).toBe(0);
      expect(states()).toEqual(onlyActive(0));
      expect(pressed()).toEqual(onlyPressed(0));
      expect(changes).toEqual([]);

      carousel.next();
      expect(carousel.activeIndex).toBe(1);
      expect(states()).toEqual(onlyActive(1));
      expect(changes).toEqual([1]);
    });

    test("ignores a value that is not a slide index when another slide is active", async () => {
      await mountCarousel();
      set(2);
      changes.length = 0;
      for (const [, value] of rejected) set(value);
      expect(carousel.activeIndex).toBe(2);
      expect(states()).toEqual(onlyActive(2));
      expect(pressed()).toEqual(onlyPressed(2));
      expect(changes).toEqual([]);
    });

    // `dataset` and the value of an input are strings.
    test("reads a numeric string as a number", async () => {
      await mountCarousel();
      set("1");
      expect(carousel.activeIndex).toBe(1);
      expect(states()).toEqual(onlyActive(1));
      expect(pressed()).toEqual(onlyPressed(1));
      expect(changes).toEqual([1]);

      carousel.next();
      expect(carousel.activeIndex).toBe(2);
      expect(states()).toEqual(onlyActive(2));
      expect(changes).toEqual([1, 2]);
    });

    test("does not emit hp-change when the index does not change", async () => {
      await mountCarousel();
      set(0);
      set("0");
      expect(changes).toEqual([]);
      set(2);
      set(2);
      set("2");
      expect(changes).toEqual([2]);
      expect(states()).toEqual(onlyActive(2));
    });
  });

  // Frameworks assign the property before they add the slides, so the range cannot be checked
  // when the value is assigned.
  describe("activeIndex assigned before the slides exist", () => {
    // Fake timers keep the order of a browser, where a task runs before the next frame.
    beforeEach(() => {
      vi.useFakeTimers();
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    /** The carousel looks for its slides two frames after it connects, and again two later. */
    const frames = () => vi.advanceTimersByTime(100);

    function createCarousel(): void {
      document.body.innerHTML = "";
      carousel = document.createElement("hp-carousel") as HpCarousel;
      changes = [];
      carousel.addEventListener("hp-change", (event) => {
        changes.push((event as CustomEvent).detail.activeIndex);
      });
    }

    function appendSlides(): void {
      carousel.innerHTML = `
        <hp-carousel-content>
          <hp-carousel-item>A</hp-carousel-item>
          <hp-carousel-item>B</hp-carousel-item>
          <hp-carousel-item>C</hp-carousel-item>
        </hp-carousel-content>
        <hp-carousel-dot index="0"></hp-carousel-dot>
        <hp-carousel-dot index="1"></hp-carousel-dot>
        <hp-carousel-dot index="2"></hp-carousel-dot>
      `;
    }

    const orders: [string, (value: unknown) => void][] = [
      [
        "the slides are appended before the carousel connects",
        (value) => {
          Object.assign(carousel, { activeIndex: value });
          appendSlides();
          document.body.append(carousel);
        },
      ],
      [
        "the slides are appended after the carousel connects",
        (value) => {
          document.body.append(carousel);
          Object.assign(carousel, { activeIndex: value });
          appendSlides();
        },
      ],
      [
        "the slides are appended one task after the carousel connects",
        (value) => {
          document.body.append(carousel);
          Object.assign(carousel, { activeIndex: value });
          setTimeout(appendSlides, 0);
          vi.advanceTimersByTime(0);
        },
      ],
    ];

    describe.each(orders)("when %s", (_name, mount) => {
      test.each([2, "2"])("shows the slide of %j", (value) => {
        createCarousel();
        mount(value);
        expect(carousel.activeIndex).toBe(2);
        expect(changes).toEqual([2]);

        frames();
        expect(carousel.activeIndex).toBe(2);
        expect(states()).toEqual(onlyActive(2));
        expect(pressed()).toEqual(onlyPressed(2));
        expect(changes).toEqual([2]);

        carousel.previous();
        expect(states()).toEqual(onlyActive(1));
        expect(changes).toEqual([2, 1]);
      });

      test("goes back to the first slide when the index names none of the slides", () => {
        createCarousel();
        mount(7);
        expect(carousel.activeIndex).toBe(7);
        expect(changes).toEqual([7]);

        frames();
        expect(carousel.activeIndex).toBe(0);
        expect(states()).toEqual(onlyActive(0));
        expect(pressed()).toEqual(onlyPressed(0));
        expect(changes).toEqual([7, 0]);
      });

      test.each([null, undefined, true, NaN, 1.5, -1, "", "abc", "1.5", "-1"])(
        "ignores %j, which cannot be an index",
        (value) => {
          createCarousel();
          mount(value);
          expect(carousel.activeIndex).toBe(0);

          frames();
          expect(carousel.activeIndex).toBe(0);
          expect(states()).toEqual(onlyActive(0));
          expect(changes).toEqual([]);
        },
      );
    });

    test("shows the slide of a property bound in a lit template", () => {
      const slides = ["A", "B", "C"];
      document.body.innerHTML = "";
      render(
        html`<hp-carousel .activeIndex=${2}>
          <hp-carousel-content>
            ${slides.map((slide) => html`<hp-carousel-item>${slide}</hp-carousel-item>`)}
          </hp-carousel-content>
        </hp-carousel>`,
        document.body,
      );
      carousel = document.querySelector("hp-carousel") as HpCarousel;
      frames();
      expect(carousel.activeIndex).toBe(2);
      expect(states()).toEqual(onlyActive(2));
    });

    test("goTo() does nothing while there are no slides", () => {
      createCarousel();
      document.body.append(carousel);
      carousel.goTo(2);
      carousel.goTo("2" as unknown as number);
      expect(carousel.activeIndex).toBe(0);
      appendSlides();
      frames();
      expect(carousel.activeIndex).toBe(0);
      expect(states()).toEqual(onlyActive(0));
      expect(changes).toEqual([]);
    });
  });

  test("next() and previous() with loop emit nothing when there is one slide or none", async () => {
    await mountCarousel("loop");
    carousel.querySelectorAll("hp-carousel-item:not(:first-child)").forEach((item) => {
      item.remove();
    });
    carousel.next();
    carousel.previous();
    expect(carousel.activeIndex).toBe(0);
    expect(changes).toEqual([]);

    carousel.querySelector("hp-carousel-item")?.remove();
    carousel.next();
    carousel.previous();
    expect(carousel.activeIndex).toBe(0);
    expect(changes).toEqual([]);
  });
});

/**
 * Preservation: navigation behavior
 *
 * Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8
 *
 * These tests MUST PASS on unfixed code — they verify navigation logic that is
 * not broken by the slot/data-state bugs.
 *
 * Strategy: override `items` on each instance to provide a fake array of the
 * correct length so next()/previous()/goTo() can run their index arithmetic
 * without depending on @queryAssignedElements (which is broken on unfixed code).
 */
describe("Preservation: navigation behavior", () => {
  /**
   * Helper: create a connected carousel with `n` fake items injected so that
   * navigation methods work on unfixed code.
   */
  function makeCarousel(n: number, loop = false): HpCarousel {
    document.body.innerHTML = `<hp-carousel></hp-carousel>`;
    const c = document.querySelector("hp-carousel") as HpCarousel;
    c.loop = loop;
    // Inject a fake items array so next()/previous()/goTo() can read .length
    // This is necessary because @queryAssignedElements returns undefined/[] on
    // unfixed code when items are not directly slotted into hp-carousel.
    const fakeItems = Array.from({ length: n }, () => document.createElement("hp-carousel-item"));
    Object.defineProperty(c, "_items", {
      get: () => fakeItems,
      configurable: true,
    });
    return c;
  }

  // ── Property: next() increments activeIndex by 1 ──────────────────────────
  // For any activeIndex in [0, n-2], next() must set activeIndex to activeIndex+1.
  // Tested across item counts 2–5 and all valid start indices.
  test("next() increments activeIndex by 1 for any non-last index", () => {
    for (let n = 2; n <= 5; n++) {
      for (let startIdx = 0; startIdx <= n - 2; startIdx++) {
        const c = makeCarousel(n);
        c.activeIndex = startIdx;
        c.next();
        expect(c.activeIndex).toBe(startIdx + 1);
      }
    }
  });

  // ── Property: previous() decrements activeIndex by 1 ─────────────────────
  // For any activeIndex in [1, n-1], previous() must set activeIndex to activeIndex-1.
  test("previous() decrements activeIndex by 1 for any non-first index", () => {
    for (let n = 2; n <= 5; n++) {
      for (let startIdx = 1; startIdx <= n - 1; startIdx++) {
        const c = makeCarousel(n);
        c.activeIndex = startIdx;
        c.previous();
        expect(c.activeIndex).toBe(startIdx - 1);
      }
    }
  });

  // ── Property: loop wrap-around ────────────────────────────────────────────
  // With loop=true, next() on last index wraps to 0.
  // With loop=true, previous() on index 0 wraps to last index.
  test("loop=true: next() on last index wraps to 0", () => {
    for (let n = 2; n <= 5; n++) {
      const c = makeCarousel(n, true);
      c.activeIndex = n - 1;
      c.next();
      expect(c.activeIndex).toBe(0);
    }
  });

  test("loop=true: previous() on index 0 wraps to last index", () => {
    for (let n = 2; n <= 5; n++) {
      const c = makeCarousel(n, true);
      c.activeIndex = 0;
      c.previous();
      expect(c.activeIndex).toBe(n - 1);
    }
  });

  // ── Property: goTo(i) sets activeIndex = i ────────────────────────────────
  // For any valid i in [0, n-1], goTo(i) must set activeIndex to i.
  test("goTo(i) sets activeIndex to i for any valid index", () => {
    for (let n = 1; n <= 5; n++) {
      for (let i = 0; i < n; i++) {
        const c = makeCarousel(n);
        c.goTo(i);
        expect(c.activeIndex).toBe(i);
      }
    }
  });

  // ── Property: hp-change event emitted on every activeIndex change ─
  // Every transition via activeIndex setter must emit hp-change with
  // the correct { activeIndex } in detail.
  test("every activeIndex change emits hp-change with correct detail", () => {
    for (let n = 2; n <= 4; n++) {
      const c = makeCarousel(n);
      const received: number[] = [];
      c.addEventListener("hp-change", (e: Event) => {
        received.push((e as CustomEvent).detail.activeIndex);
      });

      for (let i = 0; i < n; i++) {
        c.activeIndex = i;
      }

      // Index 0 is already active, so assigning it is not a change.
      expect(received).toEqual(Array.from({ length: n - 1 }, (_, i) => i + 1));
    }
  });

  // ── Property: keyboard Enter/Space on hp-carousel-previous triggers previous() ─
  test("Enter keydown on hp-carousel-previous triggers previous()", () => {
    document.body.innerHTML = `
      <hp-carousel>
        <hp-carousel-previous id="prev">Prev</hp-carousel-previous>
        <hp-carousel-next id="next">Next</hp-carousel-next>
      </hp-carousel>
    `;
    const c = document.querySelector("hp-carousel") as HpCarousel;
    const prev = document.querySelector("hp-carousel-previous")!;
    const n = 3;
    const fakeItems = Array.from({ length: n }, () => document.createElement("hp-carousel-item"));
    Object.defineProperty(c, "_items", { get: () => fakeItems, configurable: true });

    c.activeIndex = 2;
    prev.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    expect(c.activeIndex).toBe(1);
  });

  test("Space keydown on hp-carousel-previous triggers previous()", () => {
    document.body.innerHTML = `
      <hp-carousel>
        <hp-carousel-previous id="prev">Prev</hp-carousel-previous>
        <hp-carousel-next id="next">Next</hp-carousel-next>
      </hp-carousel>
    `;
    const c = document.querySelector("hp-carousel") as HpCarousel;
    const prev = document.querySelector("hp-carousel-previous")!;
    const n = 3;
    const fakeItems = Array.from({ length: n }, () => document.createElement("hp-carousel-item"));
    Object.defineProperty(c, "_items", { get: () => fakeItems, configurable: true });

    c.activeIndex = 2;
    prev.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
    expect(c.activeIndex).toBe(1);
  });

  test("Enter keydown on hp-carousel-next triggers next()", () => {
    document.body.innerHTML = `
      <hp-carousel>
        <hp-carousel-previous id="prev">Prev</hp-carousel-previous>
        <hp-carousel-next id="next">Next</hp-carousel-next>
      </hp-carousel>
    `;
    const c = document.querySelector("hp-carousel") as HpCarousel;
    const next = document.querySelector("hp-carousel-next")!;
    const n = 3;
    const fakeItems = Array.from({ length: n }, () => document.createElement("hp-carousel-item"));
    Object.defineProperty(c, "_items", { get: () => fakeItems, configurable: true });

    c.activeIndex = 0;
    next.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    expect(c.activeIndex).toBe(1);
  });

  test("Space keydown on hp-carousel-next triggers next()", () => {
    document.body.innerHTML = `
      <hp-carousel>
        <hp-carousel-previous id="prev">Prev</hp-carousel-previous>
        <hp-carousel-next id="next">Next</hp-carousel-next>
      </hp-carousel>
    `;
    const c = document.querySelector("hp-carousel") as HpCarousel;
    const next = document.querySelector("hp-carousel-next")!;
    const n = 3;
    const fakeItems = Array.from({ length: n }, () => document.createElement("hp-carousel-item"));
    Object.defineProperty(c, "_items", { get: () => fakeItems, configurable: true });

    c.activeIndex = 0;
    next.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
    expect(c.activeIndex).toBe(1);
  });

  // ── Property: keyboard Enter/Space on hp-carousel-dot triggers goTo() ─
  test("Enter keydown on hp-carousel-dot triggers goTo()", () => {
    document.body.innerHTML = `
      <hp-carousel>
        <hp-carousel-content>
          <hp-carousel-item>1</hp-carousel-item>
          <hp-carousel-item>2</hp-carousel-item>
          <hp-carousel-item>3</hp-carousel-item>
        </hp-carousel-content>
        <hp-carousel-dot index="2" id="dot-2"></hp-carousel-dot>
      </hp-carousel>
    `;
    const c = document.querySelector("hp-carousel") as HpCarousel;
    const dot = document.querySelector("#dot-2")!;
    const n = 3;
    const fakeItems = Array.from({ length: n }, () => document.createElement("hp-carousel-item"));
    Object.defineProperty(c, "_items", { get: () => fakeItems, configurable: true });

    c.activeIndex = 0;
    dot.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    expect(c.activeIndex).toBe(2);
  });

  test("Space keydown on hp-carousel-dot triggers goTo()", () => {
    document.body.innerHTML = `
      <hp-carousel>
        <hp-carousel-content>
          <hp-carousel-item>1</hp-carousel-item>
          <hp-carousel-item>2</hp-carousel-item>
          <hp-carousel-item>3</hp-carousel-item>
        </hp-carousel-content>
        <hp-carousel-dot index="1" id="dot-1"></hp-carousel-dot>
      </hp-carousel>
    `;
    const c = document.querySelector("hp-carousel") as HpCarousel;
    const dot = document.querySelector("#dot-1")!;
    const n = 3;
    const fakeItems = Array.from({ length: n }, () => document.createElement("hp-carousel-item"));
    Object.defineProperty(c, "_items", { get: () => fakeItems, configurable: true });

    c.activeIndex = 0;
    dot.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
    expect(c.activeIndex).toBe(1);
  });

  // ── Property: disconnectedCallback clears _autoplayTimer ─────────────────
  // After disconnectedCallback runs, _autoplayTimer must be null.
  test("after disconnectedCallback, _autoplayTimer is null", () => {
    document.body.innerHTML = `<hp-carousel></hp-carousel>`;
    const c = document.querySelector("hp-carousel") as HpCarousel;
    // Start the timer manually
    c.start();
    expect((c as any)._autoplayTimer).not.toBeNull();
    // Disconnect triggers stop() which clears the timer
    c.remove();
    expect((c as any)._autoplayTimer).toBeNull();
  });
});
