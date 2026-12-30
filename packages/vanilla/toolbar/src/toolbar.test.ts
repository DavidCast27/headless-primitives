import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import "./index.js";
import "../../switch/src/index.js";
import type { HeadlessToolbar } from "./toolbar.js";

let container: HTMLDivElement;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
});

afterEach(() => {
  container.remove();
});

// ---------------------------------------------------------------------------
// Basic structure and attributes
// ---------------------------------------------------------------------------
describe("hp-toolbar — structure", () => {
  it("sets data-hp-component='toolbar' on connect", () => {
    const el = document.createElement("hp-toolbar") as HeadlessToolbar;
    container.appendChild(el);
    expect(el.getAttribute("data-hp-component")).toBe("toolbar");
  });

  it("sets role='toolbar' on connect", () => {
    const el = document.createElement("hp-toolbar") as HeadlessToolbar;
    container.appendChild(el);
    expect(el.getAttribute("role")).toBe("toolbar");
  });

  it("sets aria-orientation='horizontal' by default", () => {
    const el = document.createElement("hp-toolbar") as HeadlessToolbar;
    container.appendChild(el);
    expect(el.getAttribute("aria-orientation")).toBe("horizontal");
  });

  it("sets aria-label='Toolbar' as fallback when no label provided", () => {
    const el = document.createElement("hp-toolbar") as HeadlessToolbar;
    container.appendChild(el);
    expect(el.getAttribute("aria-label")).toBe("Toolbar");
  });

  it("reflects orientation attribute", () => {
    const el = document.createElement("hp-toolbar") as HeadlessToolbar;
    container.appendChild(el);
    expect(el.getAttribute("orientation")).toBe("horizontal");
  });
});

// ---------------------------------------------------------------------------
// Orientation property
// ---------------------------------------------------------------------------
describe("hp-toolbar — orientation", () => {
  it("updates aria-orientation when orientation property changes to 'vertical'", () => {
    const el = document.createElement("hp-toolbar") as HeadlessToolbar;
    container.appendChild(el);
    el.orientation = "vertical";
    expect(el.getAttribute("aria-orientation")).toBe("vertical");
  });

  it("updates aria-orientation back to 'horizontal'", () => {
    const el = document.createElement("hp-toolbar") as HeadlessToolbar;
    container.appendChild(el);
    el.orientation = "vertical";
    el.orientation = "horizontal";
    expect(el.getAttribute("aria-orientation")).toBe("horizontal");
  });

  it("reflects orientation='vertical' to attribute", () => {
    const el = document.createElement("hp-toolbar") as HeadlessToolbar;
    container.appendChild(el);
    el.orientation = "vertical";
    expect(el.getAttribute("orientation")).toBe("vertical");
  });
});

// ---------------------------------------------------------------------------
// Orientation without a value: React assigns null or undefined to clear a property
// ---------------------------------------------------------------------------
describe("hp-toolbar — orientation without a value", () => {
  function mountVertical(): HeadlessToolbar {
    container.innerHTML = '<hp-toolbar orientation="vertical"><button>A</button></hp-toolbar>';
    return container.querySelector("hp-toolbar") as HeadlessToolbar;
  }

  it.each([null, undefined, ""])("restores horizontal when orientation is %j", (empty) => {
    const el = mountVertical();
    expect(el.getAttribute("aria-orientation")).toBe("vertical");
    Object.assign(el, { orientation: empty });
    expect(el.orientation).toBe("horizontal");
    expect(el.getAttribute("aria-orientation")).toBe("horizontal");
    expect(el.getAttribute("orientation")).toBe("horizontal");
  });

  it("restores horizontal when the orientation attribute is removed", () => {
    const el = mountVertical();
    el.removeAttribute("orientation");
    expect(el.orientation).toBe("horizontal");
    expect(el.getAttribute("aria-orientation")).toBe("horizontal");
  });
});

// ---------------------------------------------------------------------------
// Label property
// ---------------------------------------------------------------------------
describe("hp-toolbar — label", () => {
  it("sets aria-label when label property is set", () => {
    const el = document.createElement("hp-toolbar") as HeadlessToolbar;
    container.appendChild(el);
    el.label = "Formatting tools";
    expect(el.getAttribute("aria-label")).toBe("Formatting tools");
  });

  it("sets aria-label before append when label is set", () => {
    const el = document.createElement("hp-toolbar") as HeadlessToolbar;
    el.label = "Text editor toolbar";
    container.appendChild(el);
    expect(el.getAttribute("aria-label")).toBe("Text editor toolbar");
  });

  it("updates aria-label when label property changes", () => {
    const el = document.createElement("hp-toolbar") as HeadlessToolbar;
    container.appendChild(el);
    el.label = "First label";
    el.label = "Second label";
    expect(el.getAttribute("aria-label")).toBe("Second label");
  });
});

// ---------------------------------------------------------------------------
// Label without a value: React assigns null or undefined to clear a property, and Vue
// assigns "" and then removes the attribute
// ---------------------------------------------------------------------------
describe("hp-toolbar — label without a value", () => {
  function mount(attributes = ""): HeadlessToolbar {
    container.innerHTML = `<hp-toolbar label="Formatting" ${attributes}><button>A</button></hp-toolbar>`;
    return container.querySelector("hp-toolbar") as HeadlessToolbar;
  }

  it.each([null, undefined, ""])("restores the default name when label is %j", (empty) => {
    const el = mount();
    expect(el.getAttribute("aria-label")).toBe("Formatting");
    Object.assign(el, { label: empty });
    expect(el.label).toBe("");
    expect(el.getAttribute("aria-label")).toBe("Toolbar");
  });

  it("restores the default name when the label attribute is removed", () => {
    const el = mount();
    el.removeAttribute("label");
    expect(el.label).toBe("");
    expect(el.getAttribute("aria-label")).toBe("Toolbar");
  });

  it("restores the default name the way Vue clears a text property", () => {
    const el = document.createElement("hp-toolbar") as HeadlessToolbar;
    el.label = "Formatting";
    container.appendChild(el);
    el.label = "";
    el.removeAttribute("label");
    expect(el.getAttribute("aria-label")).toBe("Toolbar");
  });

  it("takes a new label after it was cleared", () => {
    const el = mount();
    Object.assign(el, { label: null });
    el.label = "Editing";
    expect(el.getAttribute("aria-label")).toBe("Editing");
  });

  it.each([null, undefined, ""])("leaves the name to aria-labelledby when label is %j", (empty) => {
    const el = mount('aria-labelledby="heading"');
    expect(el.getAttribute("aria-label")).toBe("Formatting");
    Object.assign(el, { label: empty });
    expect(el.hasAttribute("aria-label")).toBe(false);
    expect(el.getAttribute("aria-labelledby")).toBe("heading");
  });

  it("keeps an aria-label written by the author when there is no label", () => {
    container.innerHTML = '<hp-toolbar aria-label="Editor"><button>A</button></hp-toolbar>';
    const el = container.querySelector("hp-toolbar") as HeadlessToolbar;
    Object.assign(el, { label: null });
    expect(el.getAttribute("aria-label")).toBe("Editor");
    el.orientation = "vertical";
    expect(el.getAttribute("aria-label")).toBe("Editor");
  });

  it("keeps an aria-label that the author wrote after the label", () => {
    const el = mount();
    el.setAttribute("aria-label", "Editor");
    Object.assign(el, { label: undefined });
    expect(el.getAttribute("aria-label")).toBe("Editor");
  });

  it("keeps an aria-label that the author wrote over the default name", () => {
    const el = document.createElement("hp-toolbar") as HeadlessToolbar;
    container.appendChild(el);
    expect(el.getAttribute("aria-label")).toBe("Toolbar");
    el.setAttribute("aria-label", "Editor");
    el.label = "";
    expect(el.getAttribute("aria-label")).toBe("Editor");
  });
});

// The label takes the place of an aria-label that the author wrote. Clearing the label leaves
// the toolbar as if it had never been set, so that aria-label comes back.
describe("hp-toolbar — label over an aria-label of the author", () => {
  function mount(attributes: string): HeadlessToolbar {
    container.innerHTML = `<hp-toolbar ${attributes}><button>A</button></hp-toolbar>`;
    return container.querySelector("hp-toolbar") as HeadlessToolbar;
  }

  it.each([null, undefined, ""])("gives it back when label is %j", (empty) => {
    const el = mount('aria-label="Text formatting"');
    el.label = "Editing";
    expect(el.getAttribute("aria-label")).toBe("Editing");
    Object.assign(el, { label: empty });
    expect(el.getAttribute("aria-label")).toBe("Text formatting");
  });

  it.each([
    'aria-label="Text formatting" label="Editing"',
    'label="Editing" aria-label="Text formatting"',
  ])("gives it back when the markup has both: %s", (attributes) => {
    const el = mount(attributes);
    expect(el.getAttribute("aria-label")).toBe("Editing");
    el.removeAttribute("label");
    expect(el.getAttribute("aria-label")).toBe("Text formatting");
  });

  it("gives it back the way Vue clears a text property", () => {
    const el = mount('aria-label="Text formatting"');
    el.label = "Editing";
    el.label = "";
    el.removeAttribute("label");
    expect(el.getAttribute("aria-label")).toBe("Text formatting");
  });

  it("gives it back each time the label is cleared", () => {
    const el = mount('aria-label="Text formatting"');
    for (const label of ["Editing", "Review"]) {
      el.label = label;
      expect(el.getAttribute("aria-label")).toBe(label);
      el.label = "";
      expect(el.getAttribute("aria-label")).toBe("Text formatting");
    }
  });

  it("gives it back over aria-labelledby, as before the label", () => {
    const el = mount('aria-label="Text formatting" aria-labelledby="heading"');
    el.label = "Editing";
    el.label = "";
    expect(el.getAttribute("aria-label")).toBe("Text formatting");
  });

  it("gives back the one that the author wrote last, also while the label was set", () => {
    const el = mount('aria-label="Text formatting" label="Editing"');
    el.setAttribute("aria-label", "Review");
    el.label = "";
    expect(el.getAttribute("aria-label")).toBe("Review");
  });

  // Nothing tells the toolbar that the author wrote it, so it shows until the next sync.
  it("writes the label over it the next time a property is assigned", () => {
    const el = mount('aria-label="Text formatting" label="Editing"');
    el.setAttribute("aria-label", "Review");
    expect(el.getAttribute("aria-label")).toBe("Review");
    el.orientation = "vertical";
    expect(el.getAttribute("aria-label")).toBe("Editing");
    el.label = "";
    expect(el.getAttribute("aria-label")).toBe("Review");
  });

  it("restores the default name when the author removed it while the label was set", () => {
    const el = mount('aria-label="Text formatting" label="Editing"');
    el.removeAttribute("aria-label");
    el.label = "";
    expect(el.getAttribute("aria-label")).toBe("Toolbar");
  });

  it("does not take the default name for one of the author", () => {
    const el = mount("");
    expect(el.getAttribute("aria-label")).toBe("Toolbar");
    el.setAttribute("aria-labelledby", "heading");
    el.label = "Editing";
    el.label = "";
    expect(el.hasAttribute("aria-label")).toBe(false);
  });

  // A copy brings the label and the aria-label that the label wrote in the original.
  describe("in a copy of a toolbar", () => {
    const copies: [string, (original: HeadlessToolbar) => HeadlessToolbar][] = [
      ["cloneNode", (original) => original.cloneNode(true) as HeadlessToolbar],
      [
        "innerHTML",
        (original) => {
          const host = document.createElement("div");
          host.innerHTML = original.outerHTML;
          return host.firstElementChild as HeadlessToolbar;
        },
      ],
    ];
    const clears: [string, (copy: HeadlessToolbar) => void][] = [
      ['label = ""', (copy) => (copy.label = "")],
      ["label = null", (copy) => Object.assign(copy, { label: null })],
      ["removing the label attribute", (copy) => copy.removeAttribute("label")],
    ];
    const cases = copies.flatMap(([how, copy]) =>
      clears.map(([way, clear]) => [how, way, copy, clear] as const),
    );

    it.each(cases)("made with %s, %s restores the default name", (_how, _way, copy, clear) => {
      const el = copy(mount('label="Formatting"'));
      expect(el.getAttribute("aria-label")).toBe("Formatting");
      container.appendChild(el);
      expect(el.getAttribute("aria-label")).toBe("Formatting");
      clear(el);
      expect(el.getAttribute("aria-label")).toBe("Toolbar");
    });

    it.each(copies)("made with %s, a new label is the name", (_how, copy) => {
      const el = copy(mount('label="Formatting"'));
      container.appendChild(el);
      el.label = "Editing";
      expect(el.getAttribute("aria-label")).toBe("Editing");
      el.label = "";
      expect(el.getAttribute("aria-label")).toBe("Toolbar");
    });

    it.each(copies)("made with %s, keeps an aria-label of the author", (_how, copy) => {
      const el = copy(mount('aria-label="Text formatting"'));
      container.appendChild(el);
      el.label = "Editing";
      el.label = "";
      expect(el.getAttribute("aria-label")).toBe("Text formatting");
    });
  });
});

// ---------------------------------------------------------------------------
// Roving tabindex
// ---------------------------------------------------------------------------
describe("hp-toolbar — roving tabindex", () => {
  it("sets first button to tabindex='0' and others to tabindex='-1'", () => {
    const el = document.createElement("hp-toolbar") as HeadlessToolbar;
    const btn1 = document.createElement("button");
    const btn2 = document.createElement("button");
    const btn3 = document.createElement("button");
    el.append(btn1, btn2, btn3);
    container.appendChild(el);

    // rAF cycle needed for _initRovingTabindex on connectedCallback
    expect(btn1.getAttribute("tabindex")).toBe("0");
    expect(btn2.getAttribute("tabindex")).toBe("-1");
    expect(btn3.getAttribute("tabindex")).toBe("-1");
  });

  it("does not modify tabindex if an item already has tabindex='0'", () => {
    const el = document.createElement("hp-toolbar") as HeadlessToolbar;
    const btn1 = document.createElement("button");
    const btn2 = document.createElement("button");
    btn2.setAttribute("tabindex", "0");
    el.append(btn1, btn2);
    container.appendChild(el);

    // btn2 was already tabindex=0, so btn1 should be -1
    expect(btn2.getAttribute("tabindex")).toBe("0");
    expect(btn1.getAttribute("tabindex")).toBe("-1");
  });
});

// ---------------------------------------------------------------------------
// Keyboard navigation — horizontal
// ---------------------------------------------------------------------------
describe("hp-toolbar — keyboard navigation (horizontal)", () => {
  it("ArrowRight moves focus to next item", () => {
    const el = document.createElement("hp-toolbar") as HeadlessToolbar;
    const btn1 = document.createElement("button");
    const btn2 = document.createElement("button");
    const btn3 = document.createElement("button");
    el.append(btn1, btn2, btn3);
    container.appendChild(el);

    btn1.focus();
    btn1.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));

    expect(btn2.getAttribute("tabindex")).toBe("0");
    expect(btn1.getAttribute("tabindex")).toBe("-1");
  });

  it("ArrowLeft moves focus to previous item", () => {
    const el = document.createElement("hp-toolbar") as HeadlessToolbar;
    const btn1 = document.createElement("button");
    const btn2 = document.createElement("button");
    el.append(btn1, btn2);
    container.appendChild(el);

    // Set focus state to btn2
    btn2.setAttribute("tabindex", "0");
    btn1.setAttribute("tabindex", "-1");
    btn2.focus();
    btn2.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));

    expect(btn1.getAttribute("tabindex")).toBe("0");
    expect(btn2.getAttribute("tabindex")).toBe("-1");
  });

  it("Home moves focus to first item", () => {
    const el = document.createElement("hp-toolbar") as HeadlessToolbar;
    const btn1 = document.createElement("button");
    const btn2 = document.createElement("button");
    const btn3 = document.createElement("button");
    el.append(btn1, btn2, btn3);
    container.appendChild(el);

    btn3.setAttribute("tabindex", "0");
    btn1.setAttribute("tabindex", "-1");
    btn2.setAttribute("tabindex", "-1");
    btn3.focus();
    btn3.dispatchEvent(new KeyboardEvent("keydown", { key: "Home", bubbles: true }));

    expect(btn1.getAttribute("tabindex")).toBe("0");
    expect(btn3.getAttribute("tabindex")).toBe("-1");
  });

  it("End moves focus to last item", () => {
    const el = document.createElement("hp-toolbar") as HeadlessToolbar;
    const btn1 = document.createElement("button");
    const btn2 = document.createElement("button");
    const btn3 = document.createElement("button");
    el.append(btn1, btn2, btn3);
    container.appendChild(el);

    btn1.focus();
    btn1.dispatchEvent(new KeyboardEvent("keydown", { key: "End", bubbles: true }));

    expect(btn3.getAttribute("tabindex")).toBe("0");
    expect(btn1.getAttribute("tabindex")).toBe("-1");
  });

  it("ArrowDown does NOT navigate in horizontal orientation", () => {
    const el = document.createElement("hp-toolbar") as HeadlessToolbar;
    const btn1 = document.createElement("button");
    const btn2 = document.createElement("button");
    el.append(btn1, btn2);
    container.appendChild(el);

    btn1.focus();
    btn1.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));

    // btn1 should still be the active item
    expect(btn1.getAttribute("tabindex")).toBe("0");
  });
});

// ---------------------------------------------------------------------------
// Keyboard navigation — vertical
// ---------------------------------------------------------------------------
describe("hp-toolbar — keyboard navigation (vertical)", () => {
  it("ArrowDown moves focus to next item in vertical orientation", () => {
    const el = document.createElement("hp-toolbar") as HeadlessToolbar;
    el.orientation = "vertical";
    const btn1 = document.createElement("button");
    const btn2 = document.createElement("button");
    el.append(btn1, btn2);
    container.appendChild(el);

    btn1.focus();
    btn1.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));

    expect(btn2.getAttribute("tabindex")).toBe("0");
    expect(btn1.getAttribute("tabindex")).toBe("-1");
  });

  it("ArrowUp moves focus to previous item in vertical orientation", () => {
    const el = document.createElement("hp-toolbar") as HeadlessToolbar;
    el.orientation = "vertical";
    const btn1 = document.createElement("button");
    const btn2 = document.createElement("button");
    el.append(btn1, btn2);
    container.appendChild(el);

    btn2.setAttribute("tabindex", "0");
    btn1.setAttribute("tabindex", "-1");
    btn2.focus();
    btn2.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }));

    expect(btn1.getAttribute("tabindex")).toBe("0");
    expect(btn2.getAttribute("tabindex")).toBe("-1");
  });

  it("ArrowRight does NOT navigate in vertical orientation", () => {
    const el = document.createElement("hp-toolbar") as HeadlessToolbar;
    el.orientation = "vertical";
    const btn1 = document.createElement("button");
    const btn2 = document.createElement("button");
    el.append(btn1, btn2);
    container.appendChild(el);

    btn1.focus();
    btn1.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));

    expect(btn1.getAttribute("tabindex")).toBe("0");
  });
});

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------
describe("hp-toolbar — events", () => {
  it("emits hp-focus-change when keyboard navigation moves focus", () => {
    const el = document.createElement("hp-toolbar") as HeadlessToolbar;
    const btn1 = document.createElement("button");
    const btn2 = document.createElement("button");
    el.append(btn1, btn2);
    container.appendChild(el);

    let detail: unknown = null;
    el.addEventListener("hp-focus-change", (e: Event) => {
      detail = (e as CustomEvent).detail;
    });

    btn1.focus();
    btn1.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));

    expect(detail).toBeDefined();
    expect((detail as { index: number }).index).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// Sync pattern — attributes set synchronously
// ---------------------------------------------------------------------------
describe("hp-toolbar — sync pattern", () => {
  it("attributes are set immediately on appendChild without awaiting", () => {
    const el = document.createElement("hp-toolbar") as HeadlessToolbar;
    el.orientation = "vertical";
    el.label = "My toolbar";
    container.appendChild(el);

    expect(el.getAttribute("role")).toBe("toolbar");
    expect(el.getAttribute("data-hp-component")).toBe("toolbar");
    expect(el.getAttribute("aria-orientation")).toBe("vertical");
    expect(el.getAttribute("aria-label")).toBe("My toolbar");
  });
});

describe("hp-toolbar with a switch", () => {
  const SWITCHES = [
    ["hp-switch", (attrs: string) => `<hp-switch id="s" ${attrs}></hp-switch>`],
    ["role=switch", (attrs: string) => `<div id="s" role="switch" tabindex="0" ${attrs}></div>`],
  ] as const;
  const get = (id: string) => document.getElementById(id)!;
  const press = (key: string) =>
    document.activeElement!.dispatchEvent(
      new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
    );

  function mount(switchHtml: string) {
    const toolbar = document.createElement("hp-toolbar");
    toolbar.innerHTML = `<button id="a">a</button>${switchHtml}<button id="b">b</button>`;
    container.appendChild(toolbar);
    return toolbar;
  }

  it.each(SWITCHES)("keeps one tab stop with %s among its items", (_, html) => {
    const toolbar = mount(html(""));
    get("a").focus();
    const stops = Array.from(toolbar.querySelectorAll("[tabindex='0']"), (el) => el.id);
    expect(stops).toEqual(["a"]);
    expect(get("s").getAttribute("tabindex")).toBe("-1");
  });

  it.each(SWITCHES)("reaches %s with the arrow keys and leaves it", (_, html) => {
    mount(html(""));
    get("a").focus();
    press("ArrowRight");
    expect(document.activeElement?.id).toBe("s");
    press("ArrowRight");
    expect(document.activeElement?.id).toBe("b");
    press("ArrowLeft");
    expect(document.activeElement?.id).toBe("s");
    press("ArrowLeft");
    expect(document.activeElement?.id).toBe("a");
  });

  it.each(SWITCHES)("leaves %s with Home and End", (_, html) => {
    mount(html(""));
    get("s").focus();
    press("End");
    expect(document.activeElement?.id).toBe("b");
    get("s").focus();
    press("Home");
    expect(document.activeElement?.id).toBe("a");
  });

  it.each([
    ["hp-switch", SWITCHES[0][1]("disabled")],
    ["role=switch", `<div id="s" role="switch" aria-disabled="true"></div>`],
  ])("skips a disabled %s", (_, html) => {
    mount(html);
    expect(get("s").hasAttribute("tabindex")).toBe(false);
    get("a").focus();
    press("ArrowRight");
    expect(document.activeElement?.id).toBe("b");
    expect(get("s").hasAttribute("tabindex")).toBe(false);
  });

  it("still toggles hp-switch with Space and Enter", () => {
    mount(SWITCHES[0][1](""));
    get("a").focus();
    press("ArrowRight");
    press(" ");
    expect(get("s").getAttribute("aria-checked")).toBe("true");
    press("Enter");
    expect(get("s").getAttribute("aria-checked")).toBe("false");
    expect(document.activeElement?.id).toBe("s");
  });
});

describe("hp-toolbar with a tag group", () => {
  it("leaves the dismiss buttons of tags out of its items", async () => {
    const toolbar = document.createElement("hp-toolbar");
    toolbar.innerHTML = `<button id="x">x</button>
      <hp-tag-dismiss id="dismiss" role="button" tabindex="-1">×</hp-tag-dismiss>
      <button id="y">y</button>`;
    document.body.append(toolbar);
    await new Promise((resolve) => setTimeout(resolve, 40));
    const first = document.getElementById("x")!;
    first.focus();
    first.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    expect(document.activeElement?.id).toBe("y");
    expect(document.getElementById("dismiss")!.getAttribute("tabindex")).toBe("-1");
    toolbar.remove();
  });
});

// ---------------------------------------------------------------------------
// Popups inside the toolbar
// ---------------------------------------------------------------------------
describe("hp-toolbar with a field in a popup", () => {
  function setup(html: string, orientation = "horizontal") {
    container.innerHTML = `
      <hp-toolbar orientation="${orientation}"><button>A</button>${html}<button>B</button></hp-toolbar>`;
    const field = container.querySelector<HTMLElement>("input, select")!;
    field.focus();
    return field;
  }
  const press = (key: string) => {
    const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
    document.activeElement!.dispatchEvent(event);
    return event;
  };

  it.each([
    ["horizontal", ["ArrowLeft", "ArrowRight", "Home", "End"]],
    ["vertical", ["ArrowUp", "ArrowDown", "Home", "End"]],
  ])("leaves the keys of the field to it in a %s toolbar", (orientation, keys) => {
    for (const html of ["<input />", "<select></select>"]) {
      const field = setup(`<div role="dialog">${html}</div>`, orientation);
      for (const key of keys) {
        expect(press(key).defaultPrevented, key).toBe(false);
        expect(document.activeElement, key).toBe(field);
      }
    }
  });

  it("still moves from a field that is not in a popup", () => {
    setup("<input />");
    expect(press("ArrowRight").defaultPrevented).toBe(true);
    expect(document.activeElement!.textContent).toBe("B");
  });
});

describe("hp-toolbar with a popup that closes while one of its items has focus", () => {
  it("gives the tab stop to the item that had it before the popup", async () => {
    container.innerHTML = `
      <hp-toolbar><button>A</button><button>Open</button>
        <div role="menu"><div role="menuitem" tabindex="-1">X</div></div></hp-toolbar>`;
    // Past the frame in which the toolbar reads its items again.
    await new Promise(requestAnimationFrame);
    const [, opener] = container.querySelectorAll("button");
    const item = container.querySelector<HTMLElement>("[role='menuitem']")!;
    opener.focus();
    item.focus();
    item.blur();
    item.checkVisibility = () => false;
    item.setAttribute("tabindex", "-1");
    await vi.waitFor(() => expect(opener.getAttribute("tabindex")).toBe("0"));
  });
});
