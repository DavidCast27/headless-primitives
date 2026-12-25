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
