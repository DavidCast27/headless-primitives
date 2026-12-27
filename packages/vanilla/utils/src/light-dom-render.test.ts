/// <reference types="vite/client" />
import type { LitElement } from "lit";
import { describe, expect, it, vi } from "vitest";

// Every package of the monorepo is loaded here, so a new element is checked as soon as its
// folder exists.
const defineSpy = vi.spyOn(customElements, "define");
const loaders = import.meta.glob<unknown>("../../*/src/index.ts");
const packages = Object.keys(loaders).filter((path) => !path.includes("/utils/"));
for (const path of packages) await loaders[path]();
const registered = defineSpy.mock.calls.map(([tag]) => tag);

describe("light DOM of every registered element", () => {
  it("loads all the packages", () => {
    // One element per kind of package, so that an empty list cannot pass.
    expect(registered).toEqual(expect.arrayContaining(["hp-tab", "hp-switch", "hp-select"]));
    expect(packages.length).toBeGreaterThan(30);
    expect(registered.length).toBeGreaterThan(packages.length);
  });

  // The elements render into themselves (`createRenderRoot()` returns the element), so a `<slot>`
  // returned by `render()` becomes a child next to the author's content. It projects nothing
  // there, and inside a shadow root it takes the content meant for the slots of that root.
  it.each(registered)("%s does not render a <slot> into its own children", async (tag) => {
    const element = document.createElement(tag) as LitElement;
    element.textContent = "Content of the author";
    document.body.append(element);
    await element.updateComplete;
    await new Promise(requestAnimationFrame);

    expect(element.querySelector("slot")).toBeNull();
    element.remove();
  });
});
