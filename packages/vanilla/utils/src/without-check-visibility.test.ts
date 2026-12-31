import { afterEach, beforeEach, describe, expect, it } from "vitest";
import "../../combobox/src/index.js";
import "../../context-menu/src/index.js";
import "../../dropdown-menu/src/index.js";
import "../../menubar/src/index.js";
import "../../tabs/src/index.js";
import "../../tag-group/src/index.js";
import "../../toggle-group/src/index.js";
import "../../toolbar/src/index.js";
import "../../tooltip/src/index.js";
import { lockPageScroll, unlockPageScroll } from "./scroll-lock.js";

// Safari before 17.4 has no checkVisibility(). The components then take every element to be
// shown. happy-dom has the method, so the other tests do not run that code.
const native = Object.getOwnPropertyDescriptor(Element.prototype, "checkVisibility");

beforeEach(() => {
  Reflect.deleteProperty(Element.prototype, "checkVisibility");
});

afterEach(() => {
  document.body.innerHTML = "";
  if (native) Object.defineProperty(Element.prototype, "checkVisibility", native);
});

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
/** Lets observers, timers and animation frames run. */
async function settle() {
  // Some components finish their setup in the second frame, which can take longer than the timer.
  await nextFrame();
  await nextFrame();
  await new Promise((resolve) => setTimeout(resolve, 50));
}

async function mount(html: string) {
  document.body.innerHTML = html;
  await settle();
}

function press(key: string, target: Element = document.activeElement!) {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  return event;
}

describe("without checkVisibility()", () => {
  it("runs without it", () => {
    expect(document.body.checkVisibility).toBeUndefined();
  });

  it.each([
    [
      "hp-tabs",
      `<hp-tabs value="a"><hp-tab-list>
        <hp-tab value="a" id="first">A</hp-tab><hp-tab value="b" id="second">B</hp-tab>
      </hp-tab-list></hp-tabs>`,
    ],
    [
      "hp-tag-group",
      `<hp-tag-group aria-label="Tags">
        <hp-tag value="a" id="first">A</hp-tag><hp-tag value="b" id="second">B</hp-tag>
      </hp-tag-group>`,
    ],
    [
      "hp-toggle-group",
      `<hp-toggle-group type="multiple">
        <hp-toggle value="a" id="first">A</hp-toggle><hp-toggle value="b" id="second">B</hp-toggle>
      </hp-toggle-group>`,
    ],
    [
      "hp-toolbar",
      `<hp-toolbar label="Format">
        <button id="first">A</button><button id="second">B</button>
      </hp-toolbar>`,
    ],
    [
      "hp-menubar",
      `<hp-menubar>
        <hp-menubar-menu value="a">
          <hp-menubar-trigger id="first">A</hp-menubar-trigger>
          <hp-menubar-content><hp-menubar-item value="x">X</hp-menubar-item></hp-menubar-content>
        </hp-menubar-menu>
        <hp-menubar-menu value="b">
          <hp-menubar-trigger id="second">B</hp-menubar-trigger>
          <hp-menubar-content><hp-menubar-item value="y">Y</hp-menubar-item></hp-menubar-content>
        </hp-menubar-menu>
      </hp-menubar>`,
    ],
  ])("the arrows move the focus in %s, which is one tab stop", async (_tag, html) => {
    await mount(html);
    expect($("#first").tabIndex).toBe(0);
    expect($("#second").tabIndex).toBe(-1);
    $("#first").focus();
    press("ArrowRight");
    expect(document.activeElement).toBe($("#second"));
  });

  it("hp-toolbar gives the tab stop back after a popup that had the focus closes", async () => {
    await mount(`
      <hp-toolbar><button>A</button><button id="opener">Open</button>
        <div role="menu"><div role="menuitem" tabindex="-1">X</div></div></hp-toolbar>`);
    const item = $("[role=menuitem]");
    $("#opener").focus();
    item.focus();
    item.blur();
    item.setAttribute("tabindex", "-1");
    await settle();
    expect($("#opener").tabIndex).toBe(0);
  });

  it("the arrows move the focus in hp-dropdown-menu", async () => {
    await mount(`
      <hp-dropdown-menu>
        <hp-dropdown-menu-trigger>Open</hp-dropdown-menu-trigger>
        <hp-dropdown-menu-content>
          <hp-dropdown-menu-item value="a" id="first">A</hp-dropdown-menu-item>
          <hp-dropdown-menu-item value="b" id="second">B</hp-dropdown-menu-item>
        </hp-dropdown-menu-content>
      </hp-dropdown-menu>`);
    $("hp-dropdown-menu-trigger").focus();
    press("ArrowDown");
    await settle();
    expect(document.activeElement).toBe($("#first"));
    press("ArrowDown");
    expect(document.activeElement).toBe($("#second"));
  });

  it("hp-context-menu moves the focus, with the arrows and when the focused item is removed", async () => {
    await mount(`
      <hp-context-menu>
        <hp-context-menu-trigger>Right click</hp-context-menu-trigger>
        <hp-context-menu-content>
          <hp-context-menu-item value="a" id="first">A</hp-context-menu-item>
          <hp-context-menu-item value="b" id="second">B</hp-context-menu-item>
        </hp-context-menu-content>
      </hp-context-menu>`);
    $("hp-context-menu-trigger").dispatchEvent(
      new MouseEvent("contextmenu", { bubbles: true, cancelable: true }),
    );
    await settle();
    expect(document.activeElement).toBe($("#first"));
    press("ArrowDown");
    expect(document.activeElement).toBe($("#second"));

    // The focus goes to another item when its own is removed
    $("#second").remove();
    await settle();
    expect(document.activeElement).toBe($("#first"));
  });

  it("hp-tooltip leaves the tab stop to a control in its trigger, and uses Escape", async () => {
    await mount(`
      <hp-tooltip>
        <hp-tooltip-trigger><button>Save</button></hp-tooltip-trigger>
        <hp-tooltip-content>Saves the file</hp-tooltip-content>
      </hp-tooltip>`);
    expect($("hp-tooltip-trigger").hasAttribute("tabindex")).toBe(false);
    $("button").focus();
    await settle();
    expect($("hp-tooltip-content").dataset.state).toBe("open");
    expect(press("Escape").defaultPrevented).toBe(true);
    expect($("hp-tooltip-content").dataset.state).toBe("closed");
  });

  it("hp-combobox stays open when the press on its input is released outside", async () => {
    await mount(`
      <hp-combobox>
        <hp-combobox-input></hp-combobox-input>
        <hp-combobox-content>
          <hp-combobox-option value="a">A</hp-combobox-option>
        </hp-combobox-content>
      </hp-combobox>`);
    const combobox = $<HTMLElement & { open: boolean }>("hp-combobox");
    const input = $("input");
    input.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, composed: true }));
    input.focus();
    document.body.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
    await settle();
    expect(combobox.open).toBe(true);
    combobox.open = false;
  });

  it("the page stays locked while another overlay is open", async () => {
    await mount('<div id="first"></div><div id="second"></div>');
    lockPageScroll($("#first"));
    lockPageScroll($("#second"));
    unlockPageScroll($("#second"));
    expect(document.body.style.overflow).toBe("hidden");
    unlockPageScroll($("#first"));
    expect(document.body.style.overflow).toBe("");
  });
});
