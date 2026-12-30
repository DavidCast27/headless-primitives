/// <reference types="vite/client" />
import { afterEach, describe, expect, it } from "vitest";

const loaders = import.meta.glob<unknown>("../../*/src/index.ts");
for (const path of Object.keys(loaders)) if (!path.includes("/utils/")) await loaders[path]();

// hp-toolbar moves its tab stop in the frame after a mutation is reported. Waiting for
// frames, not for a fixed time, keeps this independent of the load of the machine.
async function settle() {
  for (let i = 0; i < 4; i++) {
    await new Promise((resolve) => setTimeout(resolve));
    await new Promise(requestAnimationFrame);
  }
}

const triggers = [
  "hp-tooltip-trigger",
  "hp-popover-trigger",
  "hp-select-trigger",
  "hp-dropdown-menu-trigger",
  "hp-navigation-menu-trigger",
  "hp-dialog-trigger",
  "hp-alert-dialog-trigger",
  "hp-drawer-trigger",
  "hp-collapsible-trigger",
  "hp-accordion-trigger",
];

afterEach(() => (document.body.innerHTML = ""));

describe.each(triggers)("tabindex of %s when it connects", (tag) => {
  async function mount(html: string) {
    document.body.innerHTML = html;
    await settle();
    return document.querySelector(tag) as HTMLElement;
  }
  // Focus on the button makes it the tab stop, so hp-toolbar writes "-1" on the trigger.
  async function mountInToolbar(attributes = "") {
    const trigger = await mount(
      `<hp-toolbar><button>B</button><${tag} role="button" ${attributes}>T</${tag}></hp-toolbar>`,
    );
    document.querySelector("button")!.focus();
    expect(trigger.getAttribute("tabindex")).toBe("-1");
    return trigger;
  }

  it("is 0 if there is none", async () => {
    const trigger = await mount(`<${tag}></${tag}>`);
    expect(trigger.getAttribute("tabindex")).toBe("0");
  });

  it.each(["-1", "5"])("keeps tabindex=%s from the markup", async (value) => {
    const trigger = await mount(`<${tag} tabindex="${value}"></${tag}>`);
    expect(trigger.getAttribute("tabindex")).toBe(value);
  });

  it("keeps the one set before it connects", async () => {
    const trigger = document.createElement(tag);
    trigger.setAttribute("tabindex", "-1");
    document.body.append(trigger);
    await settle();
    expect(trigger.getAttribute("tabindex")).toBe("-1");
  });

  it("keeps the one set later when it connects again", async () => {
    const trigger = await mount(`<div></div><${tag}></${tag}>`);
    trigger.setAttribute("tabindex", "5");
    document.querySelector("div")!.append(trigger);
    await settle();
    expect(trigger.getAttribute("tabindex")).toBe("5");
  });

  it("gets back the one from the markup when it is enabled", async () => {
    const trigger = await mount(`<${tag} disabled tabindex="3"></${tag}>`);
    trigger.removeAttribute("disabled");
    await settle();
    expect(trigger.getAttribute("tabindex")).toBe("3");
  });

  it("keeps the tabindex that hp-toolbar wrote when it moves within it", async () => {
    const trigger = await mountInToolbar();
    document.querySelector("hp-toolbar")!.prepend(trigger);
    await settle();
    expect([...document.querySelectorAll("hp-toolbar > [tabindex='0']")]).toEqual([
      document.querySelector("button"),
    ]);
  });

  it.each([
    ["the tabindex of the author", `tabindex="3"`, "3"],
    ["0 if the author set none", "", "0"],
  ])("gets back %s when it leaves hp-toolbar", async (_, attributes, expected) => {
    const trigger = await mountInToolbar(attributes);
    document.body.append(trigger);
    await settle();
    expect(trigger.getAttribute("tabindex")).toBe(expected);
  });
});

describe.each(triggers)("tabindex of %s enabled inside hp-toolbar", (tag) => {
  const button = () => document.querySelector("button")!;
  const trigger = () => document.querySelector(tag) as HTMLElement;

  async function setDisabled(disabled: boolean) {
    trigger().toggleAttribute("disabled", disabled);
    await settle();
  }
  // hp-toolbar never had the trigger as an item before: it was disabled or not there.
  async function mountDisabled() {
    document.body.innerHTML = `<hp-toolbar><button>B</button><${tag} role="button" disabled>T</${tag}></hp-toolbar>`;
    await settle();
  }
  async function leave() {
    document.body.append(trigger());
    await settle();
    return trigger().getAttribute("tabindex");
  }

  it("is not a second tab stop", async () => {
    await mountDisabled();
    await setDisabled(false);
    expect(trigger().getAttribute("tabindex")).toBe("-1");
    expect(button().getAttribute("tabindex")).toBe("0");
  });

  it("gets 0 when it leaves", async () => {
    await mountDisabled();
    await setDisabled(false);
    expect(await leave()).toBe("0");
  });

  it("gets 0 when it leaves after another item had focus", async () => {
    await mountDisabled();
    await setDisabled(false);
    button().focus();
    expect(await leave()).toBe("0");
  });

  it("gets 0 when it leaves after it was the tab stop", async () => {
    await mountDisabled();
    await setDisabled(false);
    trigger().focus();
    button().focus();
    expect(await leave()).toBe("0");
  });

  it("gets 0 when it leaves, if it was inserted and disabled first", async () => {
    document.body.innerHTML = `<hp-toolbar><button>B</button></hp-toolbar>`;
    await settle();
    document
      .querySelector("hp-toolbar")!
      .insertAdjacentHTML("beforeend", `<${tag} role="button">T</${tag}>`);
    await settle();
    await setDisabled(true);
    await setDisabled(false);
    expect(await leave()).toBe("0");
  });

  it.each([
    ["right away", () => {}],
    ["after another item had focus", () => button().focus()],
    [
      "after it was disabled and enabled again",
      async () => {
        await setDisabled(true);
        await setDisabled(false);
      },
    ],
  ])("gets back the tabindex it had outside when it leaves %s", async (_, act) => {
    document.body.innerHTML = `<${tag} role="button" tabindex="3">T</${tag}><hp-toolbar><button>B</button></hp-toolbar>`;
    await settle();
    await setDisabled(true);
    document.querySelector("hp-toolbar")!.append(trigger());
    await setDisabled(false);
    expect(trigger().getAttribute("tabindex")).toBe("-1");
    await act();
    expect(await leave()).toBe("3");
  });

  it.each([
    ["while it is enabled", () => trigger().setAttribute("tabindex", "5")],
    [
      "while it is disabled",
      async () => {
        await setDisabled(true);
        trigger().setAttribute("tabindex", "5");
        await setDisabled(false);
      },
    ],
    [
      "after its toolbar was removed",
      async () => {
        const moved = trigger();
        document.querySelector("hp-toolbar")!.remove();
        moved.setAttribute("tabindex", "5");
        document.body.innerHTML = `<hp-toolbar><button>B</button></hp-toolbar>`;
        document.querySelector("hp-toolbar")!.append(moved);
        await settle();
      },
    ],
  ])("keeps a tabindex that the page writes later, %s", async (_, write) => {
    // Disabled before it enters, so that no toolbar has it as an item
    document.body.innerHTML = `<${tag} role="button">T</${tag}><hp-toolbar><button>B</button></hp-toolbar>`;
    await settle();
    await setDisabled(true);
    document.querySelector("hp-toolbar")!.append(trigger());
    await setDisabled(false);
    expect(trigger().getAttribute("tabindex")).toBe("-1");
    await write();
    button().focus();
    expect(await leave()).toBe("5");
  });

  it("keeps a tabindex written after hp-toolbar took it as an item", async () => {
    await mountDisabled();
    await setDisabled(false);
    button().focus();
    await leave();
    trigger().setAttribute("tabindex", "5");
    document.querySelector("hp-toolbar")!.append(trigger());
    await settle();
    button().focus();
    expect(await leave()).toBe("5");
  });
});

describe.each(triggers)("tabindex of %s", (tag) => {
  async function mount(html: string) {
    document.body.innerHTML = html;
    await settle();
    const trigger = document.querySelector(tag) as HTMLElement;
    const setDisabled = async (disabled: boolean) => {
      trigger.toggleAttribute("disabled", disabled);
      await settle();
    };
    return { trigger, setDisabled };
  }

  it("comes back as the author left it", async () => {
    const { trigger, setDisabled } = await mount(`<${tag}></${tag}>`);
    trigger.setAttribute("tabindex", "-1");
    await setDisabled(true);
    expect(trigger.hasAttribute("tabindex")).toBe(false);
    await setDisabled(false);
    expect(trigger.getAttribute("tabindex")).toBe("-1");
  });

  it("forgets a tabindex that the author removed", async () => {
    const { trigger, setDisabled } = await mount(`<${tag}></${tag}>`);
    trigger.setAttribute("tabindex", "-1");
    await setDisabled(true);
    trigger.setAttribute("disabled", "true");
    await setDisabled(false);
    expect(trigger.getAttribute("tabindex")).toBe("-1");
    trigger.removeAttribute("tabindex");
    await setDisabled(true);
    await setDisabled(false);
    expect(trigger.getAttribute("tabindex")).toBe("0");
  });

  it("is 0 if there was none", async () => {
    const { trigger, setDisabled } = await mount(`<${tag} disabled></${tag}>`);
    await setDisabled(false);
    expect(trigger.getAttribute("tabindex")).toBe("0");
  });

  it("leaves a single tab stop in hp-toolbar", async () => {
    const { trigger, setDisabled } = await mount(
      `<hp-toolbar><${tag} role="button">T</${tag}><button>B</button></hp-toolbar>`,
    );
    const stops = () => document.querySelectorAll("hp-toolbar > [tabindex='0']");
    expect([...stops()]).toEqual([trigger]);
    await setDisabled(true);
    expect([...stops()]).toEqual([document.querySelector("button")]);
    await setDisabled(false);
    expect([...stops()]).toEqual([document.querySelector("button")]);
  });
});

// The open trigger of a single-panel accordion is aria-disabled, but it still takes focus.
describe("the open trigger of a single-panel hp-accordion inside hp-toolbar", () => {
  const get = (id: string) => document.getElementById(id)!;
  const item = (id: string, attributes = "") => `
    <hp-accordion-item value="${id}" ${attributes}>
      <hp-accordion-trigger id="${id}">${id}</hp-accordion-trigger>
      <hp-accordion-content>C</hp-accordion-content>
    </hp-accordion-item>`;
  // The id of the element with the focus after the key.
  function press(key: string) {
    document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
    return document.activeElement!.id;
  }
  async function mount() {
    document.body.innerHTML = `<hp-toolbar><button id="first">B</button>
      <hp-accordion single-panel>${item("a", "open")}${item("b")}</hp-accordion></hp-toolbar>`;
    await settle();
    expect(get("a").getAttribute("aria-disabled")).toBe("true");
    get("first").focus();
  }

  it("is reached with the arrow keys, also after another panel opens", async () => {
    await mount();
    expect([press("ArrowRight"), press("ArrowRight"), press("ArrowLeft")]).toEqual(["a", "b", "a"]);
    get("b").click();
    await settle();
    expect(get("b").getAttribute("aria-disabled")).toBe("true");
    expect([press("ArrowRight"), press("ArrowLeft"), press("ArrowLeft")]).toEqual([
      "b",
      "a",
      "first",
    ]);
  });

  it("is skipped while it is disabled and reached again once enabled", async () => {
    await mount();
    get("a").toggleAttribute("disabled", true);
    await settle();
    expect(get("a").hasAttribute("tabindex")).toBe(false);
    expect(press("ArrowRight")).toBe("b");

    get("a").toggleAttribute("disabled", false);
    await settle();
    expect(get("a").getAttribute("aria-disabled")).toBe("true");
    expect(get("a").getAttribute("tabindex")).toBe("-1");
    expect(press("ArrowLeft")).toBe("a");
    expect(get("a").getAttribute("tabindex")).toBe("0");
  });
});
