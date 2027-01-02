import { describe, it, expect, beforeEach, vi } from "vitest";
import "./index.js";
import type { HeadlessLabel } from "./label.js";

describe("hp-label", () => {
  let label: HeadlessLabel;
  let target: HTMLInputElement;

  beforeEach(() => {
    document.body.innerHTML = `
      <input id="target-input" />
      <hp-label for="target-input" id="test-label">Test Label</hp-label>
    `;
    label = document.getElementById("test-label") as HeadlessLabel;
    target = document.getElementById("target-input") as HTMLInputElement;
  });

  it("should focus the target element when clicked", () => {
    const focusSpy = vi.spyOn(target, "focus");
    label.click();
    expect(focusSpy).toHaveBeenCalled();
  });

  it("should have an ID and link to target via aria-labelledby", async () => {
    label.setAttribute("for", "target-input");
    await new Promise((r) => requestAnimationFrame(r));
    expect(label.id).toBeTruthy();
    expect(target.getAttribute("aria-labelledby")).toBe(label.id);
    const currentId = label.id;
    label.setAttribute("for", "target-input");
    expect(label.id).toBe(currentId);
  });

  it("should handle for attribute changes", () => {
    const newTarget = document.createElement("input");
    newTarget.id = "new-target";
    document.body.appendChild(newTarget);

    const focusSpy = vi.spyOn(newTarget, "focus");

    label.htmlFor = "new-target";
    label.click();

    expect(focusSpy).toHaveBeenCalled();
  });

  it("should prevent text selection on double click", () => {
    const event = new MouseEvent("mousedown", { detail: 2 });
    const preventDefaultSpy = vi.spyOn(event, "preventDefault");

    label.dispatchEvent(event);
    expect(preventDefaultSpy).toHaveBeenCalled();
  });
});

describe("the aria-labelledby that hp-label writes", () => {
  const get = (id: string) => document.getElementById(id)!;
  const nameOf = (id: string) => get(id).getAttribute("aria-labelledby");
  const frames = () =>
    new Promise((done) => {
      requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done)));
    });
  const label = (id: string, target: string) => {
    const element = document.createElement("hp-label") as HeadlessLabel;
    element.id = id;
    element.setAttribute("for", target);
    return element;
  };

  it("leaves the one that the target has", async () => {
    document.body.innerHTML = `<input id="a" aria-labelledby="title"><hp-label id="l" for="a"></hp-label>`;
    await frames();
    expect(nameOf("a")).toBe("title");
    get("l").remove();
    expect(nameOf("a")).toBe("title");
  });

  it("goes with the label, so that the next one names the target", async () => {
    document.body.innerHTML = `<input id="a"><hp-label id="old" for="a"></hp-label>`;
    expect(nameOf("a")).toBe("old");
    get("old").remove();
    expect(nameOf("a")).toBeNull();

    // A framework can add the new one before it removes the old one.
    document.body.append(label("first", "a"), label("second", "a"));
    expect(nameOf("a")).toBe("first");
    get("first").remove();
    await frames();
    expect(nameOf("a")).toBe("second");
  });

  it("moves to the new target when `for` changes, and goes without it", () => {
    document.body.innerHTML = `<input id="a"><input id="b"><hp-label id="l" for="a"></hp-label>`;
    get("l").setAttribute("for", "b");
    expect([nameOf("a"), nameOf("b")]).toEqual([null, "l"]);
    get("l").removeAttribute("for");
    expect(nameOf("b")).toBeNull();
  });

  it("keeps what others add next to it", () => {
    document.body.innerHTML = `<input id="a"><hp-label id="l" for="a"></hp-label>`;
    get("a").setAttribute("aria-labelledby", "field l");
    get("l").remove();
    expect(nameOf("a")).toBe("field");
  });

  it("replaces the one that a copy of the target brings from another label", () => {
    document.body.innerHTML = `<input id="a"><hp-label for="a"></hp-label>`;
    const copy = get("a").cloneNode() as HTMLElement;
    copy.id = "b";
    document.body.append(copy, label("l", "b"));
    expect(nameOf("b")).toBe("l");
    expect(nameOf("a")).toBe(document.querySelector("hp-label")!.id);
  });
});
