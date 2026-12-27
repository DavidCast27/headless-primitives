import { afterEach, describe, expect, it } from "vitest";
import "./index.js";
import "../../toolbar/src/index.js";
import type { HeadlessSwitch } from "./switch.js";

// hp-toolbar moves its tab stop in the frame after a mutation is reported. Waiting for
// frames, not for a fixed time, keeps this independent of the load of the machine.
async function settle() {
  for (let i = 0; i < 4; i++) {
    await new Promise((resolve) => setTimeout(resolve));
    await new Promise(requestAnimationFrame);
  }
}

afterEach(() => (document.body.innerHTML = ""));

describe("hp-switch in hp-toolbar", () => {
  const button = (text: string) =>
    Array.from(document.querySelectorAll("button")).find((el) => el.textContent === text)!;
  const stops = () => Array.from(document.querySelectorAll("hp-toolbar > [tabindex='0']"));

  // Focus on an item makes it the tab stop, so hp-toolbar writes "-1" on the others.
  async function mount(attributes = "") {
    document.body.innerHTML = `<hp-toolbar><button>A</button><hp-switch ${attributes}></hp-switch><button>B</button></hp-toolbar>`;
    await settle();
    button("B").focus();
    const sw = document.querySelector("hp-switch") as HeadlessSwitch;
    expect(sw.getAttribute("tabindex")).toBe("-1");
    return sw;
  }

  it("keeps the tabindex that the toolbar wrote when its state changes", async () => {
    const sw = await mount();
    sw.checked = true;
    sw.required = true;
    sw.click();
    await settle();
    expect(sw.getAttribute("tabindex")).toBe("-1");
    expect(stops()).toEqual([button("B")]);
  });

  it("keeps the tabindex that the toolbar wrote when it moves within it", async () => {
    const sw = await mount();
    document.querySelector("hp-toolbar")!.append(sw);
    await settle();
    expect(stops()).toEqual([button("B")]);
  });

  it("does not add a tab stop when it is enabled again", async () => {
    const sw = await mount();
    sw.disabled = true;
    await settle();
    sw.disabled = false;
    await settle();
    expect(stops()).toEqual([button("B")]);
  });

  it("does not add a tab stop when it was the tab stop before it was disabled", async () => {
    const sw = await mount();
    sw.focus();
    expect(stops()).toEqual([sw]);
    sw.disabled = true;
    await settle();
    expect(stops()).toHaveLength(1);
    sw.disabled = false;
    await settle();
    expect(stops()).toHaveLength(1);
    expect(sw.getAttribute("tabindex")).toBe("-1");
  });

  it.each([
    ["0 if it had none", "", "0"],
    ["the tabindex of the author", `tabindex="2"`, "2"],
  ])("gets back %s when it leaves the toolbar", async (_, attributes, expected) => {
    const sw = await mount(attributes);
    document.body.append(sw);
    await settle();
    expect(sw.getAttribute("tabindex")).toBe(expected);
  });

  it("gets back 0 when it is enabled after it left the toolbar", async () => {
    const sw = await mount();
    sw.disabled = true;
    document.body.append(sw);
    await settle();
    sw.disabled = false;
    expect(sw.getAttribute("tabindex")).toBe("0");
  });
});
