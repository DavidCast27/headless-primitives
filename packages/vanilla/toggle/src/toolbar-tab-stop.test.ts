import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import "./index.js";
import "../../toolbar/src/index.js";

// happy-dom only keeps a WeakRef to the listener of a MutationObserver, so any
// garbage collection silently stops it. Hold it for the duration of the test.
class StrongRef<T> {
  constructor(private _value: T) {}
  deref() {
    return this._value;
  }
}

// Browsers keep reporting changes of a removed element until the observer runs.
// happy-dom does not, so its observers watch the whole document instead.
class BrowserLikeObserver extends MutationObserver {
  observe(_target: Node, options: MutationObserverInit) {
    super.observe(document, options);
  }
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 40));
const tabindexes = () =>
  Array.from(document.querySelectorAll("button, hp-toggle"), (el) => el.getAttribute("tabindex"));
const toggle = () => document.querySelector("hp-toggle") as HTMLElement;

/**
 * Moves a toggle out of its toolbar. happy-dom does not report the tabindex that
 * the toggle writes in connectedCallback, as browsers do, so write it again.
 */
function moveOut(el: HTMLElement) {
  document.body.append(el);
  const tabindex = el.getAttribute("tabindex");
  el.setAttribute("tabindex", tabindex ?? "");
  if (tabindex === null) el.removeAttribute("tabindex");
}

async function mount(html: string) {
  document.body.innerHTML = html;
  await settle();
}

beforeEach(() => {
  vi.stubGlobal("WeakRef", StrongRef);
  vi.stubGlobal("MutationObserver", BrowserLikeObserver);
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

describe("hp-toggle moved between hp-toolbar and the page", () => {
  it("is reachable again when it leaves the toolbar", async () => {
    await mount("<hp-toolbar><button>A</button><hp-toggle>B</hp-toggle></hp-toolbar>");
    expect(tabindexes()).toEqual(["0", "-1"]);
    moveOut(toggle());
    await settle();
    expect(tabindexes()).toEqual(["0", "0"]);
  });

  it("is reachable when it leaves disabled and is enabled afterwards", async () => {
    await mount("<hp-toolbar><button>A</button><hp-toggle>B</hp-toggle></hp-toolbar>");
    toggle().setAttribute("disabled", "");
    moveOut(toggle());
    await settle();
    expect(tabindexes()).toEqual(["0", null]);
    toggle().removeAttribute("disabled");
    expect(tabindexes()).toEqual(["0", "0"]);
  });

  it("is reachable when it leaves while holding the stop", async () => {
    await mount("<hp-toolbar><button>A</button></hp-toolbar>");
    // Connected inside the toolbar, so the toggle supplies its own default
    const el = document.createElement("hp-toggle");
    document.querySelector("hp-toolbar")!.prepend(el);
    await settle();
    expect(tabindexes()).toEqual(["0", "-1"]);
    moveOut(el);
    await settle();
    expect(tabindexes()).toEqual(["0", "0"]);
  });

  it("keeps an authored tabindex='-1' when it leaves the toolbar", async () => {
    await mount(
      '<hp-toolbar><button>A</button><hp-toggle tabindex="-1">B</hp-toggle></hp-toolbar>',
    );
    document.body.append(toggle());
    await settle();
    expect(tabindexes()).toEqual(["0", "-1"]);
  });

  it("does not add a second stop when it enters a toolbar", async () => {
    await mount("<hp-toolbar><button>A</button></hp-toolbar><hp-toggle>B</hp-toggle>");
    expect(tabindexes()).toEqual(["0", "0"]);
    document.querySelector("hp-toolbar")!.append(toggle());
    await settle();
    expect(tabindexes()).toEqual(["0", "-1"]);
  });

  it("is reachable when its toolbar is removed and its items are reused", async () => {
    await mount("<hp-toolbar><button>A</button><hp-toggle>B</hp-toggle></hp-toolbar>");
    const toolbar = document.querySelector("hp-toolbar")!;
    toolbar.remove();
    document.body.append(...toolbar.childNodes);
    await settle();
    expect(tabindexes()).toEqual([null, "0"]);
  });
});

describe("hp-toggle holding the tab stop of hp-toolbar", () => {
  it("passes it on when disabled, and one stop remains after enabling it", async () => {
    await mount("<hp-toolbar><hp-toggle>A</hp-toggle><hp-toggle>B</hp-toggle></hp-toolbar>");
    expect(tabindexes()).toEqual(["0", "-1"]);
    toggle().setAttribute("disabled", "");
    await settle();
    expect(tabindexes()).toEqual([null, "0"]);
    toggle().removeAttribute("disabled");
    await settle();
    expect(tabindexes().filter((value) => value === "0")).toHaveLength(1);
  });
});
