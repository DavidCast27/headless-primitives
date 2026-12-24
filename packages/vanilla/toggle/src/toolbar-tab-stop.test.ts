import { describe, it, expect, afterEach } from "vitest";
import "./index.js";
import "../../toolbar/src/index.js";

const settle = () => new Promise((resolve) => setTimeout(resolve, 40));
const tabindexes = () =>
  Array.from(document.querySelectorAll("button, hp-toggle"), (el) => el.getAttribute("tabindex"));
const toggle = () => document.querySelector("hp-toggle") as HTMLElement;

async function mount(html: string) {
  document.body.innerHTML = html;
  await settle();
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("hp-toggle moved between hp-toolbar and the page", () => {
  it("is reachable again when it leaves the toolbar", async () => {
    await mount("<hp-toolbar><button>A</button><hp-toggle>B</hp-toggle></hp-toolbar>");
    expect(tabindexes()).toEqual(["0", "-1"]);
    document.body.append(toggle());
    await settle();
    expect(tabindexes()).toEqual(["0", "0"]);
  });

  it("is reachable when it leaves disabled and is enabled afterwards", async () => {
    await mount("<hp-toolbar><button>A</button><hp-toggle>B</hp-toggle></hp-toolbar>");
    toggle().setAttribute("disabled", "");
    document.body.append(toggle());
    await settle();
    expect(tabindexes()).toEqual(["0", null]);
    toggle().removeAttribute("disabled");
    expect(tabindexes()).toEqual(["0", "0"]);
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
