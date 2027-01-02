import { afterEach, describe, expect, it, vi } from "vitest";
import "./index.js";

afterEach(() => (document.body.innerHTML = ""));

function mount(attributes: string) {
  document.body.innerHTML = `
    <hp-button aria-pressed="false" ${attributes}>
      <span id="text">Text</span>
      <input type="checkbox" id="check"><label for="check" id="label">Label</label>
      <button type="button" id="inner">Inner</button>
    </hp-button>`;
  const host = document.querySelector("hp-button")!;
  const changes = vi.fn();
  host.addEventListener("hp-change", changes);
  const get = (id: string) => document.getElementById(id)!;
  return { host, changes, get, check: get("check") as HTMLInputElement };
}

describe("a control inside a disabled hp-button", () => {
  it("works with a click, also through its label, and does not press the hp-button", () => {
    const { host, changes, get, check } = mount("disabled");
    check.click();
    expect(check.checked).toBe(true);
    get("label").click();
    expect(check.checked).toBe(false);
    const inner = vi.fn();
    get("inner").addEventListener("click", inner);
    get("inner").click();
    expect(inner).toHaveBeenCalledOnce();
    expect(changes).not.toHaveBeenCalled();
    expect(host.getAttribute("aria-pressed")).toBe("false");
  });

  it("keeps its keys", () => {
    const { check, changes } = mount("disabled");
    for (const key of [" ", "Enter"]) {
      const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
      check.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(false);
    }
    expect(changes).not.toHaveBeenCalled();
  });

  it("is the exception: a click on the text does not reach the page", () => {
    const { host, get } = mount("disabled");
    const heard = vi.fn();
    host.addEventListener("click", heard);
    document.body.addEventListener("click", heard, { once: true });
    get("text").click();
    (host as HTMLElement).click();
    expect(heard).not.toHaveBeenCalled();
  });
});
