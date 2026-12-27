import { afterEach, describe, expect, it } from "vitest";
import "./index.js";
import "../../toolbar/src/index.js";
import type { HeadlessCheckbox } from "./checkbox.js";

// hp-toolbar moves its tab stop in the frame after a mutation is reported. Waiting for
// frames, not for a fixed time, keeps this independent of the load of the machine.
async function settle() {
  for (let i = 0; i < 4; i++) {
    await new Promise((resolve) => setTimeout(resolve));
    await new Promise(requestAnimationFrame);
  }
}

afterEach(() => (document.body.innerHTML = ""));

describe("hp-checkbox in hp-toolbar", () => {
  const button = (text: string) =>
    Array.from(document.querySelectorAll("button")).find((el) => el.textContent === text)!;
  const stops = () => Array.from(document.querySelectorAll("hp-toolbar > [tabindex='0']"));

  // Focus on an item makes it the tab stop, so hp-toolbar writes "-1" on the others.
  async function mount(attributes = "") {
    document.body.innerHTML = `<hp-toolbar><button>A</button><hp-checkbox ${attributes}></hp-checkbox><button>B</button></hp-toolbar>`;
    await settle();
    button("B").focus();
    const checkbox = document.querySelector("hp-checkbox") as HeadlessCheckbox;
    expect(checkbox.getAttribute("tabindex")).toBe("-1");
    return checkbox;
  }

  it("keeps the tabindex that the toolbar wrote when its state changes", async () => {
    const checkbox = await mount();
    checkbox.checked = true;
    checkbox.required = true;
    checkbox.click();
    await settle();
    expect(checkbox.getAttribute("tabindex")).toBe("-1");
    expect(stops()).toEqual([button("B")]);
  });

  it("keeps the tabindex that the toolbar wrote when it moves within it", async () => {
    const checkbox = await mount();
    document.querySelector("hp-toolbar")!.append(checkbox);
    await settle();
    expect(stops()).toEqual([button("B")]);
  });

  it("does not add a tab stop when it is enabled again", async () => {
    const checkbox = await mount();
    checkbox.disabled = true;
    await settle();
    checkbox.disabled = false;
    await settle();
    expect(stops()).toEqual([button("B")]);
  });

  it("does not add a tab stop when it was the tab stop before it was disabled", async () => {
    const checkbox = await mount();
    checkbox.focus();
    expect(stops()).toEqual([checkbox]);
    checkbox.disabled = true;
    await settle();
    expect(stops()).toHaveLength(1);
    checkbox.disabled = false;
    await settle();
    expect(stops()).toHaveLength(1);
    expect(checkbox.getAttribute("tabindex")).toBe("-1");
  });

  it.each([
    ["0 if it had none", "", "0"],
    ["the tabindex of the author", `tabindex="2"`, "2"],
  ])("gets back %s when it leaves the toolbar", async (_, attributes, expected) => {
    const checkbox = await mount(attributes);
    document.body.append(checkbox);
    await settle();
    expect(checkbox.getAttribute("tabindex")).toBe(expected);
  });

  it("gets back 0 when it is enabled after it left the toolbar", async () => {
    const checkbox = await mount();
    checkbox.disabled = true;
    document.body.append(checkbox);
    await settle();
    checkbox.disabled = false;
    expect(checkbox.getAttribute("tabindex")).toBe("0");
  });
});
