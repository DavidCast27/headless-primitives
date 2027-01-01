/// <reference types="vite/client" />
import { afterEach, describe, expect, it, vi } from "vitest";

const loaders = import.meta.glob<unknown>("../../*/src/index.ts");
for (const path of Object.keys(loaders)) if (!path.includes("/utils/")) await loaders[path]();

type Disableable = HTMLElement & { disabled: boolean };

// Lit reflects a property in a microtask, and the roots sync again in the next frame.
async function settle() {
  for (let i = 0; i < 3; i++) {
    await new Promise((resolve) => setTimeout(resolve));
    await new Promise(requestAnimationFrame);
  }
}
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Returns false if a listener cancelled the key. */
const press = (el: Element, key: string) =>
  el.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));

const buttonKeys = ["Enter", " "];
const menuKeys = [...buttonKeys, "ArrowDown", "ArrowUp"];

interface Case {
  name: string;
  /** Keys that open it from its trigger. */
  keys: string[];
  /** Opens it from code. */
  open: (root: any) => void;
  /** Ways to close it that do not use its trigger. */
  dismiss: Record<string, (content: Element) => void>;
  /** Whether it closes when its trigger is disabled. */
  closesWhenDisabled?: boolean;
}

const escape = (content: Element) => press(content, "Escape");
const nextTask = () => new Promise((resolve) => setTimeout(resolve));
const outsideClick = () => document.body.click();
const outsidePress = () =>
  document.body.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
const backdropClick = () => document.querySelector<HTMLElement>("[data-hp-backdrop]")!.click();
const setOpen = (root: any) => (root.open = true);

const cases: Case[] = [
  { name: "dialog", keys: buttonKeys, open: (r) => r.open(), dismiss: { escape, backdropClick } },
  {
    name: "alert-dialog",
    keys: buttonKeys,
    open: (r) => r.open(),
    dismiss: {
      cancel: () => document.querySelector<HTMLElement>("hp-alert-dialog-cancel")!.click(),
    },
  },
  { name: "drawer", keys: buttonKeys, open: (r) => r.show(), dismiss: { escape, backdropClick } },
  { name: "popover", keys: buttonKeys, open: (r) => r.open(), dismiss: { escape, outsideClick } },
  {
    name: "select",
    keys: menuKeys,
    open: setOpen,
    dismiss: { escape, outsideClick },
    closesWhenDisabled: true,
  },
  { name: "dropdown-menu", keys: menuKeys, open: setOpen, dismiss: { escape, outsidePress } },
  { name: "collapsible", keys: buttonKeys, open: setOpen, dismiss: {} },
];

afterEach(() => (document.body.innerHTML = ""));

describe.each(cases)("disabled trigger of hp-$name", (component) => {
  const { name, keys, open, dismiss, closesWhenDisabled = false } = component;
  const tag = `hp-${name}`;

  interface Options {
    attrs?: string;
    label?: string;
    prepare?: (trigger: Disableable) => void;
  }
  // The root is connected with its parts inside, as a page that is parsed after the
  // components are defined has them.
  async function mount({ attrs = "", label = "T", prepare }: Options = {}) {
    const root = document.createElement(tag) as Disableable;
    root.innerHTML = `
      <${tag}-trigger ${attrs}>${label}</${tag}-trigger>
      <${tag}-backdrop></${tag}-backdrop>
      <${tag}-content><${tag}-item value="a">A</${tag}-item><${tag}-cancel></${tag}-cancel></${tag}-content>`;
    const trigger = root.querySelector(`${tag}-trigger`) as Disableable;
    const content = root.querySelector(`${tag}-content`) as HTMLElement;
    prepare?.(trigger);
    document.body.appendChild(root);
    await settle();
    return { root, trigger, content, state: () => content.getAttribute("data-state") };
  }

  it.each<[string, Options, (trigger: Disableable) => void]>([
    ["the attribute in the markup", { attrs: "disabled" }, () => {}],
    ["the property before it connects", { prepare: (t) => void (t.disabled = true) }, () => {}],
    ["the attribute after it connected", {}, (t) => t.setAttribute("disabled", "")],
    ["the property after it connected", {}, (t) => void (t.disabled = true)],
  ])("does not open when disabled by %s, and opens once enabled", async (_, options, disable) => {
    const { trigger, state } = await mount(options);
    disable(trigger);
    // The property counts at once, before Lit reflects it
    trigger.click();
    expect(state()).toBe("closed");
    await settle();

    expect(trigger.disabled).toBe(true);
    expect(trigger.getAttribute("aria-disabled")).toBe("true");
    expect(trigger.hasAttribute("tabindex")).toBe(false);
    trigger.click();
    for (const key of keys) press(trigger, key);
    expect(state()).toBe("closed");

    trigger.disabled = false;
    await settle();
    expect(trigger.getAttribute("aria-disabled")).not.toBe("true");
    expect(trigger.getAttribute("tabindex")).toBe("0");
    trigger.click();
    expect(state()).toBe("open");
  });

  it("opens with each of its keys once enabled", async () => {
    for (const key of keys) {
      const { trigger, state } = await mount({ attrs: "disabled" });
      trigger.disabled = false;
      await settle();
      press(trigger, key);
      expect(state(), `key "${key}"`).toBe("open");
      document.body.innerHTML = "";
    }
  });

  it("ignores the click and the keys of a native button inside it", async () => {
    const { trigger, state } = await mount({ attrs: "disabled", label: "<button>T</button>" });
    const button = trigger.querySelector("button")!;
    button.click();
    for (const key of keys) press(button, key);
    expect(state()).toBe("closed");
  });

  it("lets its click through and leaves its keys to the browser", async () => {
    const { trigger } = await mount({ attrs: "disabled" });
    const onClick = vi.fn();
    document.addEventListener("click", onClick, { once: true });
    trigger.click();
    document.removeEventListener("click", onClick);
    expect(onClick).toHaveBeenCalledOnce();
    for (const key of keys) expect(press(trigger, key), `key "${key}"`).toBe(true);
  });

  it("still opens from code", async () => {
    const { root, state } = await mount({ attrs: "disabled" });
    open(root);
    expect(state()).toBe("open");
  });

  it(`${closesWhenDisabled ? "closes" : "stays open"} when the trigger is disabled meanwhile`, async () => {
    const { root, trigger, state } = await mount();
    open(root);
    trigger.disabled = true;
    await settle();
    const expected = closesWhenDisabled ? "closed" : "open";
    expect(state()).toBe(expected);
    trigger.click();
    for (const key of keys) press(trigger, key);
    expect(state()).toBe(expected);
  });

  it.each(Object.entries(dismiss))(
    "closes with %s when the trigger is disabled meanwhile",
    async (_, close) => {
      const { root, trigger, content, state } = await mount();
      trigger.focus();
      trigger.click();
      expect(state()).toBe("open");
      trigger.disabled = true;
      await settle();
      if (closesWhenDisabled) open(root);
      expect(state()).toBe("open");
      close(content);
      // `Layer` closes one task after a click outside.
      await nextTask();
      expect(state()).toBe("closed");
    },
  );
});

describe.each(["select", "dropdown-menu", "collapsible"])(
  "disabled of hp-%s and of its trigger",
  (name) => {
    async function mount(rootDisabled: boolean, triggerDisabled: boolean) {
      const root = document.createElement(`hp-${name}`) as Disableable;
      root.toggleAttribute("disabled", rootDisabled);
      root.innerHTML = `
        <hp-${name}-trigger ${triggerDisabled ? "disabled" : ""}>T</hp-${name}-trigger>
        <hp-${name}-content></hp-${name}-content>`;
      document.body.appendChild(root);
      await settle();
      const trigger = root.querySelector(`hp-${name}-trigger`) as Disableable;
      const opens = () => {
        trigger.click();
        return root.querySelector(`hp-${name}-content`)!.getAttribute("data-state") === "open";
      };
      return { root, trigger, opens };
    }

    it.each([
      ["root", "trigger"],
      ["trigger", "root"],
    ] as const)("stays disabled when only the %s is enabled", async (first, second) => {
      const parts = await mount(true, true);
      expect(parts.trigger.getAttribute("aria-disabled")).toBe("true");
      parts[first].disabled = false;
      await settle();
      expect(parts.trigger.getAttribute("aria-disabled")).toBe("true");
      expect(parts.opens()).toBe(false);
      parts[second].disabled = false;
      await settle();
      expect(parts.trigger.getAttribute("aria-disabled")).not.toBe("true");
      expect(parts.opens()).toBe(true);
    });

    it("keeps a trigger disabled on its own when the root is disabled and enabled", async () => {
      const { root, trigger, opens } = await mount(false, true);
      root.disabled = true;
      await settle();
      root.disabled = false;
      await settle();
      expect(trigger.disabled).toBe(true);
      expect(trigger.getAttribute("aria-disabled")).toBe("true");
      expect(opens()).toBe(false);
    });

    it("keeps a trigger disabled on its own when the root opens from code", async () => {
      const { root, trigger, opens } = await mount(false, true);
      (root as any).open = true;
      await settle();
      (root as any).open = false;
      await settle();
      expect(trigger.disabled).toBe(true);
      expect(trigger.getAttribute("aria-disabled")).toBe("true");
      expect(opens()).toBe(false);
    });
  },
);

const triggers = [
  "hp-dialog-trigger",
  "hp-alert-dialog-trigger",
  "hp-drawer-trigger",
  "hp-collapsible-trigger",
  "hp-popover-trigger",
  "hp-tooltip-trigger",
  "hp-select-trigger",
  "hp-dropdown-menu-trigger",
  "hp-navigation-menu-trigger",
];

describe.each(triggers)("%s disabled in the markup, on its own", (tag) => {
  async function mount(html: string) {
    document.body.innerHTML = html;
    await settle();
    return document.querySelector(tag) as Disableable;
  }

  it("exposes aria-disabled and leaves the tab sequence", async () => {
    const trigger = await mount(`<${tag} disabled>T</${tag}>`);
    expect(trigger.getAttribute("aria-disabled")).toBe("true");
    expect(trigger.hasAttribute("tabindex")).toBe(false);
    trigger.disabled = false;
    await settle();
    expect(trigger.getAttribute("aria-disabled")).not.toBe("true");
    expect(trigger.getAttribute("tabindex")).toBe("0");
  });

  it("leaves the tab sequence with a tabindex of the author, and gets it back", async () => {
    const trigger = await mount(`<${tag} disabled tabindex="3">T</${tag}>`);
    expect(trigger.hasAttribute("tabindex")).toBe(false);
    trigger.disabled = false;
    await settle();
    expect(trigger.getAttribute("tabindex")).toBe("3");
  });

  it("is not an item of hp-toolbar", async () => {
    const trigger = await mount(
      `<hp-toolbar><button>B</button><${tag} role="button" disabled>T</${tag}></hp-toolbar>`,
    );
    document.querySelector("button")!.focus();
    await settle();
    expect(trigger.getAttribute("aria-disabled")).toBe("true");
    expect(trigger.hasAttribute("tabindex")).toBe(false);
  });
});

describe("disabled hp-tooltip-trigger", () => {
  async function mount(attrs = "") {
    document.body.innerHTML = `
      <hp-tooltip show-delay="20" hide-delay="0">
        <hp-tooltip-trigger ${attrs}>T</hp-tooltip-trigger>
        <hp-tooltip-content>C</hp-tooltip-content>
      </hp-tooltip>`;
    await settle();
    return {
      root: document.querySelector("hp-tooltip") as HTMLElement & { show(): void; hide(): void },
      trigger: document.querySelector("hp-tooltip-trigger") as Disableable,
      state: () => document.querySelector("hp-tooltip-content")!.getAttribute("data-state"),
    };
  }

  it("does not show the tooltip by hover or focus until it is enabled", async () => {
    const { root, trigger, state } = await mount("disabled");
    // The trigger itself takes no focus while it is disabled.
    trigger.innerHTML = "<button>T</button>";
    trigger.querySelector("button")!.focus();
    expect(document.activeElement).toBe(trigger.querySelector("button"));
    trigger.dispatchEvent(new Event("mouseenter"));
    await wait(50);
    expect(state()).toBe("closed");
    root.show();
    expect(state()).toBe("open");
    root.hide();

    trigger.disabled = false;
    await settle();
    trigger.dispatchEvent(new Event("mouseenter"));
    await wait(50);
    expect(state()).toBe("open");
  });

  it("does not show it when disabled during the delay", async () => {
    const { trigger, state } = await mount();
    trigger.dispatchEvent(new Event("mouseenter"));
    trigger.disabled = true;
    await wait(50);
    expect(state()).toBe("closed");
  });

  it("still hides a tooltip that was shown before", async () => {
    const { trigger, state } = await mount();
    trigger.focus();
    expect(state()).toBe("open");
    trigger.disabled = true;
    trigger.dispatchEvent(new Event("mouseleave"));
    await wait(50);
    expect(state()).toBe("closed");
  });
});

describe("disabled hp-navigation-menu-trigger", () => {
  it("does not open by click, by key or by a hover that started before", async () => {
    document.body.innerHTML = `
      <hp-navigation-menu delay="20"><hp-navigation-menu-list>
        <hp-navigation-menu-item value="a">
          <hp-navigation-menu-trigger>T</hp-navigation-menu-trigger>
          <hp-navigation-menu-content>C</hp-navigation-menu-content>
        </hp-navigation-menu-item>
      </hp-navigation-menu-list></hp-navigation-menu>`;
    await settle();
    const root = document.querySelector("hp-navigation-menu") as HTMLElement & { value: string };
    const trigger = document.querySelector("hp-navigation-menu-trigger") as Disableable;
    trigger.dispatchEvent(new MouseEvent("mouseenter"));
    trigger.disabled = true;
    await wait(50);
    expect(root.value).toBe("");
    trigger.click();
    for (const key of buttonKeys) press(trigger, key);
    expect(root.value).toBe("");
    expect(trigger.getAttribute("aria-disabled")).toBe("true");

    trigger.disabled = false;
    await settle();
    trigger.click();
    expect(root.value).toBe("a");
  });
});
