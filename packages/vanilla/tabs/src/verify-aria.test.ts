import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import "./index.js";
import type { Tabs } from "./tabs.js";
// @ts-expect-error -- plain JavaScript of the styles package, which ships no types
import { verifyAriaContract } from "../../styles/src/verify-aria.js";

// The development checker of the styles package has to agree with what hp-tabs writes: a
// reference is there only when the tab or the panel has a partner.
describe("verifyAriaContract with hp-tabs", () => {
  let warn: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    document.body.innerHTML = "";
    warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => {
    warn.mockRestore();
  });

  function mount() {
    const root = document.createElement("hp-tabs") as Tabs;
    root.setAttribute("value", "a");
    root.innerHTML = `
      <hp-tab-list>
        <hp-tab value="a">A</hp-tab>
        <hp-tab value="lonely">Lonely</hp-tab>
      </hp-tab-list>
      <hp-tab-panel value="a">Panel A</hp-tab-panel>
      <hp-tab-panel value="orphan">Orphan</hp-tab-panel>
    `;
    document.body.append(root);
    const part = (tag: string, value: string) =>
      root.querySelector<HTMLElement>(`${tag}[value="${value}"]`)!;
    return { root, part };
  }

  it("accepts a tab and a panel that are linked", () => {
    const { part } = mount();
    expect(verifyAriaContract(part("hp-tab", "a"), "hp-tab")).toBe(true);
    expect(verifyAriaContract(part("hp-tab-panel", "a"), "hp-tab-panel")).toBe(true);
    expect(warn).not.toHaveBeenCalled();
  });

  it("accepts a tab without a panel, which has no aria-controls", () => {
    const { part } = mount();
    expect(part("hp-tab", "lonely").hasAttribute("aria-controls")).toBe(false);
    expect(verifyAriaContract(part("hp-tab", "lonely"), "hp-tab")).toBe(true);
    expect(warn).not.toHaveBeenCalled();
  });

  it("accepts a panel without a tab, which has no aria-labelledby", () => {
    const { part } = mount();
    expect(part("hp-tab-panel", "orphan").hasAttribute("aria-labelledby")).toBe(false);
    expect(verifyAriaContract(part("hp-tab-panel", "orphan"), "hp-tab-panel")).toBe(true);
    expect(warn).not.toHaveBeenCalled();
  });

  it("rejects a tab that has a panel and no aria-controls", () => {
    const { part } = mount();
    part("hp-tab", "a").removeAttribute("aria-controls");
    expect(verifyAriaContract(part("hp-tab", "a"), "hp-tab")).toBe(false);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain('"aria-controls"');
  });

  it("rejects a panel that has a tab and no aria-labelledby", () => {
    const { part } = mount();
    part("hp-tab-panel", "a").removeAttribute("aria-labelledby");
    expect(verifyAriaContract(part("hp-tab-panel", "a"), "hp-tab-panel")).toBe(false);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain('"aria-labelledby"');
  });

  it("does not take a panel of a nested root for the partner of an outer tab", () => {
    const { root, part } = mount();
    part("hp-tab-panel", "a").innerHTML = `
      <hp-tabs value="x">
        <hp-tab-list><hp-tab value="x">X</hp-tab></hp-tab-list>
        <hp-tab-panel value="lonely">Inner panel</hp-tab-panel>
      </hp-tabs>
    `;
    expect(verifyAriaContract(part("hp-tab", "lonely"), "hp-tab")).toBe(true);
    expect(verifyAriaContract(root.querySelector('hp-tab[value="x"]')!, "hp-tab")).toBe(true);
    expect(warn).not.toHaveBeenCalled();
  });

  it("still requires the attributes that do not depend on a partner", () => {
    const { part } = mount();
    part("hp-tab", "lonely").removeAttribute("aria-selected");
    expect(verifyAriaContract(part("hp-tab", "lonely"), "hp-tab")).toBe(false);
    expect(warn).toHaveBeenCalledTimes(1);
  });
});
